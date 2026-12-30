// Past purchase prices: supplier, month, price
const monthName = m => new Date(m + 'T00:00').toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });

async function addHistory() {
  const id = location.hash.slice(3);
  const rows = check(await db.from('price_history').select('*').eq('part_id', id).order('month', { ascending: false }).order('created_at', { ascending: false }));
  if (location.hash !== '#p/' + id || $('history')) return;
  $('view').append(el('div', { id: 'history' },
    el('h3', {}, 'Past purchase prices'),
    ...rows.map(r => el('div', { className: 'card' },
      el('div', { className: 'grow' }, el('b', { textContent: r.supplier }), el('div', {}, monthName(r.month)), el('div', { className: 'price buy' }, money(r.price))),
      btn('Delete', () => run(async () => {
        if (!confirm('Delete this old price?')) return;
        check(await db.from('price_history').delete().eq('id', r.id));
        $('history').remove();
        await addHistory();
      }), 'del'))),
    rows.length ? '' : el('p', {}, 'No old prices yet.'),
    btn('+ Add past price', () => location.hash = 'h/' + id, 'main')));
}

async function historyForm(id) {
  const known = check(await db.from('price_history').select('supplier').order('created_at', { ascending: false }).limit(1000));
  if (location.hash !== '#h/' + id || $('histform')) return;
  const supplier = el('input', { required: true, placeholder: 'Supplier name' });
  supplier.setAttribute('list', 'suppliers');
  const month = el('input', { type: 'month', required: true });
  const price = el('input', { type: 'number', step: '0.01', min: '0', required: true, inputMode: 'decimal' });
  const current = el('input', { type: 'checkbox' });
  current.style.cssText = 'width:auto;min-height:0;margin-right:8px';
  const save = el('button', { className: 'main', textContent: 'Save' });
  const form = el('form', { id: 'histform' },
    el('label', {}, 'Supplier', supplier),
    el('datalist', { id: 'suppliers' }, ...[...new Set(known.map(k => k.supplier))].map(s => el('option', { value: s }))),
    el('label', {}, 'Month and year', month),
    el('label', {}, 'Purchase price', price),
    el('p', {}, el('label', {}, current, 'Also make this the current purchase price')),
    save);
  form.onsubmit = e => {
    e.preventDefault();
    if (!supplier.value.trim()) return;
    save.disabled = true;
    run(async () => {
      check(await db.from('price_history').insert({ part_id: id, supplier: supplier.value.trim(), month: month.value + '-01', price: Number(price.value) }));
      if (current.checked) check(await db.from('parts').update({ purchase_price: Number(price.value) }).eq('id', id));
      location.hash = 'p/' + id;
    }).finally(() => save.disabled = false);
  };
  screen('Add past price', 'p/' + id, form);
}

// Include old prices in the full data backup
fullData = async () => {
  const data = {};
  for (const t of ['groups', 'parts', 'part_photos', 'price_history']) data[t] = await table(t);
  download('full-data-' + today() + '.json', new Blob([JSON.stringify(data)], { type: 'application/json' }));
};

const beforeHistory = route;
route = async () => {
  if (session && location.hash.startsWith('#h/')) {
    box.hidden = true;
    if (!$('histform')) await run(() => historyForm(location.hash.slice(3)));
    return;
  }
  await beforeHistory();
  if (session && location.hash.startsWith('#p/')) await run(addHistory);
};
db.channel('history').on('postgres_changes', { event: '*', schema: 'public', table: 'price_history' }, changed).subscribe();
if (session) route();
