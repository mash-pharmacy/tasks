const API_URL = 'https://script.google.com/macros/s/AKfycbzJR339styPPX38VTRcA8yUzbgEyaIzjddG6QhcEymvxzQX76dWxlTmyfm749qq-GNU1w/exec';
const REMEMBER_KEY = 'tasks_remember';
const API_TIMEOUT_MS = 25000;

const sessionStore = {
  get() {
    try { return localStorage.getItem(REMEMBER_KEY); } catch { return null; }
  },
  set(v) {
    try {
      if (v) localStorage.setItem(REMEMBER_KEY, v);
      else localStorage.removeItem(REMEMBER_KEY);
    } catch {}
  }
};

async function api(fn, args = [], opts = {}) {
  const ctrl = new AbortController();
  const timeoutMs = opts.timeoutMs || API_TIMEOUT_MS;
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);

  let res;
  try {
    res = await fetch(API_URL, {
      method: 'POST',
      body: JSON.stringify({ fn, args }),
      signal: ctrl.signal
    });
  } catch (e) {
    if (e && e.name === 'AbortError') {
      throw new Error('الاتصال بالسيرفر أخذ وقت طويل، جرب تاني');
    }
    throw new Error('مفيش اتصال بالسيرفر، راجع النت وجرب تاني');
  } finally {
    clearTimeout(timer);
  }

  let data;
  try {
    data = await res.json();
  } catch {
    throw new Error('رد غير متوقع من السيرفر، جرب تاني');
  }

  if (!data || !data.ok) {
    const msg = data && typeof data.error === 'string' && data.error.trim()
      ? data.error
      : 'حصل خطأ في السيرفر، جرب تاني';
    if (msg.includes('انتهت الجلسة') && fn !== 'resume' && typeof window.onSessionExpired === 'function') {
      window.onSessionExpired(msg);
    }
    throw new Error(msg);
  }

  return data.result;
}

// توافق عكسي مع google.script.run لو أي جزء خارجي بيستخدمه
function createRunner(ok, no) {
  return new Proxy({}, {
    get(_, prop) {
      if (prop === 'withSuccessHandler') return f => createRunner(f, no);
      if (prop === 'withFailureHandler') return f => createRunner(ok, f);
      return (...args) => api(prop, args).then(ok, no);
    }
  });
}

window.google = { script: { run: createRunner(() => {}, console.error) } };
window.tasksBridge = { api, sessionStore };

if ('serviceWorker' in navigator) {
  addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  });
}
