// تبويب عجز وزيادة الكاشير
(() => {
  const { api, getToken, getMe } = window.tasksBridge;
  const nav = document.getElementById('tSet');
  const open = Object.assign(document.createElement('button'), { type: 'button', className: 'nav-btn', textContent: '💰 تقفيلة الكاشير' });
  nav.before(open);

  const box = document.createElement('dialog');
  box.dir = 'rtl';
  box.style.cssText = 'width:min(560px,94vw);max-height:92vh;border:0;border-radius:18px;padding:16px;background:var(--surface);color:var(--ink)';
  const f = 'display:block;width:100%;box-sizing:border-box;margin:4px 0 10px;padding:10px;font:inherit;border:1px solid var(--line);border-radius:10px;background:var(--surface);color:var(--ink)';
  box.innerHTML = `
    <button type="button" class="btn-outline" data-x="close" style="float:left">إغلاق</button>
    <h2 style="margin-top:0">عجز وزيادة الكاشير</h2>
    <label>تاريخ التقفيلة<input type="date" data-x="date" style="${f}"></label>
    <label>الكاشير<select data-x="cashier" style="${f}"></select></label>
    <label>المراجع<select data-x="reviewer" style="${f}"></select></label>
    <label>النوع<select data-x="type" style="${f}"><option>عجز</option><option>زيادة</option><option>مظبوط</option></select></label>
    <label>المبلغ<input type="number" min="0" step="0.01" inputmode="decimal" data-x="amount" style="${f}"></label>
    <label>ملاحظات<textarea rows="2" data-x="note" style="${f}"></textarea></label>
    <label>صورة التقفيلة<input type="file" accept="image/*" data-x="image" style="${f}"></label>
    <button type="button" class="btn-primary" data-x="save" style="width:100%">حفظ</button>
    <p data-x="msg" role="status"></p>
    <div data-x="list"></div>`;
  document.body.append(box);
  const $ = x => box.querySelector(`[data-x="${x}"]`);
  const say = t => { $('msg').textContent = t; };
  const node = (tag, text) => Object.assign(document.createElement(tag), { textContent: text });

  function draw(list) {
    const sum = t => list.filter(r => r.type === t).reduce((a, r) => a + r.amount, 0).toFixed(2);
    $('list').replaceChildren(node('h3', `آخر التقفيلات — عجز: ${sum('عجز')} | زيادة: ${sum('زيادة')}`),
      ...list.map(r => {
        const card = node('div', '');
        card.style.cssText = 'border:1px solid var(--line);border-radius:12px;padding:10px;margin-bottom:8px';
        const head = node('strong', `${r.date} | ${r.type}${r.amount ? ' ' + r.amount : ''}`);
        head.style.color = r.type === 'عجز' ? '#dc2626' : r.type === 'زيادة' ? '#d97706' : '#16a34a';
        card.append(head, node('div', `الكاشير: ${r.cashier} | المراجع: ${r.reviewer}`), node('div', r.note));
        const btn = (text, fn) => {
          const b = node('button', text);
          b.type = 'button'; b.className = 'btn-outline btn-sm';
          b.onclick = () => run(b, fn);
          card.append(b);
        };
        if (r.hasImage) btn('عرض الصورة', async () => {
          const img = node('img', '');
          img.style.cssText = 'max-width:100%;display:block;margin-top:8px';
          img.src = await api('cashImage', [getToken(), r.id], { timeoutMs: 60000 });
          card.append(img);
        });
        if (getMe().role === 'مدير') btn('حذف', async () => {
          if (confirm('حذف التقفيلة دي؟')) draw(await api('cashDelete', [getToken(), r.id]));
        });
        return card;
      }));
  }

  async function run(button, fn) {
    button.disabled = true;
    say('لحظة...');
    try { await fn(); say(''); }
    catch (e) { say(e.message); }
    button.disabled = false;
  }

  // تصغير الصورة قبل الرفع
  async function shrink(file) {
    const img = await createImageBitmap(file);
    const k = Math.min(1, 1600 / Math.max(img.width, img.height));
    const c = Object.assign(document.createElement('canvas'), { width: img.width * k, height: img.height * k });
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.8);
  }

  open.onclick = () => run(open, async () => {
    box.showModal();
    const names = await api('getNames');
    for (const x of ['cashier', 'reviewer']) $(x).replaceChildren(new Option('اختار', ''), ...names.map(n => new Option(n)));
    $('reviewer').value = getMe().name;
    $('date').value = new Date().toLocaleDateString('en-CA');
    draw(await api('cashList', [getToken()]));
  });
  $('close').onclick = () => box.close();
  $('save').onclick = () => run($('save'), async () => {
    const file = $('image').files[0];
    if (!file) throw new Error('ارفق صورة التقفيلة');
    const data = Object.fromEntries(['date', 'cashier', 'reviewer', 'type', 'amount', 'note'].map(x => [x, $(x).value]));
    data.image = await shrink(file);
    draw(await api('cashAdd', [getToken(), data], { timeoutMs: 90000 }));
    $('amount').value = $('note').value = $('image').value = '';
  });
})();
