// إشعارات الجهاز + صوت التنبيه + التحديث التلقائي في الخلفية
(() => {
  'use strict';

  const bridge = window.tasksBridge;
  if (!bridge) return;
  const $ = id => document.getElementById(id);

  const PREFS_KEY = 'tasks_notif_prefs';
  const DEFAULTS = {
    enabled: false,
    sound: true,
    interval: 5, // بالدقائق (0 = مقفول)
    tasks: true,
    late: true,
    msgs: true
  };

  function readPrefs() {
    try {
      const raw = localStorage.getItem(PREFS_KEY);
      if (!raw) return { ...DEFAULTS };
      return { ...DEFAULTS, ...JSON.parse(raw) };
    } catch {
      return { ...DEFAULTS };
    }
  }

  function savePrefs(p) {
    try { localStorage.setItem(PREFS_KEY, JSON.stringify(p)); } catch {}
  }

  const prefs = readPrefs();
  let timerId = null;
  let seededTasks = false;
  let seededMsgs = false;
  const seenTasks = new Set();
  const seenLate = new Set();
  const seenMsgs = new Set();

  function supported() {
    return typeof Notification !== 'undefined';
  }

  function playChime() {
    if (!prefs.sound) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;
      const playTone = (freq, start, dur) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + start);
        gain.gain.setValueAtTime(0.001, now + start);
        gain.gain.exponentialRampToValueAtTime(0.12, now + start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + start + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + start);
        osc.stop(now + start + dur);
      };
      playTone(880, 0, 0.16);
      playTone(1174, 0.14, 0.22);
      setTimeout(() => { try { ctx.close(); } catch {} }, 500);
    } catch {}
  }

  function sendNotification(title, body, targetTab) {
    if (bridge.toast) bridge.toast(`${title}: ${body}`, 'info', 5200);
    playChime();

    if (!prefs.enabled || !supported() || Notification.permission !== 'granted') return;

    const opts = {
      body,
      icon: 'icon-192.png',
      badge: 'icon-192.png',
      dir: 'rtl',
      lang: 'ar',
      tag: `${targetTab}-${title}`
    };

    const showViaWindow = () => {
      try {
        const n = new Notification(title, opts);
        n.onclick = () => {
          window.focus();
          if (targetTab && bridge.openTab) bridge.openTab(targetTab);
          n.close();
        };
      } catch {}
    };

    if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
      navigator.serviceWorker.ready
        .then(reg => {
          if (reg && reg.showNotification) {
            return reg.showNotification(title, { ...opts, data: { tab: targetTab } });
          }
          showViaWindow();
        })
        .catch(showViaWindow);
    } else {
      showViaWindow();
    }
  }

  function updateStatusUI() {
    const statusEl = $('ntStatus');
    const askBtn = $('ntAsk');
    const enabledBox = $('ntEnabled');
    if (!statusEl || !askBtn || !enabledBox) return;

    if (!supported()) {
      statusEl.textContent = 'المتصفح الحالي لا يدعم إشعارات الجهاز، لكن صوت التنبيه والإشعار داخل التطبيق شغالين.';
      askBtn.hidden = true;
      enabledBox.checked = false;
      enabledBox.disabled = true;
      return;
    }

    const perm = Notification.permission;
    if (perm === 'granted') {
      statusEl.textContent = prefs.enabled
        ? '✅ إشعارات الجهاز مفعّلة على هذا الجهاز.'
        : 'الإذن مسموح — فعّل الخيار فوق لتشغيل إشعارات الجهاز.';
      askBtn.hidden = true;
    } else if (perm === 'denied') {
      statusEl.textContent = '⛔ تم رفض إذن الإشعارات من المتصفح. اسمح بها من إعدادات الموقع بجانب شريط العنوان.';
      askBtn.hidden = true;
      prefs.enabled = false;
      enabledBox.checked = false;
      savePrefs(prefs);
    } else {
      statusEl.textContent = 'اضغط "السماح بالإشعارات" لتفعيل تنبيهات ويندوز / الموبايل.';
      askBtn.hidden = false;
    }
  }

  function syncTimer() {
    if (timerId) {
      clearInterval(timerId);
      timerId = null;
    }
    const mins = Number(prefs.interval) || 0;
    if (mins <= 0) return;
    timerId = setInterval(() => {
      if (document.hidden && !prefs.enabled) return;
      if (bridge.refreshBackground) bridge.refreshBackground();
    }, mins * 60000);
  }

  function resetBaseline() {
    seededTasks = false;
    seededMsgs = false;
    seenTasks.clear();
    seenLate.clear();
    seenMsgs.clear();
  }

  function checkSnapshot(source) {
    const snap = bridge.getSnapshot ? bridge.getSnapshot() : null;
    if (!snap || !snap.me) return;
    const me = snap.me;
    const isBoss = Boolean(me.boss);

    if (source === 'board' || !source) {
      const relevantTasks = snap.tasks.filter(t => isBoss || t.emp === me.name);
      if (!seededTasks) {
        relevantTasks.forEach(t => {
          seenTasks.add(t.key);
          if (t.late) seenLate.add(t.key);
        });
        seededTasks = true;
      } else {
        const newTasks = [];
        const newLate = [];
        relevantTasks.forEach(t => {
          if (!seenTasks.has(t.key)) {
            seenTasks.add(t.key);
            if (t.status !== 'مكتملة') newTasks.push(t);
          }
          if (t.late && !seenLate.has(t.key)) {
            seenLate.add(t.key);
            newLate.push(t);
          }
        });

        if (prefs.tasks && newTasks.length) {
          const msg = newTasks.length === 1
            ? `${newTasks[0].emp}: ${newTasks[0].title}`
            : `تم إضافة ${newTasks.length} مهام جديدة`;
          sendNotification('مهمة جديدة', msg, 'tasks');
        }
        if (prefs.late && newLate.length) {
          const msg = newLate.length === 1
            ? `${newLate[0].emp}: ${newLate[0].title}`
            : `يوجد ${newLate.length} مهام متأخرة جديدة`;
          sendNotification('مهمة متأخرة ⏰', msg, 'tasks');
        }
      }
    }

    if (snap.msgsLoaded && (source === 'msgs' || !source)) {
      const waiting = snap.msgs.filter(m => !m.ack && (m.to === me.name || isBoss));
      if (!seededMsgs) {
        waiting.forEach(m => seenMsgs.add(m.id));
        seededMsgs = true;
      } else {
        const newMsgs = waiting.filter(m => !seenMsgs.has(m.id));
        newMsgs.forEach(m => seenMsgs.add(m.id));
        if (prefs.msgs && newMsgs.length) {
          const msg = newMsgs.length === 1
            ? `من ${newMsgs[0].from} إلى ${newMsgs[0].to} (${newMsgs[0].type})`
            : `يوجد ${newMsgs.length} رسائل شيفت جديدة`;
          sendNotification('رسالة شيفت جديدة', msg, 'msg');
        }
      }
    }
  }

  function bindUI() {
    const enabledBox = $('ntEnabled');
    const soundBox = $('ntSound');
    const intervalSel = $('ntInterval');
    const tasksBox = $('ntTasks');
    const lateBox = $('ntLate');
    const msgsBox = $('ntMsgs');
    const askBtn = $('ntAsk');
    const testBtn = $('ntTest');

    if (!enabledBox) return;

    enabledBox.checked = Boolean(prefs.enabled);
    soundBox.checked = Boolean(prefs.sound);
    intervalSel.value = String(prefs.interval);
    tasksBox.checked = Boolean(prefs.tasks);
    lateBox.checked = Boolean(prefs.late);
    msgsBox.checked = Boolean(prefs.msgs);

    const requestPerm = () => {
      if (!supported()) { updateStatusUI(); return Promise.resolve('unsupported'); }
      return Notification.requestPermission()
        .then(res => {
          if (res === 'granted') {
            prefs.enabled = true;
            enabledBox.checked = true;
            savePrefs(prefs);
            sendNotification('نظام تتبع المهام', 'تم تفعيل الإشعارات بنجاح ✅', 'settings');
          } else {
            prefs.enabled = false;
            enabledBox.checked = false;
            savePrefs(prefs);
          }
          updateStatusUI();
          return res;
        })
        .catch(() => 'default');
    };

    enabledBox.onchange = () => {
      if (enabledBox.checked && supported() && Notification.permission !== 'granted') {
        requestPerm();
        return;
      }
      prefs.enabled = enabledBox.checked;
      savePrefs(prefs);
      updateStatusUI();
    };
    askBtn.onclick = requestPerm;
    testBtn.onclick = () => sendNotification('إشعار تجريبي', 'نظام تتبع المهام — صيدلية الطرشوبي شغال ✅', 'fixed');
    soundBox.onchange = () => { prefs.sound = soundBox.checked; savePrefs(prefs); };
    intervalSel.onchange = () => { prefs.interval = Number(intervalSel.value) || 0; savePrefs(prefs); syncTimer(); };
    tasksBox.onchange = () => { prefs.tasks = tasksBox.checked; savePrefs(prefs); };
    lateBox.onchange = () => { prefs.late = lateBox.checked; savePrefs(prefs); };
    msgsBox.onchange = () => { prefs.msgs = msgsBox.checked; savePrefs(prefs); };

    updateStatusUI();
  }

  // إظهار شريط تحديث التطبيق عند نزول نسخة جديدة من sw.js
  function watchSwUpdates() {
    if (!('serviceWorker' in navigator)) return;
    const banner = $('updateBanner');
    const reloadBtn = $('updateReload');
    if (reloadBtn) {
      reloadBtn.onclick = () => location.reload();
    }
    let hadController = Boolean(navigator.serviceWorker.controller);
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (hadController && banner) banner.hidden = false;
      hadController = true;
    });
    navigator.serviceWorker.addEventListener('message', e => {
      if (e.data && e.data.type === 'OPEN_TAB' && bridge.openTab) {
        bridge.openTab(e.data.tab);
      }
    });
  }

  window.addEventListener('tasks:sync', e => checkSnapshot(e.detail && e.detail.source));
  window.addEventListener('tasks:reset', resetBaseline);

  bindUI();
  syncTimer();
  watchSwUpdates();
})();
