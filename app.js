(() => {
  'use strict';

  const { api, sessionStore } = window.tasksBridge;
  const $ = id => document.getElementById(id);

  // نفس الأدوار الموجودة في Negatives.gs في السيرفر
  const NEG_ROLES = ['مسئول', 'مسئول شيفت'];
  const COVER_TYPES = ['تغطية كاشير', 'مراجعة كنترول', 'أخرى'];
  const TASK_STATUSES = ['قيد الانتظار', 'جاري العمل', 'متوقفة مؤقتًا', 'مكتملة'];

  const state = {
    token: null,
    data: null,
    tab: 'fixed',
    fixedView: 'mine',
    assignOpen: false,
    openTasks: new Set(),
    board: { dues: {}, shift: [], leave: null, rest: null, shiftError: '' },
    msgs: null,          // كاش رسائل الشيفت لمنع تكرار طلبات smList
    msgsLoaded: false,
    negRows: [],
    extraRows: [],
    extraMap: new Map(), // name -> { row, from, to, total }
    lastReport: null,    // { from, to, headers, rows }
    lastUpdated: null,
    busyCount: 0,
    keepLoginPending: false
  };

  // ---------- Helpers ----------
  function el(tag, text, cls) {
    const node = document.createElement(tag);
    if (text !== undefined && text !== null && text !== '') node.textContent = String(text);
    if (cls) node.className = cls;
    return node;
  }

  function setOptions(sel, list, firstLabel) {
    const old = sel.value;
    sel.replaceChildren();
    if (firstLabel !== undefined && firstLabel !== null) {
      sel.add(new Option(firstLabel, ''));
    }
    list.forEach(item => {
      if (typeof item === 'object') sel.add(new Option(item.label, item.value));
      else sel.add(new Option(item, item));
    });
    const values = list.map(i => (typeof i === 'object' ? i.value : i));
    if (values.includes(old)) sel.value = old;
  }

  function normalizeAr(s) {
    return String(s || '')
      .toLowerCase()
      .replace(/[\u064B-\u0652]/g, '')
      .replace(/[أإآ]/g, 'ا')
      .replace(/ى/g, 'ي')
      .replace(/ة/g, 'ه');
  }

  function formatMins(m) {
    const n = Number(m) || 0;
    if (n < 60) return n + ' د';
    return Math.floor(n / 60) + ' س ' + (n % 60) + ' د';
  }

  function isoOf(d) {
    return d.toLocaleDateString('en-CA');
  }

  function parseStart(s) {
    const m = String(s || '').match(/(\d{4})\/(\d+)\/(\d+)\s+(\d+):(\d+)\s*(AM|PM)/i);
    if (!m) return null;
    const h = (Number(m[4]) % 12) + (m[6].toUpperCase() === 'PM' ? 12 : 0);
    return {
      iso: `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`,
      time: `${m[4]}:${m[5]} ${m[6].toUpperCase()}`,
      ts: new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), h, Number(m[5])).getTime()
    };
  }

  function parseTimestamp(s) {
    const m = String(s || '').match(/(\d{4})[\/-](\d+)[\/-](\d+)[ T]+(\d+):(\d+)\s*(AM|PM)?/i);
    if (!m) return 0;
    const h = m[6]
      ? (Number(m[4]) % 12) + (m[6].toUpperCase() === 'PM' ? 12 : 0)
      : Number(m[4]);
    return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), h, Number(m[5])).getTime();
  }

  function dayKey(s) {
    let m = String(s || '').match(/(\d{4})[\/-](\d{1,2})[\/-](\d{1,2})/);
    if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
    m = String(s || '').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : '';
  }

  function dayLabel(iso) {
    if (iso === isoOf(new Date())) return 'اليوم';
    if (iso === isoOf(new Date(Date.now() - 864e5))) return 'أمس';
    return iso.replace(/-/g, '/');
  }

  function dayInfo(str) {
    const m = String(str || '').match(/^(\d{4})\/(\d+)\/(\d+)\s+(.*)$/);
    if (!m) return null;
    const iso = `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
    const today = isoOf(new Date());
    const yest = isoOf(new Date(Date.now() - 864e5));
    const name = iso === today ? 'اليوم' : iso === yest ? 'أمس' : iso;
    const cls = iso === today ? 't0' : iso === yest ? 't1' : 't2';
    return { name, time: m[4], cls };
  }

  function isLate(t) {
    const dueStr = state.board.dues[t.key];
    const d = parseTimestamp(dueStr);
    if (!d) return false;
    return t.status === 'مكتملة' ? parseTimestamp(t.end) > d : Date.now() > d;
  }

  function canNeg() {
    if (!state.data || !state.data.me) return false;
    if (typeof state.data.me.canNeg === 'boolean') return state.data.me.canNeg;
    const r = state.data.me.role;
    const name = state.data.me.name || '';
    if (name.includes('مدحت رضا')) return true;
    if (r === 'مدير') return name.includes('محمد رجب');
    return NEG_ROLES.includes(r);
  }

  function updateClock() {
    state.lastUpdated = new Date();
    const txt = state.lastUpdated.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
    $('lastUpdated').textContent = 'آخر تحديث: ' + txt;
  }

  // ---------- Notifications ----------
  function toast(message, type = 'info', ms = 3600) {
    const box = $('toasts');
    const t = el('div', '', 'toast ' + type);
    const span = el('span', message);
    const close = el('button', '✕');
    close.type = 'button';
    close.setAttribute('aria-label', 'إغلاق');
    close.onclick = () => t.remove();
    t.append(span, close);
    box.append(t);
    if (ms > 0) setTimeout(() => t.remove(), ms);
  }

  function setInlineError(targetId, message) {
    const box = $(targetId);
    if (!message) {
      box.textContent = '';
      box.hidden = true;
      return;
    }
    box.textContent = message;
    box.hidden = false;
  }

  function showError(err, inlineId = 'msg') {
    const msg = err && err.message ? err.message : String(err || 'حصل خطأ غير متوقع');
    if (inlineId === 'loginAlert') setInlineError('loginAlert', msg);
    else toast(msg, 'err', 4800);
  }

  // إدارة حالة التحميل للزر المطلوب فقط (بدل قفل كل أزرار التطبيق!)
  async function runAction(btn, fn, args, onSuccess, opts = {}) {
    const inlineId = opts.inlineError || 'msg';
    if (inlineId) setInlineError(inlineId, '');
    state.busyCount++;
    const prevDisabled = btn ? btn.disabled : false;
    if (btn) {
      btn.disabled = true;
      btn.classList.add('btn-loading');
    }
    try {
      const res = await api(fn, args);
      if (onSuccess) onSuccess(res);
      if (opts.successMsg) toast(opts.successMsg, 'ok', 2600);
      return res;
    } catch (e) {
      showError(e, inlineId);
      if (opts.rethrow) throw e;
      return undefined;
    } finally {
      state.busyCount = Math.max(0, state.busyCount - 1);
      if (btn) {
        btn.disabled = prevDisabled;
        btn.classList.remove('btn-loading');
      }
    }
  }

  // ---------- Image Shrink + Preview ----------
  function shrinkImage(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        try {
          const maxSide = 1280;
          const k = Math.min(1, maxSide / Math.max(img.width, img.height));
          const c = document.createElement('canvas');
          c.width = Math.round(img.width * k);
          c.height = Math.round(img.height * k);
          const ctx = c.getContext('2d');
          ctx.fillStyle = '#fff';
          ctx.fillRect(0, 0, c.width, c.height);
          ctx.drawImage(img, 0, 0, c.width, c.height);
          resolve(c.toDataURL('image/jpeg', 0.8));
        } finally {
          URL.revokeObjectURL(url);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('تعذر قراءة الصورة، اختر JPG أو PNG'));
      };
      img.src = url;
    });
  }

  function bindImagePreview(inputId, previewId) {
    const input = $(inputId);
    const box = $(previewId);
    let currentUrl = null;
    const clear = () => {
      if (currentUrl) { URL.revokeObjectURL(currentUrl); currentUrl = null; }
      box.replaceChildren();
      box.hidden = true;
    };
    input.addEventListener('change', () => {
      clear();
      const file = input.files && input.files[0];
      if (!file) return;
      currentUrl = URL.createObjectURL(file);
      const img = el('img');
      img.src = currentUrl;
      img.alt = 'معاينة الصورة المرفقة';
      const info = el('div', `${file.name} (${Math.max(1, Math.round(file.size / 1024))} KB)`, 'meta');
      const rm = el('button', 'إزالة', 'btn-outline btn-sm');
      rm.type = 'button';
      rm.onclick = () => { input.value = ''; clear(); };
      box.append(img, info, rm);
      box.hidden = false;
    });
    return clear;
  }

  const clearNegPreview = bindImagePreview('negFile', 'negPreview');
  const clearSmPreview = bindImagePreview('smFile', 'smPreview');

  // ---------- Drawer (Mobile) ----------
  function setDrawer(open) {
    $('sidebar').classList.toggle('open', open);
    $('drawerBackdrop').hidden = !open;
    $('menu').setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  $('menu').onclick = () => setDrawer(!$('sidebar').classList.contains('open'));
  $('menuClose').onclick = () => setDrawer(false);
  $('drawerBackdrop').onclick = () => setDrawer(false);
  $('sideNav').addEventListener('click', e => {
    if (e.target.closest('button, a')) setDrawer(false);
  });

  // ---------- Login / Logout ----------
  function renderChecksGrid(container, names, labelText, onToggle) {
    const oldChecked = [...container.querySelectorAll('input:checked')].map(c => c.value);
    container.replaceChildren(
      el('div', labelText, 'checks-title'),
      ...names.map(n => {
        const lbl = el('label', '', 'check');
        const box = el('input');
        box.type = 'checkbox';
        box.value = n;
        box.checked = oldChecked.includes(n);
        if (onToggle) box.onchange = () => onToggle(n, box.checked);
        lbl.append(box, el('span', n));
        return lbl;
      })
    );
    return oldChecked;
  }

  function applySessionData(d, isFullShow = true) {
    state.data = d;
    updateClock();
    $('loginWrap').hidden = true;
    $('app').hidden = false;
    setInlineError('loginAlert', '');
    setInlineError('msg', '');

    $('hello').textContent = `أهلاً، ${d.me.name} (${d.me.role})`;
    $('tNeg').hidden = !canNeg();
    $('tExtra').hidden = !d.me.boss;

    if (!canNeg() && state.tab === 'neg') state.tab = 'fixed';
    if (!d.me.boss && state.tab === 'extra') state.tab = 'fixed';

    renderChecksGrid($('to'), d.me.boss ? d.users : [d.me.name], 'اختر الموظفين:');
    // الموظف يسند لنفسه بس
    if (!d.me.boss) $('to').querySelectorAll('input').forEach(c => { c.checked = true; });
    $('pickAll').parentElement.hidden = !d.me.boss;
    $('startOptBox').hidden = d.me.role !== 'مدير';
    $('setNoStart').checked = !!d.me.noStart;
    const staff = d.users.filter(n => n !== d.me.name);
    setOptions($('negEmp'), staff, 'اختر الموظف');
    setOptions($('negFilter'), staff, 'كل الموظفين');
    setOptions($('smTo'), [{ label: '📢 الكل', value: 'ALL' }, ...staff.map(n => ({ label: n, value: n }))], 'اختار مسئول الشيفت');
    setOptions($('filter'), [...new Set(d.fixed.concat(d.tasks).map(t => t.emp))], 'كل الموظفين');
    setOptions($('cvEmp'), d.me.boss ? d.users : [d.me.name], d.me.boss ? 'اختر الموظف' : null);
    $('cvEmpWrap').hidden = !d.me.boss;
    setOptions($('cvCashier'), d.users, 'مكان مين؟');

    const prevExtraChecked = renderChecksGrid($('extraEmps'), d.users, 'اختر الموظفين:', (name, checked) => {
      checked ? addExtraRow(name) : removeExtraRow(name);
    });
    [...state.extraMap.keys()]
      .filter(n => !prevExtraChecked.includes(n) || !d.users.includes(n))
      .forEach(removeExtraRow);

    render();

    if (isFullShow) {
      $('repOut').replaceChildren();
      $('repCsv').hidden = true;
      $('repPrint').hidden = true;
      state.lastReport = null;
      refreshAuxData();
    }
  }

  function updateTasksBadge() {
    const badge = $('tasksBadge');
    if (!badge || !state.data) return;
    const lateCount = (state.data.tasks || []).filter(t => t.status !== 'مكتملة' && isLate(t)).length;
    badge.textContent = String(lateCount);
    badge.hidden = !lateCount;
  }

  function emitSync(source) {
    if (!state.data) return;
    window.dispatchEvent(new CustomEvent('tasks:sync', { detail: { source } }));
  }

  function refreshAuxData() {
    const tk = state.token;
    if (!tk) return;

    // 1) رسائل الشيفت مرة واحدة وتُخزَّن في state.msgs
    api('smList', [tk])
      .then(list => {
        if (tk !== state.token) return;
        state.msgs = list || [];
        state.msgsLoaded = true;
        updateMsgBadge();
        if (state.tab === 'msg') renderMsgs();
        if (state.data && state.data.me.boss) renderTodayPanel();
        emitSync('msgs');
      })
      .catch(e => {
        if (tk === state.token) toast(e.message, 'err');
      });

    // 2) الأنشطة خارج المهام
    api('getCovers', [tk])
      .then(list => {
        if (tk === state.token) renderCovers(list || []);
      })
      .catch(e => {
        if (tk === state.token) toast(e.message, 'err');
      });

    // 3) مواعيد التسليم + الشيفت الحالي
    api('getBoard', [tk])
      .then(b => {
        if (tk !== state.token) return;
        state.board = { ...state.board, ...(b || {}) };
        updateTasksBadge();
        render();
        emitSync('board');
        if (!state.data || !state.data.me.boss) return;
        return api('getOnShiftAtt', [tk])
          .then(a => {
            if (tk !== state.token) return;
            state.board.shift = a.names || [];
            state.board.leave = a.leave || null;
            state.board.rest = a.rest || null;
            state.board.shiftError = '';
            renderTodayPanel();
          })
          .catch(err => {
            if (tk !== state.token) return;
            state.board.shiftError = err.message;
            renderTodayPanel();
          });
      })
      .catch(e => {
        if (tk === state.token) toast(e.message, 'err');
      });
  }

  function resetToLogin(alertMessage = '') {
    state.token = null;
    state.data = null;
    state.tab = 'fixed';
    state.fixedView = 'mine';
    state.assignOpen = false;
    state.msgs = null;
    state.msgsLoaded = false;
    state.negRows = [];
    state.extraRows = [];
    state.extraMap.clear();
    state.openTasks.clear();
    state.board = { dues: {}, shift: [], leave: null, rest: null, shiftError: '' };
    state.lastReport = null;

    $('extraTimes').replaceChildren();
    $('extraList').replaceChildren();
    $('negList').replaceChildren();
    $('smList').replaceChildren();
    $('list').replaceChildren();
    $('cvList').replaceChildren();
    $('negText').value = $('negFile').value = '';
    $('smText').value = $('smFile').value = '';
    clearNegPreview();
    clearSmPreview();
    $('msgBadge').hidden = true;
    if ($('tasksBadge')) $('tasksBadge').hidden = true;
    window.dispatchEvent(new CustomEvent('tasks:reset'));
    setDrawer(false);

    $('app').hidden = true;
    $('loginWrap').hidden = false;
    if (alertMessage) setInlineError('loginAlert', alertMessage);
  }

  window.onSessionExpired = msg => {
    const remembered = sessionStore.get();
    if (remembered) {
      sessionStore.set(null);
    }
    resetToLogin(msg || 'انتهت الجلسة، سجل دخول من جديد');
  };

  $('togglePin').onclick = () => {
    const pin = $('pin');
    const show = pin.type === 'password';
    pin.type = show ? 'text' : 'password';
    $('togglePin').setAttribute('aria-pressed', show ? 'true' : 'false');
    $('togglePin').setAttribute('aria-label', show ? 'إخفاء الرقم السري' : 'إظهار الرقم السري');
    $('togglePin').textContent = show ? '🙈' : '👁';
  };

  $('loginForm').addEventListener('submit', e => {
    e.preventDefault();
    const name = $('name').value;
    const pin = $('pin').value.trim();
    if (!name) { setInlineError('loginAlert', 'اختر اسمك من القائمة'); $('name').focus(); return; }
    if (!pin) { setInlineError('loginAlert', 'أدخل الرقم السري'); $('pin').focus(); return; }

    const keep = $('keep').checked;
    runAction($('enter'), 'login', [name, pin], r => {
      state.token = r.token;
      $('pin').value = '';
      if ($('pin').type === 'text') $('togglePin').click();
      applySessionData(r.data, true);
      if (keep) {
        const myToken = r.token;
        api('remember', [myToken])
          .then(k => {
            if (state.token === myToken && k) sessionStore.set(k);
          })
          .catch(() => {});
      }
    }, { inlineError: 'loginAlert' });
  });

  $('out').onclick = () => {
    const k = sessionStore.get();
    sessionStore.set(null);
    if (k) api('forget', [k]).catch(() => {});
    resetToLogin('');
  };

  // ---------- Render Core ----------
  function render() {
    if (!state.data) return;
    const tab = state.tab;
    const isFixed = tab === 'fixed';
    const isTasks = tab === 'tasks';
    const isNeg = tab === 'neg';
    const isMsg = tab === 'msg';
    const isExtra = tab === 'extra';
    const isMain = isFixed || isTasks;
    const isSettings = tab === 'settings';
    const isBoss = Boolean(state.data.me.boss);

    $('tFixed').classList.toggle('on', isFixed);
    $('tTasks').classList.toggle('on', isTasks);
    $('tNeg').classList.toggle('on', isNeg);
    $('tMsg').classList.toggle('on', isMsg);
    $('tExtra').classList.toggle('on', isExtra);

    $('tSet').classList.toggle('on', isSettings);
    $('settingsTab').hidden = !isSettings;
    $('negTab').hidden = !isNeg;
    $('smTab').hidden = !isMsg;
    $('extraTab').hidden = !isExtra;

    $('smForm').hidden = state.data.me.role !== 'مدير';
    $('todayPanel').hidden = !(isMain && isBoss);
    $('repPanel').hidden = !(isMain && state.data.me.role === 'مدير');
    $('stats').hidden = !isMain;
    $('sumBox').hidden = !isTasks;
    $('assignToggleWrap').hidden = !isMain;
    $('assign').hidden = !(isMain && state.assignOpen);
    $('newTaskBtn').textContent = state.assignOpen ? 'إغلاق' : '+ مهمة جديدة';
    $('coverBox').hidden = !isTasks;
    $('fixedSwitch').hidden = !(isFixed && isBoss);
    $('swMine').classList.toggle('on', state.fixedView === 'mine');
    $('swOthers').classList.toggle('on', state.fixedView === 'others');

    $('filterBar').hidden = !isMain;
    $('fCount').hidden = !isMain;
    $('list').hidden = !isMain;
    $('filter').hidden = !(isMain && isBoss);
    $('fStatus').hidden = !isTasks;
    $('fDate').hidden = !isTasks;

    if (isMain && isBoss) renderTodayPanel();
    updateTasksBadge();
    if (!isMain) return;

    renderStats();
    if (isTasks) renderSummary();
    renderTaskList();
  }

  function renderStats() {
    const f = $('filter').value;
    const tasks = state.data.tasks.filter(t => !f || t.emp === f);
    const fixedCount = state.data.fixed.filter(t => !f || t.emp === f).length;
    const count = st => tasks.filter(t => t.status === st).length;

    const cards = [
      ['المهام الثابتة', fixedCount, 'fixed', ''],
      ['قيد الانتظار', count('قيد الانتظار'), 'tasks', 'قيد الانتظار'],
      ['جاري العمل', count('جاري العمل'), 'tasks', 'جاري العمل'],
      ['مكتملة', count('مكتملة'), 'tasks', 'مكتملة']
    ].map(([label, value, targetTab, statusFilter]) => {
      const c = el('button', '', 'stat-card');
      c.type = 'button';
      c.setAttribute('aria-label', `${label}: ${value}`);
      c.append(el('div', label, 'stat-label'), el('b', value, 'stat-value'));
      c.onclick = () => {
        state.tab = targetTab;
        $('fStatus').value = statusFilter;
        $('fDate').value = '';
        render();
      };
      return c;
    });
    $('stats').replaceChildren(...cards);
  }

  function renderSummary() {
    const today = isoOf(new Date());
    const rows = state.data.tasks
      .map(t => ({ t, p: parseStart(t.start) }))
      .filter(x => x.p && x.p.iso === today);
    const mins = t => (Number.isFinite(t.mins) ? t.mins : 0);
    const done = rows.filter(x => x.t.status === 'مكتملة').length;

    const children = [
      el('h2', 'ملخص اليوم (حسب تاريخ البدء)'),
      el('div', `مهام اليوم: ${rows.length} | مكتملة: ${done} | إجمالي المدة: ${formatMins(rows.reduce((s, x) => s + mins(x.t), 0))}`, 'meta')
    ];

    if (state.data.me.boss && rows.length) {
      const by = {};
      rows.forEach(x => {
        by[x.t.emp] = by[x.t.emp] || { n: 0, m: 0 };
        by[x.t.emp].n++;
        by[x.t.emp].m += mins(x.t);
      });
      const chips = el('div', '', 'chips');
      Object.keys(by).forEach(n => {
        const info = by[n];
        chips.append(el('span', `${n} — ${info.n} مهمة${info.m ? ' (' + formatMins(info.m) + ')' : ''}`, 'chip'));
      });
      children.push(chips);
    }

    $('sumBox').replaceChildren(...children);
  }

  function renderTodayPanel() {
    const body = $('todayBody');
    body.replaceChildren();
    const openTasks = state.data.tasks.filter(t => t.status !== 'مكتملة');
    const fmt = t => `${t.emp}: ${t.title}`;

    const addLine = (title, items) => {
      const box = el('div', '', 'today-item');
      box.append(
        el('h3', `${title} (${items.length})`),
        el('div', items.length ? items.join(' ، ') : 'مفيش', 'note')
      );
      body.append(box);
    };

    addLine('في الشيفت دلوقتي', state.board.shift || []);
    if (state.board.leave) addLine('إجازة النهارده', state.board.leave);
    if (state.board.rest) addLine('راحة أسبوعية', state.board.rest);
    if (state.board.shiftError) {
      const errBox = el('div', '', 'today-item');
      errBox.append(el('div', 'تعذر قراءة الشيفت: ' + state.board.shiftError, 'meta'));
      body.append(errBox);
    }
    addLine('مهام متأخرة', openTasks.filter(isLate).map(fmt));
    addLine('لسه ما بدأتش', openTasks.filter(t => t.status === 'قيد الانتظار').map(fmt));
    addLine('جاري العمل', openTasks.filter(t => t.status === 'جاري العمل').map(fmt));

    if (state.msgsLoaded) {
      const waiting = (state.msgs || []).filter(m => !m.ack);
      addLine('رسائل من غير تأكيد علم', [...new Set(waiting.map(m => m.to))]);
    } else {
      const waitBox = el('div', '', 'today-item');
      waitBox.append(el('h3', 'رسائل من غير تأكيد علم (...)'), el('div', 'جاري التحميل...', 'meta'));
      body.append(waitBox);
    }
  }

  function buildBadges(t) {
    const box = el('div', '', 'badges-row');
    const dueStr = state.board.dues[t.key];
    if (dueStr) {
      const late = isLate(t);
      box.append(el('span', `⏰ التسليم: ${dueStr}${late ? ' | متأخرة' : ''}`, late ? 'pill late' : 'pill due'));
    }
    const s = dayInfo(t.start);
    if (!s) {
      box.append(el('span', '⏳ لم تبدأ بعد', 'pill tn'));
      return box;
    }
    box.append(el('span', `📅 ${s.name} | 🕐 ${s.time}`, 'pill ' + s.cls));
    if (t.status === 'مكتملة') {
      const e = dayInfo(t.end);
      if (e) box.append(el('span', `🏁 انتهت: ${e.name} | ${e.time}`, 'pill te'));
    }
    return box;
  }

  function buildTaskCard(t) {
    const isTasks = state.tab === 'tasks';
    const isOpenCard = state.openTasks.has(t.key);
    const late = isTasks && isLate(t);
    const c = el('article', '', 'card task-card' + (isOpenCard ? ' open' : '') + (late ? ' late' : ''));
    c.setAttribute('role', 'button');
    c.setAttribute('tabindex', '0');
    c.setAttribute('aria-expanded', isOpenCard ? 'true' : 'false');
    if (isTasks) c.dataset.s = t.status;

    if (isTasks) c.append(buildBadges(t));

    const head = el('div', '', 'task-head');
    const tgl = el('span', isOpenCard ? '▴ إخفاء' : '▾ التفاصيل', 'tgl');
    head.append(el('h2', isTasks ? t.title : t.type), tgl);
    c.append(head, el('div', t.text, 'task-text'));

    let info = 'الموظف: ' + t.emp;
    if (!isTasks) {
      if (t.sub) info += ' | البديل: ' + t.sub;
      if (t.asSub) info += ' (أنت البديل)';
    } else {
      info += ' | بواسطة: ' + t.by + ' | ' + t.status;
      if (t.start) info += ' | البدء: ' + t.start;
      if (Number.isFinite(t.mins)) info += ' | المدة: ' + t.mins + ' دقيقة';
    }
    const notesCount = (t.notes || []).length;
    if (notesCount) info += ' | 💬 ' + notesCount;
    c.append(el('div', info, 'meta task-meta'));

    const activeOpen = isTasks && t.status !== 'مكتملة';
    const actions = el('div', '', 'task-actions');
    if (activeOpen && state.data.me.boss) {
      if (t.status === 'قيد الانتظار' && state.data.me.noStart) {
        const doneBtn = el('button', 'إنهاء المهمة', 'btn-primary btn-sm');
        doneBtn.type = 'button';
        doneBtn.onclick = () => runAction(doneBtn, 'moveTask', [state.token, t.key], d => applySessionData(d, false), { successMsg: 'تم إنهاء المهمة ✅' });
        actions.append(doneBtn);
      } else if (t.status === 'قيد الانتظار') {
        const startBtn = el('button', 'بدء العمل', 'btn-primary btn-sm');
        startBtn.type = 'button';
        startBtn.onclick = () => runAction(startBtn, 'moveTask', [state.token, t.key], d => applySessionData(d, false), { successMsg: 'تم بدء العمل' });
        actions.append(startBtn);
      } else if (t.status === 'جاري العمل') {
        const endBtn = el('button', 'إنهاء المهمة', 'btn-primary btn-sm');
        endBtn.type = 'button';
        endBtn.onclick = () => runAction(endBtn, 'moveTask', [state.token, t.key], d => applySessionData(d, false), { successMsg: 'تم إنهاء المهمة ✅' });
        const pauseBtn = el('button', 'إيقاف مؤقت', 'btn-pause btn-sm');
        pauseBtn.type = 'button';
        pauseBtn.onclick = () => runAction(pauseBtn, 'pauseTask', [state.token, t.key], d => applySessionData(d, false), { successMsg: 'تم الإيقاف المؤقت' });
        actions.append(endBtn, pauseBtn);
      } else if (t.status === 'متوقفة مؤقتًا') {
        const resumeBtn = el('button', 'استئناف', 'btn-primary btn-sm');
        resumeBtn.type = 'button';
        resumeBtn.onclick = () => runAction(resumeBtn, 'resumeTask', [state.token, t.key], d => applySessionData(d, false), { successMsg: 'تم استئناف المهمة' });
        actions.append(resumeBtn);
      }
    }

    if (activeOpen && state.data.me.role === 'مدير') {
      const cancelBtn = el('button', 'إلغاء المهمة', 'btn-danger btn-sm');
      cancelBtn.type = 'button';
      cancelBtn.onclick = () => {
        if (confirm('متأكد إنك عاوز تلغي المهمة: ' + t.title + '؟')) {
          runAction(cancelBtn, 'cancelTask', [state.token, t.key], d => applySessionData(d, false), { successMsg: 'تم إلغاء المهمة' });
        }
      };
      actions.append(cancelBtn);
    }
    // تحويل مهمة ثابتة لمهمة مسندة
    if (!isTasks && state.data.me.boss) {
      const toTask = el('button', 'إسنادها كمهمة', 'btn-outline btn-sm');
      toTask.type = 'button';
      toTask.onclick = () => {
        state.assignOpen = true;
        render();
        $('title').value = t.type;
        $('text').value = t.text;
        $('to').querySelectorAll('input').forEach(x => { x.checked = x.value === t.emp; });
        $('assign').scrollIntoView({ behavior: 'smooth' });
      };
      actions.append(toTask);
    }
    if (actions.children.length) c.append(actions);

    if (activeOpen && state.data.me.role === 'مدير') {
      const moveRow = el('div', '', 'row');
      moveRow.style.marginTop = '8px';
      const sel = el('select');
      sel.setAttribute('aria-label', 'تحويل المهمة إلى موظف');
      setOptions(sel, state.data.users.filter(n => n !== t.emp), 'تحويل المهمة إلى...');
      const goBtn = el('button', 'تحويل', 'btn-outline btn-sm');
      goBtn.type = 'button';
      goBtn.onclick = () => {
        if (!sel.value) { toast('اختر الموظف أولاً', 'info'); return; }
        if (confirm('تحويل المهمة إلى ' + sel.value + '؟')) {
          runAction(goBtn, 'reassignTask', [state.token, t.key, sel.value], d => applySessionData(d, false), { successMsg: 'تم تحويل المهمة' });
        }
      };
      moveRow.append(sel, goBtn);
      c.append(moveRow);
    }

    const extra = el('div', '', 'task-extra');
    (t.notes || []).forEach(n => extra.append(el('div', `${n.by} (${n.at}): ${n.text}`, 'note')));

    const noteForm = el('form', '', 'row note-form');
    const noteInput = el('input');
    noteInput.placeholder = 'اكتب ملاحظة واضغط Enter';
    noteInput.setAttribute('aria-label', 'ملاحظة على المهمة');
    const noteSave = el('button', 'حفظ', 'btn-primary btn-sm');
    noteSave.type = 'submit';
    noteForm.onsubmit = e => {
      e.preventDefault();
      const val = noteInput.value.trim();
      if (!val) return;
      runAction(noteSave, 'addNote', [state.token, t.key, val], d => {
        applySessionData(d, false);
      }, { successMsg: 'تم حفظ الملاحظة ✅' });
    };
        noteForm.append(noteInput, noteSave);
    extra.append(noteForm);
    c.append(extra);

    const toggleCard = () => {
      const openNow = c.classList.toggle('open');
      c.setAttribute('aria-expanded', openNow ? 'true' : 'false');
      tgl.textContent = openNow ? '▴ إخفاء' : '▾ التفاصيل';
      if (openNow) state.openTasks.add(t.key);
      else state.openTasks.delete(t.key);
    };

    c.addEventListener('click', e => {
      if (e.target.closest('button, input, select, textarea, form, .task-extra')) return;
      toggleCard();
    });
    c.addEventListener('keydown', e => {
      if (e.target !== c) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        toggleCard();
      }
    });

    return c;
  }

  function renderTaskList() {
    const list = $('list');
    const isTasks = state.tab === 'tasks';
    const empFilter = $('filter').value;
    const statusFilter = $('fStatus').value;
    const dateFilter = $('fDate').value;
    const nq = normalizeAr($('fSearch').value.trim());

    const base = state.data[state.tab].filter(t => {
      if (empFilter && t.emp !== empFilter) return false;
      if (!isTasks && state.data.me.boss) {
        return state.fixedView === 'mine' ? t.mine : !t.mine;
      }
      return true;
    });

    const filtered = base.filter(t => {
      if (nq) {
        const hay = normalizeAr([
          t.title, t.type, t.text, t.emp, t.by, t.sub, t.status,
          ...(t.notes || []).map(n => n.text)
        ].join(' '));
        if (!hay.includes(nq)) return false;
      }
      if (isTasks) {
        if (statusFilter && t.status !== statusFilter) return false;
        if (dateFilter) {
          const p = parseStart(t.start);
          if (!p || p.iso !== dateFilter) return false;
        }
      }
      return true;
    });

    $('fCount').textContent = base.length ? `المعروض: ${filtered.length} من ${base.length}` : '';

    if (!base.length) {
      list.replaceChildren(el('div', 'لا توجد مهام هنا حالياً', 'card empty-state'));
      return;
    }
    if (!filtered.length) {
      list.replaceChildren(el('div', 'مفيش نتائج مطابقة للفلاتر', 'card empty-state'));
      return;
    }

    if (!isTasks) {
      list.replaceChildren(...filtered.map(buildTaskCard));
      return;
    }

    const withMeta = filtered
      .map(t => ({ t, p: parseStart(t.start) }))
      .sort((a, b) => (b.p ? b.p.ts : 9e15) - (a.p ? a.p.ts : 9e15));

    const labelOf = x => (x.p ? dayLabel(x.p.iso) : 'لم تبدأ بعد');
    const counts = {};
    withMeta.forEach(x => { const l = labelOf(x); counts[l] = (counts[l] || 0) + 1; });

    const out = [];
    let last = null;
    withMeta.forEach(x => {
      const l = labelOf(x);
      if (l !== last) {
        const g = el('div', '', 'grp');
        g.append(el('span', l), el('small', counts[l] + ' مهمة'));
        out.push(g);
        last = l;
      }
      out.push(buildTaskCard(x.t));
    });
    list.replaceChildren(...out);
  }

  // ---------- Covers ----------
  function renderCovers(list) {
    if (!list.length) {
      $('cvList').replaceChildren(el('div', 'مفيش أنشطة خارج المهام حالياً', 'meta'));
      return;
    }
    $('cvList').replaceChildren(...list.map(c => {
      const row = el('div', '', 'note row wrap-row');
      const txt = `${c.emp} | ${c.type}${c.cashier ? ' مكان ' + c.cashier : ''} | من: ${c.from}` +
        (c.to ? ` | إلى: ${c.to} | المدة: ${c.mins} دقيقة` : ' | شغال دلوقتي') +
        (c.note ? ' | ' + c.note : '');
      const span = el('span', txt);
      span.style.flex = '1';
      row.append(span);
      if (!c.to) {
        const end = el('button', 'إنهاء', 'btn-danger btn-sm');
        end.type = 'button';
        end.onclick = () => runAction(end, 'endCover', [state.token, c.id], () => {
          refreshAll();
        }, { successMsg: 'تم إنهاء النشاط' });
        row.append(end);
      }
      return row;
    }));
  }

  // ---------- Negatives / Positives ----------
  function renderNegs(rows) {
    if (rows) state.negRows = rows;
    const f = $('negFilter').value;
    const list = state.negRows.filter(r => !f || r[2] === f);
    const isPos = r => String(r[3]).startsWith('✅');
    const posCount = list.filter(isPos).length;
    $('negCount').textContent = `إيجابيات: ${posCount} | سلبيات: ${list.length - posCount}`;

    if (!list.length) {
      $('negList').replaceChildren(el('div', 'لا توجد سجلات مطابقة', 'card empty-state'));
      return;
    }

    $('negList').replaceChildren(...list.map(r => {
      const c = el('article', '', 'card neg-card' + (isPos(r) ? ' pos' : ''));
      c.append(el('h2', r[2]), el('div', r[1], 'meta'), el('div', r[3], 'pre-text'));
      if (r[5] && r[5] !== state.data.me.name) {
        c.append(el('div', `سجّلها: ${r[5]}${r[6] ? ' (' + r[6] + ')' : ''}`, 'meta'));
      }
      const actions = el('div', '', 'task-actions');
      if (r[4]) {
        const v = el('button', 'عرض الصورة', 'btn-outline btn-sm');
        v.type = 'button';
        v.onclick = () => runAction(v, 'getNegativeImage', [state.token, r[0]], src => {
          const img = el('img');
          img.src = src;
          img.alt = 'صورة مرفقة';
          v.replaceWith(img);
        });
        actions.append(v);
      }
      const del = el('button', 'حذف', 'btn-danger btn-sm');
      del.type = 'button';
      del.onclick = () => {
        if (confirm('متأكد من الحذف؟')) {
          runAction(del, 'deleteNegative', [state.token, r[0]], renderNegs, { successMsg: 'تم الحذف' });
        }
      };
      actions.append(del);
      c.append(actions);
      return c;
    }));
  }

  function loadNegs(btn = null, showSuccess = false) {
    runAction(btn, 'getNegatives', [state.token], rows => {
      renderNegs(rows);
      if (showSuccess) updateClock();
    }, showSuccess ? { successMsg: 'تم التحديث' } : {});
  }

  // ---------- Shift Messages ----------
  function updateMsgBadge() {
    if (!state.data || !state.msgs) return;
    const waiting = state.msgs.filter(m => !m.ack && m.to === state.data.me.name).length;
    const badge = $('msgBadge');
    badge.textContent = String(waiting);
    badge.hidden = !waiting;
  }

  function renderMsgs() {
    const list = state.msgs || [];
    updateMsgBadge();

    if (!list.length) {
      $('smList').replaceChildren(el('div', 'مفيش رسائل النهارده', 'card empty-state'));
      return;
    }

    // للموظف العادي عرض مباشر؛ للمدير تجميع الرسائل المرسلة للجميع
    if (state.data.me.role !== 'مدير') {
      $('smList').replaceChildren(...list.map(m => {
        const c = el('article', '', 'card sm-card' + (m.ack ? ' done' : ''));
        c.append(
          el('h2', m.type),
          el('div', `من: ${m.from} | إلى: ${m.to} | ${m.at}`, 'meta'),
          el('p', m.text, 'pre-text')
        );
        const actions = el('div', '', 'task-actions');
        if (m.image) {
          const v = el('button', 'عرض الصورة', 'btn-outline btn-sm');
          v.type = 'button';
          v.onclick = () => runAction(v, 'smImage', [state.token, m.image], src => {
            const img = el('img'); img.src = src; img.alt = 'صورة مرفقة'; v.replaceWith(img);
          });
          actions.append(v);
        }
        if (m.ack) {
          c.append(el('div', `✔ تم العلم: ${m.ack} - ${m.ackAt}`, 'meta'));
        } else if (m.to === state.data.me.name) {
          const ack = el('button', 'تم العلم', 'btn-primary btn-sm');
          ack.type = 'button';
          ack.onclick = () => runAction(ack, 'smAck', [state.token, m.id], updated => {
            state.msgs = updated || [];
            renderMsgs();
          }, { successMsg: 'تم تأكيد العلم ✅' });
          actions.append(ack);
        } else {
          c.append(el('div', 'لسه متأكدش العلم', 'meta'));
        }
        if (actions.children.length) c.append(actions);
        return c;
      }));
      return;
    }

    const groups = new Map();
    list.forEach(m => {
      const k = [m.from, m.type, m.text, m.image, m.at].join('\u0001');
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(m);
    });

    $('smList').replaceChildren(...[...groups.values()].map(g => {
      const f = g[0];
      const acked = g.filter(m => m.ack);
      const pend = g.filter(m => !m.ack);
      const c = el('article', '', 'card sm-card' + (pend.length ? '' : ' done'));
      const who = g.length === 1 ? f.to : `${g.length} موظف`;

      c.append(
        el('h2', f.type),
        el('div', `من: ${f.from} | إلى: ${who} | ${f.at}`, 'meta'),
        el('p', f.text, 'pre-text')
      );

      const actions = el('div', '', 'task-actions');
      if (f.image) {
        const v = el('button', 'عرض الصورة', 'btn-outline btn-sm');
        v.type = 'button';
        v.onclick = () => runAction(v, 'smImage', [state.token, f.image], src => {
          const img = el('img'); img.src = src; img.alt = 'صورة مرفقة'; v.replaceWith(img);
        });
        actions.append(v);
      }

      let det = null;
      if (g.length === 1) {
        c.append(el('div', f.ack ? `✔ تم العلم: ${f.ack} - ${f.ackAt}` : 'لسه متأكدش العلم', 'meta'));
      } else {
        c.append(el('div', `✔ تم العلم: ${acked.length} من ${g.length}${pend.length ? ' | لسه: ' + pend.length : ' | الكل علّم'}`, 'meta'));
        det = el('div', '', 'sm-det');
        g.forEach(m => det.append(el('span', m.to + (m.ack ? ' ✔ ' + m.ackAt : ' ⏳'), m.ack ? 'ok' : 'wait')));
        const tog = el('button', 'عرض التفاصيل', 'btn-outline btn-sm');
        tog.type = 'button';
        tog.onclick = () => {
          const on = det.classList.toggle('on');
          tog.textContent = on ? 'إخفاء التفاصيل' : 'عرض التفاصيل';
        };
        actions.append(tog);
      }

      const mineCopy = pend.find(m => m.to === state.data.me.name);
      if (mineCopy) {
        const ack = el('button', 'تم العلم', 'btn-primary btn-sm');
        ack.type = 'button';
        ack.onclick = () => runAction(ack, 'smAck', [state.token, mineCopy.id], updated => {
          state.msgs = updated || [];
          renderMsgs();
        }, { successMsg: 'تم تأكيد العلم ✅' });
        actions.append(ack);
      }

      const del = el('button', g.length > 1 ? `حذف الكل (${g.length})` : 'حذف', 'btn-danger btn-sm');
      del.type = 'button';
      del.onclick = () => {
        const q = g.length > 1
          ? `متأكد إنك عاوز تحذف الرسالة من ${g.length} موظف؟`
          : 'متأكد إنك عاوز تحذف الرسالة؟';
        if (confirm(q)) {
          runAction(del, 'smDeleteMany', [state.token, g.map(m => m.id)], updated => {
            state.msgs = updated || [];
            renderMsgs();
          }, { successMsg: 'تم حذف الرسالة' });
        }
      };
      actions.append(del);

      c.append(actions);
      if (det) c.append(det);
      return c;
    }));
  }

  function loadMsgs() {
    runAction(null, 'smList', [state.token], list => {
      state.msgs = list || [];
      state.msgsLoaded = true;
      renderMsgs();
      if (state.data && state.data.me.boss) renderTodayPanel();
    });
  }

  // ---------- Overtime ----------
  function addExtraRow(name) {
    if (state.extraMap.has(name)) return;
    const row = el('div', '', 'extra-emp-row');
    const from = el('input'); from.type = 'datetime-local';
    const to = el('input'); to.type = 'datetime-local';
    const total = el('div', '', 'meta');

    const grid = el('div', '', 'grid-2');
    const fWrap = el('div', '', 'field'); fWrap.append(el('label', 'من'), from);
    const tWrap = el('div', '', 'field'); tWrap.append(el('label', 'إلى'), to);
    grid.append(fWrap, tWrap);

    row.append(el('h2', name), grid, total);
    $('extraTimes').append(row);
    state.extraMap.set(name, { row, from, to, total });

    const calc = () => {
      const m = Math.round((new Date(to.value) - new Date(from.value)) / 60000);
      total.textContent = !from.value || !to.value
        ? 'الإضافي: -'
        : m > 0
          ? `الإضافي: ${Math.floor(m / 60)} ساعة و ${m % 60} دقيقة`
          : 'وقت "إلى" لازم يكون بعد "من"';
    };
    from.onchange = to.onchange = calc;
    calc();

    const tk = state.token;
    api('getEmployeeTime', [tk, name])
      .then(t => {
        if (tk !== state.token || !state.extraMap.has(name)) return;
        if (!from.value && t && t.from) from.value = t.from;
        calc();
        if (!t || !t.from) total.textContent = 'مفيش ميعاد انصراف مسجل، اكتبه بإيدك';
      })
      .catch(e => toast(e.message, 'err'));
  }

  function removeExtraRow(name) {
    const r = state.extraMap.get(name);
    if (r) { r.row.remove(); state.extraMap.delete(name); }
  }

  function renderExtra(rows) {
    state.extraRows = rows || [];
    if (!state.extraRows.length) {
      $('extraList').replaceChildren(el('div', 'مفيش وقت إضافي متسجل', 'card empty-state'));
      return;
    }
    $('extraList').replaceChildren(...state.extraRows.map(r => {
      const c = el('article', '', 'card');
      c.append(
        el('h2', r.emp),
        el('div', `من: ${r.from} | إلى: ${r.to} | المدة: ${r.mins} دقيقة`),
        el('div', `${r.reason ? r.reason + ' | ' : ''}سجلها: ${r.by}`, 'meta')
      );
      const del = el('button', 'حذف', 'btn-danger btn-sm');
      del.type = 'button';
      del.style.marginTop = '8px';
      del.onclick = () => {
        if (confirm('متأكد من الحذف؟')) {
          runAction(del, 'deleteExtra', [state.token, r.id], renderExtra, { successMsg: 'تم حذف السجل' });
        }
      };
      c.append(del);
      return c;
    }));
  }

  // ---------- Monthly Report + CSV Export ----------
  function exportCsv(rep) {
    const esc = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const lines = [
      rep.headers.map(esc).join(','),
      ...rep.rows.map(r => r.map(esc).join(','))
    ];
    // BOM علشان Excel يفتح العربي صح
    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `تقرير_المهام_${rep.from}_إلى_${rep.to}.csv`;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  $('repMonth').value = isoOf(new Date()).slice(0, 7);
  $('repGo').onclick = async () => {
    const mv = $('repMonth').value;
    if (!mv) { toast('اختر الشهر أولاً', 'info'); return; }
    $('repOut').textContent = 'جاري تحميل التقرير...';
    $('repCsv').hidden = true;
    $('repPrint').hidden = true;
    try {
      const [y, m] = mv.split('-').map(Number);
      const from = new Date(Date.UTC(y, m - 2, 21)).toISOString().slice(0, 10);
      const to = `${mv}-20`;
      const inside = s => { const k = dayKey(s); return Boolean(k && k >= from && k <= to); };
      const [neg, extra] = await Promise.all([
        canNeg() ? api('getNegatives', [state.token]) : Promise.resolve([]),
        api('getExtra', [state.token])
      ]);
      const headers = ['الموظف', 'المهام', 'المكتملة', 'المتأخرة', 'مدة الشغل (د)', 'السلبيات', 'الإضافي (د)'];
      const rows = state.data.users.map(n => {
        const mine = state.data.tasks.filter(t => t.emp === n && inside(t.start || state.board.dues[t.key]));
        const negCount = canNeg()
          ? (neg || []).filter(r => r[2] === n && inside(r[1]) && !String(r[3]).startsWith('✅')).length
          : '-';
        const extraMins = (extra || [])
          .filter(r => r.emp === n && inside(r.from))
          .reduce((s, r) => s + (Number(r.mins) || 0), 0);
        return [
          n,
          mine.length,
          mine.filter(t => t.status === 'مكتملة').length,
          mine.filter(isLate).length,
          mine.reduce((s, t) => s + (Number(t.mins) || 0), 0),
          negCount,
          extraMins
        ];
      });

      const table = el('table', '', 'rep');
      const thead = el('thead');
      const htr = el('tr');
      headers.forEach(h => htr.append(el('th', h)));
      thead.append(htr);

      const tbody = el('tbody');
      rows.forEach(r => {
        const tr = el('tr');
        r.forEach(v => tr.append(el('td', v)));
        tbody.append(tr);
      });
      table.append(thead, tbody);

      state.lastReport = { from, to, headers, rows };
      $('repOut').replaceChildren(el('div', `الفترة: من ${from} إلى ${to}`, 'meta'), table);
      $('repCsv').hidden = false;
      $('repPrint').hidden = false;
    } catch (e) {
      $('repOut').textContent = 'خطأ: ' + e.message;
    }
  };
  $('repCsv').onclick = () => state.lastReport && exportCsv(state.lastReport);
  $('repPrint').onclick = () => window.print();

  // ---------- Forms & Events ----------
  $('newTaskBtn').onclick = () => { state.assignOpen = !state.assignOpen; render(); };

  $('pickAll').onclick = () => {
    const boxes = [...$('to').querySelectorAll('input')];
    const turnOn = !boxes.every(c => c.checked);
    boxes.forEach(c => { c.checked = turnOn; });
  };
  $('pickShift').onclick = () => {
    const shift = state.board.shift || [];
    if (!shift.length) { toast('مفيش بيانات للشيفت الحالي', 'info'); return; }
    $('to').querySelectorAll('input').forEach(c => { c.checked = shift.includes(c.value); });
  };

  $('assign').onsubmit = e => {
    e.preventDefault();
    const picked = [...$('to').querySelectorAll('input:checked')].map(c => c.value);
    const title = $('title').value.trim();
    if (!title) { toast('اكتب عنوان المهمة', 'info'); $('title').focus(); return; }
    if (!picked.length) { toast('اختر موظف واحد على الأقل', 'info'); return; }

    runAction($('add'), 'addTaskDue', [state.token, title, $('text').value, picked, $('due').value], d => {
      $('title').value = $('text').value = $('due').value = '';
      $('to').querySelectorAll('input').forEach(c => { c.checked = false; });
      state.assignOpen = false;
      state.tab = 'tasks';
      applySessionData(d, true);
    }, { successMsg: 'تم إسناد المهمة ✅' });
  };

  setOptions($('cvType'), COVER_TYPES);
  const syncCoverType = () => { $('cvCashierWrap').hidden = $('cvType').value !== 'تغطية كاشير'; };
  $('cvType').onchange = syncCoverType;
  syncCoverType();

  $('cvStart').onclick = () => {
    if (!$('cvEmp').value) { toast('اختر الموظف', 'info'); return; }
    if ($('cvType').value === 'تغطية كاشير' && !$('cvCashier').value) { toast('اختر مكان مين', 'info'); return; }
    if ($('cvType').value === 'أخرى' && !$('cvNote').value.trim()) { toast('اكتب ملاحظة لنشاط "أخرى"', 'info'); return; }
    runAction($('cvStart'), 'startCover',
      [state.token, $('cvEmp').value, $('cvType').value, $('cvCashier').value, $('cvNote').value],
      () => { $('cvNote').value = ''; refreshAll(); },
      { successMsg: 'تم بدء النشاط' }
    );
  };

  $('negForm').onsubmit = async e => {
    e.preventDefault();
    const emp = $('negEmp').value;
    const text = $('negText').value.trim();
    const file = $('negFile').files && $('negFile').files[0];
    if (!emp) { toast('اختر الموظف', 'info'); return; }
    if (!text && !file) { toast('اكتب التفاصيل أو أرفق صورة', 'info'); return; }

    let image = '';
    if (file) {
      try { image = await shrinkImage(file); } catch (err) { toast(err.message, 'err'); return; }
    }
    const payload = `${$('negType').value}${text ? ' ' + text : ''}`;
    runAction($('negSave'), 'addNegative', [state.token, emp, payload, image], rows => {
      $('negText').value = $('negFile').value = '';
      clearNegPreview();
      renderNegs(rows);
    }, { successMsg: 'تم الحفظ ✅' });
  };

  $('smForm').onsubmit = async e => {
    e.preventDefault();
    const to = $('smTo').value;
    const text = $('smText').value.trim();
    const file = $('smFile').files && $('smFile').files[0];
    if (!to || (!text && !file)) {
      toast('اختار المستلم واكتب رسالة أو ارفع صورة', 'info');
      return;
    }
    const recipients = [...$('smTo').options].map(o => o.value).filter(v => v && v !== 'ALL');
    if (to === 'ALL' && !confirm(`إرسال الرسالة لكل الموظفين (${recipients.length})؟`)) return;

    let image = '';
    if (file) {
      try { image = await shrinkImage(file); } catch (err) { toast(err.message, 'err'); return; }
    }
    runAction($('smSend'), 'smSend', [state.token, { to, recipients, text, image, type: $('smType').value }], list => {
      $('smText').value = $('smFile').value = '';
      clearSmPreview();
      state.msgs = list || [];
      state.msgsLoaded = true;
      renderMsgs();
    }, { successMsg: 'تم إرسال الرسالة ✅' });
  };

  $('extraForm').onsubmit = async e => {
    e.preventDefault();
    const queue = [...state.extraMap.entries()];
    if (!queue.length) { toast('اختر موظف واحد على الأقل', 'info'); return; }
    const bad = queue.find(([, r]) => !r.from.value || !r.to.value || r.to.value <= r.from.value);
    if (bad) { toast('راجع مواعيد: ' + bad[0], 'err'); return; }

    const btn = $('extraSave');
    btn.disabled = true;
    btn.classList.add('btn-loading');
    let saved = 0;
    const failed = [];
    const reason = $('extraReason').value;

    for (const [name, r] of queue) {
      try {
        const res = await api('addExtra', [state.token, [name], r.from.value, r.to.value, reason]);
        $('extraEmps').querySelectorAll('input').forEach(c => { if (c.value === name) c.checked = false; });
        removeExtraRow(name);
        renderExtra(res);
        saved++;
      } catch (err) {
        failed.push(`${name}: ${err.message}`);
      }
    }

    btn.disabled = false;
    btn.classList.remove('btn-loading');

    if (saved && !failed.length) {
      $('extraReason').value = '';
      toast(`تم تسجيل الوقت الإضافي (${saved}) ✅`, 'ok');
    } else if (saved && failed.length) {
      toast(`تم حفظ ${saved} وفشل ${failed.length}: ${failed.join(' | ')}`, 'err', 6000);
    } else {
      toast(failed.join(' | ') || 'تعذر الحفظ', 'err', 6000);
    }
  };

  function refreshAll() {
    if (state.tab === 'neg') { loadNegs($('refresh'), true); return; }
    if (state.tab === 'extra') {
      runAction($('refresh'), 'getExtra', [state.token], rows => {
        renderExtra(rows);
        updateClock();
      }, { successMsg: 'تم التحديث' });
      return;
    }
    if (state.tab === 'msg') {
      runAction($('refresh'), 'smList', [state.token], list => {
        state.msgs = list || [];
        state.msgsLoaded = true;
        renderMsgs();
        updateClock();
        emitSync('msgs');
      }, { successMsg: 'تم التحديث' });
      return;
    }
    runAction($('refresh'), 'getData', [state.token], d => applySessionData(d, true), { successMsg: 'تم التحديث' });
  }

  $('refresh').onclick = refreshAll;

  // Navigation Tabs
  $('tFixed').onclick = () => { state.tab = 'fixed'; render(); };
  $('tTasks').onclick = () => { state.tab = 'tasks'; render(); };
  $('tNeg').onclick = () => { state.tab = 'neg'; render(); loadNegs(); };
  $('tMsg').onclick = () => {
    state.tab = 'msg';
    render();
    if (state.msgsLoaded) renderMsgs();
    else loadMsgs();
  };
  $('tExtra').onclick = () => {
    state.tab = 'extra';
    render();
    runAction(null, 'getExtra', [state.token], renderExtra);
  };

  $('tSet').onclick = () => { state.tab = 'settings'; render(); };
  $('setNoStart').onchange = () => runAction($('setNoStart'), 'setNoStart', [state.token, $('setNoStart').checked],
    d => applySessionData(d, false), { successMsg: 'تم حفظ الإعداد' });

  $('swMine').onclick = () => { state.fixedView = 'mine'; render(); };
  $('swOthers').onclick = () => { state.fixedView = 'others'; render(); };

  // Filters
  setOptions($('fStatus'), TASK_STATUSES, 'كل الحالات');
  $('filter').onchange = () => {
    renderStats();
    renderTaskList();
  };
  $('fSearch').oninput = renderTaskList;
  $('fStatus').onchange = renderTaskList;
  $('fDate').onchange = renderTaskList;
  $('fClear').onclick = () => {
    $('fSearch').value = '';
    $('fStatus').value = '';
    $('fDate').value = '';
    $('filter').value = '';
    renderStats();
    renderTaskList();
  };
  $('negFilter').onchange = () => renderNegs();

  // ---------- Bootstrap ----------
  function init() {
    const remembered = sessionStore.get();
    if (remembered) {
      $('loginLoadingHint').hidden = false;
      $('enter').disabled = true;
      api('resume', [remembered])
        .then(r => {
          state.token = r.token;
          applySessionData(r.data, true);
        })
        .catch(e => {
          if (e.message.includes('انتهت الجلسة')) sessionStore.set(null);
          setInlineError('loginAlert', e.message);
        })
        .finally(() => {
          $('loginLoadingHint').hidden = true;
        });
    }

    api('getNames', [])
      .then(names => {
        setOptions($('name'), names || [], 'اختر الاسم');
        $('name').disabled = false;
        $('enter').disabled = false;
      })
      .catch(e => {
        setOptions($('name'), [], 'تعذر تحميل الأسماء');
        setInlineError('loginAlert', e.message || 'تعذر تحميل قائمة الأسماء');
      });
  }

  function refreshBackground() {
    if (!state.token || !state.data || state.busyCount > 0) return Promise.resolve(false);
    const active = document.activeElement;
    if (active && /^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName) && active.closest('form')) {
      return Promise.resolve(false);
    }
    const tk = state.token;
    return api('getData', [tk])
      .then(d => {
        if (tk !== state.token || !d) return false;
        applySessionData(d, true);
        return true;
      })
      .catch(() => false);
  }

  window.tasksBridge.getToken = () => state.token;
  window.tasksBridge.getMe = () => state.data && state.data.me;
  window.tasksBridge.toast = toast;
  window.tasksBridge.openTab = tab => {
    if (!state.data) return;
    if (tab === 'neg' && !canNeg()) return;
    if (tab === 'extra' && !state.data.me.boss) return;
    state.tab = tab;
    render();
    if (tab === 'msg') {
      if (state.msgsLoaded) renderMsgs();
      else loadMsgs();
    }
  };
  window.tasksBridge.getSnapshot = () => {
    if (!state.data) return null;
    const tasks = state.data.tasks || [];
    return {
      me: state.data.me,
      tasks: tasks.map(t => ({
        key: t.key,
        title: t.title,
        emp: t.emp,
        status: t.status,
        late: t.status !== 'مكتملة' && isLate(t)
      })),
      msgsLoaded: state.msgsLoaded,
      msgs: (state.msgs || []).map(m => ({
        id: m.id,
        from: m.from,
        to: m.to,
        type: m.type,
        ack: Boolean(m.ack)
      }))
    };
  };
  window.tasksBridge.refreshBackground = refreshBackground;

  init();
})();
