// إعدادات المظهر — بتتحفظ على الجهاز. الملف بيتحمل في الـ head علشان الصفحة ما تلمعش فاتح قبل الليلي
(() => {
  'use strict';
  const dark = matchMedia('(prefers-color-scheme: dark)');
  const read = (k, d) => { try { return localStorage.getItem(k) || d; } catch { return d; } };
  const save = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
  let theme = read('tasks_theme', 'light');
  let font = read('tasks_font', '1');

  function apply() {
    const isDark = theme === 'dark' || (theme === 'auto' && dark.matches);
    document.documentElement.dataset.theme = isDark ? 'dark' : 'light';
    if (document.body) document.body.style.zoom = font;
  }

  apply();
  dark.addEventListener('change', apply);

  addEventListener('DOMContentLoaded', () => {
    const t = document.getElementById('setTheme');
    const f = document.getElementById('setFont');
    t.value = theme;
    f.value = font;
    t.onchange = () => { theme = t.value; save('tasks_theme', theme); apply(); };
    f.onchange = () => { font = f.value; save('tasks_font', font); apply(); };
    apply();
  });
})();
