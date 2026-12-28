const API_URL = 'https://script.google.com/macros/s/AKfycbzJR339styPPX38VTRcA8yUzbgEyaIzjddG6QhcEymvxzQX76dWxlTmyfm749qq-GNU1w/exec';
const KEY = 'tasks_remember';
const store = {
  get() { try { return localStorage.getItem(KEY); } catch (e) { return null; } },
  set(v) { try { v ? localStorage.setItem(KEY, v) : localStorage.removeItem(KEY); } catch (e) {} }
};

async function api(fn, args) {
  let r;
  try {
    r = await (await fetch(API_URL, { method: 'POST', body: JSON.stringify({ fn, args }) })).json();
  } catch (e) { throw new Error('مفيش اتصال بالسيرفر، راجع النت وجرب تاني'); }
  if (!r.ok) {
    if (r.error.includes('انتهت الجلسة') && fn !== 'resume' && store.get()) location.reload();
    throw new Error(r.error);
  }
  return r.result;
}

// بديل google.script.run عشان شاشاتك تشتغل من غير تعديل
function runner(ok, no) {
  return new Proxy({}, { get(_, p) {
    if (p === 'withSuccessHandler') return f => runner(f, no);
    if (p === 'withFailureHandler') return f => runner(ok, f);
    return (...args) => api(p, args).then(ok, no);
  } });
}
window.google = { script: { run: runner(() => {}, console.error) } };

addEventListener('load', () => {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
  const login = document.getElementById('login'), enter = document.getElementById('enter');
  login.insertAdjacentHTML('afterbegin', '<div class="logo"><img src="icon-192.png" alt=""><b>صيدلية الطرشوبي</b></div>');
  enter.insertAdjacentHTML('beforebegin', '<label class="check"><input type="checkbox" id="keep">احتفظ بتسجيل الدخول على هذا الجهاز</label>');

  const doLogin = enter.onclick;
  enter.onclick = () => {
    const keep = document.getElementById('keep').checked;
    doLogin();
    if (!keep) return;
    const wait = setInterval(() => {
      if (!token) return;
      clearInterval(wait);
      api('remember', [token]).then(k => store.set(k));
    }, 500);
    setTimeout(() => clearInterval(wait), 30000);
  };

  const out = document.getElementById('out'), doOut = out.onclick;
  out.onclick = () => {
    const k = store.get();
    store.set(null);
    if (k) api('forget', [k]).catch(() => {});
    doOut();
  };

  const aside = document.querySelector('aside');
  aside.insertAdjacentHTML('afterbegin', '<button id="menu">☰ القائمة</button>');
  document.getElementById('menu').onclick = () => aside.classList.toggle('open');
  aside.querySelector('nav').addEventListener('click', () => aside.classList.remove('open'));

  if (store.get()) {
    login.hidden = true;
    api('resume', [store.get()]).then(r => { token = r.token; show(r.data); })
      .catch(e => {
        login.hidden = false;
        if (e.message.includes('انتهت الجلسة')) store.set(null);
        document.getElementById('msg').textContent = e.message;
      });
  }
});
