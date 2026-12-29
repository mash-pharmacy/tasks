// شاشة إدارة الموظفين داخل الإعدادات
(() => {
  'use strict';
  const { api, getToken, getMe } = window.tasksBridge;
  const $ = id => document.getElementById(id);
  const FIELDS = { name: 'admName', role: 'admRole', start: 'admStart', end: 'admEnd', rest: 'admRest', code: 'admCode' };
  let users = [];

  const say = (text, ok) => { $('admMsg').textContent = text; $('admMsg').className = ok ? 'helper-note' : 'inline-alert'; $('admMsg').hidden = !text; };

  function fill() {
    const u = users.find(x => x.name === $('admPick').value);
    Object.entries(FIELDS).forEach(([k, id]) => { $(id).value = u ? u[k] : (k === 'role' ? 'موظف' : ''); });
    $('admName').readOnly = Boolean(u); // الاسم مربوط بالمهام القديمة
    $('admPin').value = '';
    $('admActive').checked = u ? u.active : true;
  }

  function show(res, selected) {
    users = res.users;
    $('admRole').replaceChildren(...res.roles.map(r => new Option(r, r)));
    $('admPick').replaceChildren(new Option('➕ موظف جديد', ''),
      ...users.map(u => new Option(u.name + (u.active ? '' : ' (موقوف)'), u.name)));
    $('admPick').value = selected || '';
    fill();
  }

  $('tSet').addEventListener('click', () => {
    const me = getMe();
    $('adminBox').hidden = true;
    say('');
    if (!me || me.role !== 'مدير' || !me.name.includes('محمد رجب')) return;
    $('adminBox').hidden = false;
    $('admSave').disabled = true;
    api('adminList', [getToken()])
      .then(res => { show(res); $('admSave').disabled = false; })
      .catch(e => say(e.message));
  });

  $('admPick').onchange = () => { say(''); fill(); };

  $('adminBox').onsubmit = e => {
    e.preventDefault();
    const u = { isNew: !$('admPick').value, pin: $('admPin').value.trim(), active: $('admActive').checked };
    Object.entries(FIELDS).forEach(([k, id]) => { u[k] = $(id).value.trim(); });
    say('');
    $('admSave').disabled = true;
    api('adminSave', [getToken(), u])
      .then(res => { show(res, u.name); say('تم الحفظ ✅', true); $('refresh').click(); })
      .catch(err => say(err.message))
      .finally(() => { $('admSave').disabled = false; });
  };
})();
