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

  const DAYS = ['السبت', 'الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'];
  const SHIFTS = [['08:00','16:00','8ص – 4م'], ['12:00','22:00','12ظ – 10م'], ['15:00','00:00','3م – 12ل'], ['16:00','02:00','4م – 2ص'], ['18:00','02:00','6م – 2ص']];

  function chip(label, on, click) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'adm-chip';
    b.textContent = label;
    b.setAttribute('aria-pressed', on);
    b.onclick = click;
    return b;
  }

  function paint() {
    $('admRoles').replaceChildren(...[...$('admRole').options].map(o =>
      chip(o.value, $('admRole').value === o.value, () => { $('admRole').value = o.value; paint(); })));
    $('admDays').replaceChildren(...DAYS.map(d =>
      chip(d, $('admRest').value === d, () => { $('admRest').value = d; paint(); })));
    $('admShifts').replaceChildren(...SHIFTS.map(([s, e, l]) =>
      chip(l, $('admStart').value === s && $('admEnd').value === e, () => { setTime('admStart', s); setTime('admEnd', e); paint(); })));
  }

  // لو الوقت المحفوظ بصيغة غير معروفة نسيبه نص زي ما هو عشان مايتمسحش
  function setTime(id, v) {
    const m = /^(\d{1,2}):(\d{2})(:\d{2})?$/.exec(String(v).trim());
    $(id).type = v && !m ? 'text' : 'time';
    $(id).value = m ? m[1].padStart(2, '0') + ':' + m[2] : v;
  }

  function list() {
    const q = $('admSearch').value.trim();
    const pick = name => { $('admPick').value = name; say(''); fill(); };
    const shown = users.filter(u => `${u.name} ${u.code ?? ''}`.includes(q));
    $('admList').replaceChildren(
      chip('+ موظف جديد', !$('admPick').value, () => pick('')),
      ...shown.map(u => chip(u.name + (u.active ? '' : ' (موقوف)'), $('admPick').value === u.name, () => pick(u.name))));
  }

  function fill() {
    const u = users.find(x => x.name === $('admPick').value);
    Object.entries(FIELDS).forEach(([k, id]) => {
      $(id).value = u ? (u[k] ?? '') : (k === 'role' ? 'موظف' : '');
    });
    $('admName').readOnly = Boolean(u); // الاسم مربوط بالمهام القديمة
    $('admPin').value = '';
    $('admPin').type = 'password';
    $('admEye').textContent = 'إظهار';
    $('admActive').checked = u ? Boolean(u.active) : true;
    setTime('admStart', u ? (u.start ?? '') : '');
    setTime('admEnd', u ? (u.end ?? '') : '');
    $('admPin').placeholder = u ? 'سيبه فاضي لو مش هتغيره' : 'مطلوب';
    $('admTitle').textContent = u ? 'تعديل: ' + u.name : 'موظف جديد';
    $('admSave').textContent = u ? 'حفظ التعديلات' : 'إضافة الموظف';
    paint();
    list();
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

  $('admSearch').oninput = list;
  $('admSearch').onkeydown = e => { if (e.key === 'Enter') e.preventDefault(); };
  const showPin = on => {
    $('admPin').type = on ? 'text' : 'password';
    $('admEye').textContent = on ? 'إخفاء' : 'إظهار';
  };
  $('admEye').onclick = () => showPin($('admPin').type === 'password');
  $('admGen').onclick = () => {
    showPin(true); // الرقم المولّد لازم يتسجل قبل الحفظ
    $('admPin').value = String(1000 + crypto.getRandomValues(new Uint32Array(1))[0] % 9000);
  };

  $('adminBox').onsubmit = e => {
    e.preventDefault();
    const isNew = !$('admPick').value;
    const u = { isNew, pin: $('admPin').value.trim(), active: $('admActive').checked };
    Object.entries(FIELDS).forEach(([k, id]) => { u[k] = $(id).value.trim(); });

    if (!u.name) { say('اكتب اسم الموظف أولاً', false); $('admName').focus(); return; }
    if (isNew && !u.pin) { say('اكتب رقم سري للموظف الجديد', false); $('admPin').focus(); return; }

    if (isNew && users.some(x => x.name === u.name)) { say('الاسم ده موجود بالفعل، اختاره من القائمة لو عاوز تعدّله', false); return; }

    say('');
    $('admSave').disabled = true;
    $('admSave').classList.add('btn-loading');
    api('adminSave', [getToken(), u])
      .then(res => {
        show(res, isNew ? '' : u.name);
        say(isNew ? `تمت إضافة ${u.name}. تقدر تضيف اللي بعده` : 'تم الحفظ', true);
        if (isNew) $('admName').focus();
        $('refresh').click();
      })
      .catch(err => say(err && err.message ? err.message : 'تعذر الحفظ', false))
      .finally(() => {
        $('admSave').disabled = false;
        $('admSave').classList.remove('btn-loading');
      });
  };
})();
