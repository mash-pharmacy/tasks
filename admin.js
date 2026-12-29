// شاشة إدارة الموظفين داخل الإعدادات
(() => {
  'use strict';
  const { api, getToken, getMe } = window.tasksBridge;
  const $ = id => document.getElementById(id);
  const FIELDS = { name: 'admName', role: 'admRole', start: 'admStart', end: 'admEnd', rest: 'admRest', code: 'admCode' };
  let users = [];

  const say = (text, ok) => {
    const box = $('admMsg');
    box.textContent = text;
    box.className = ok ? 'helper-note' : 'inline-alert';
    box.hidden = !text;
  };

  function isAdmin(me) {
    return Boolean(me && me.role === 'مدير' && String(me.name || '').includes('محمد رجب'));
  }

  function fill() {
    const u = users.find(x => x.name === $('admPick').value);
    Object.entries(FIELDS).forEach(([k, id]) => {
      $(id).value = u ? (u[k] ?? '') : (k === 'role' ? 'موظف' : '');
    });
    $('admName').readOnly = Boolean(u); // الاسم مربوط بالمهام القديمة
    $('admPin').value = '';
    $('admActive').checked = u ? Boolean(u.active) : true;
  }

  function show(res, selected) {
    users = Array.isArray(res && res.users) ? res.users : [];
    const roles = Array.isArray(res && res.roles) && res.roles.length ? res.roles : ['موظف', 'مسئول', 'مسئول شيفت', 'مدير'];
    $('admRole').replaceChildren(...roles.map(r => new Option(r, r)));
    $('admPick').replaceChildren(
      new Option('➕ موظف جديد', ''),
      ...users.map(u => new Option(u.name + (u.active ? '' : ' (موقوف)'), u.name))
    );
    $('admPick').value = selected && users.some(u => u.name === selected) ? selected : '';
    fill();
  }

  function loadUsers(selected) {
    say('جاري تحميل الموظفين...', true);
    $('admSave').disabled = true;
    const reloadBtn = $('admReload');
    if (reloadBtn) reloadBtn.disabled = true;
    api('adminList', [getToken()])
      .then(res => {
        show(res, selected);
        say('');
        $('admSave').disabled = false;
      })
      .catch(e => {
        const raw = e && e.message ? e.message : 'تعذر تحميل قائمة الموظفين';
        const hint = /adminList|دالة|معروف|unknown|action/i.test(raw)
          ? `${raw} — تأكد إن ملف Admin.gs مضاف في Apps Script وإنك عملت Deploy → New version على نفس الرابط.`
          : raw;
        say(hint, false);
      })
      .finally(() => {
        if (reloadBtn) reloadBtn.disabled = false;
      });
  }

  $('tSet').addEventListener('click', () => {
    const me = getMe();
    $('adminBox').hidden = true;
    say('');
    if (!isAdmin(me)) return;
    $('adminBox').hidden = false;
    loadUsers($('admPick').value);
  });

  if ($('admReload')) {
    $('admReload').onclick = () => {
      if (!isAdmin(getMe())) return;
      loadUsers($('admPick').value);
    };
  }

  $('admPick').onchange = () => { say(''); fill(); };

  $('adminBox').onsubmit = e => {
    e.preventDefault();
    const isNew = !$('admPick').value;
    const u = { isNew, pin: $('admPin').value.trim(), active: $('admActive').checked };
    Object.entries(FIELDS).forEach(([k, id]) => { u[k] = $(id).value.trim(); });

    if (!u.name) { say('اكتب اسم الموظف أولاً', false); $('admName').focus(); return; }
    if (isNew && !u.pin) { say('اكتب رقم سري للموظف الجديد', false); $('admPin').focus(); return; }

    say('');
    $('admSave').disabled = true;
    $('admSave').classList.add('btn-loading');
    api('adminSave', [getToken(), u])
      .then(res => {
        show(res, u.name);
        say('تم الحفظ ✅', true);
        $('refresh').click();
      })
      .catch(err => say(err && err.message ? err.message : 'تعذر الحفظ', false))
      .finally(() => {
        $('admSave').disabled = false;
        $('admSave').classList.remove('btn-loading');
      });
  };
})();
