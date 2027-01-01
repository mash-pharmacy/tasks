// إضافات: زرار التثبيت، أسماء قابلة للضغط، تذكير واتساب، نسبة الإنجاز
(() => {
  const $ = id => document.getElementById(id);
  const make = (tag, text, css) => {
    const n = document.createElement(tag);
    n.textContent = text;
    n.style.cssText = css;
    return n;
  };
  const chip = 'margin:2px;padding:4px 10px;border:1px solid #0f4c5c;border-radius:16px;background:#fff;color:#0f4c5c;font:inherit;cursor:pointer';

  // 1) زرار التثبيت
  let installEvent;
  const install = make('button', '⬇ تثبيت التطبيق', 'position:fixed;bottom:16px;left:16px;z-index:999;padding:12px 20px;border:0;border-radius:24px;background:#ff8a65;color:#0b2e38;font:inherit;font-weight:bold;cursor:pointer');
  install.type = 'button';
  install.hidden = true;
  document.body.append(install);
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvent = e; install.hidden = false; });
  install.onclick = () => { install.hidden = true; installEvent.prompt(); };
  addEventListener('appinstalled', () => { install.hidden = true; });

  // 2) + 3) ملخص النهارده
  function showTasksOf(name) {
    const sel = $('filter');
    if (![...sel.options].some(o => o.value === name)) return;
    const others = [...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'بقية الصيدلية');
    if (others && others.offsetParent) others.click();
    sel.value = name;
    sel.dispatchEvent(new Event('change'));
    $('filterBar').scrollIntoView({ behavior: 'smooth' });
  }

  function enhanceToday() {
    document.querySelectorAll('#todayBody .note:not([data-x])').forEach(note => {
      note.dataset.x = '1';
      const text = note.textContent;
      if (text === 'مفيش') return;
      const title = note.parentElement.querySelector('h3').textContent;
      const items = text.split(' ، ');
      note.replaceChildren(...items.map(item => {
        const b = make('button', item, chip);
        b.type = 'button';
        b.onclick = () => showTasksOf(item.split(':')[0].trim());
        return b;
      }));
      if (title.startsWith('رسائل من غير تأكيد')) {
        const a = make('a', '📲 ابعت تذكير على واتساب', 'display:block;margin-top:8px;font-weight:bold');
        a.href = 'https://wa.me/?text=' + encodeURIComponent('برجاء فتح نظام المهام وتأكيد العلم بالرسائل:\n' + items.join('\n'));
        a.target = '_blank';
        a.rel = 'noopener';
        note.append(a);
      }
    });
  }

  // 4) نسبة الإنجاز في التقرير الشهري
  function enhanceReport() {
    const table = document.querySelector('#repOut table.rep:not([data-x])');
    if (!table) return;
    table.dataset.x = '1';
    table.querySelector('thead tr').append(make('th', 'نسبة الإنجاز', ''));
    table.querySelectorAll('tbody tr').forEach(tr => {
      const total = Number(tr.cells[1].textContent);
      const done = Number(tr.cells[2].textContent);
      const pct = total ? Math.round(done / total * 100) : 0;
      const td = make('td', total ? pct + '%' : '-', 'min-width:90px');
      const bar = make('div', '', 'height:6px;border-radius:3px;background:#16a34a;width:' + pct + '%');
      td.append(bar);
      tr.append(td);
    });
  }

  const watch = (id, fn) => $(id) && new MutationObserver(fn).observe($(id), { childList: true, subtree: true });
  watch('todayBody', enhanceToday);
  watch('repOut', enhanceReport);
  enhanceToday();
})();
