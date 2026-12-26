// Export and backup for Sarvottam Traders
async function table(name) {
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const page = check(await db.from(name).select('*').order('id').range(from, from + 999));
    rows.push(...page);
    if (page.length < 1000) return rows;
  }
}

function download(name, blob) {
  const a = el('a', { href: URL.createObjectURL(blob), download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
const today = () => new Date().toLocaleDateString('en-CA');

async function excelList() {
  const groups = await table('groups'), parts = await table('parts');
  const names = Object.fromEntries(groups.map(g => [g.id, g.name]));
  const cell = v => {
    let s = String(v ?? '');
    if (typeof v === 'string' && /^[=+\-@]/.test(s)) s = "'" + s;
    return '"' + s.replace(/"/g, '""') + '"';
  };
  const rows = [['Group', 'Name', 'Description', 'Purchase', 'Wholesale', 'Selling'],
    ...parts.map(p => [names[p.group_id], p.name, p.description, p.purchase_price, p.wholesale_price, p.selling_price])];
  download('parts-' + today() + '.csv', new Blob(['\ufeff' + rows.map(r => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv' }));
}

async function fullData() {
  const data = { groups: await table('groups'), parts: await table('parts'), part_photos: await table('part_photos') };
  download('full-data-' + today() + '.json', new Blob([JSON.stringify(data)], { type: 'application/json' }));
}

async function photoZip() {
  const photos = await table('part_photos');
  if (!photos.length) return say('No photos yet.');
  const sets = Math.ceil(photos.length / 500);
  const n = Number(prompt('Photos are saved in ' + sets + ' set(s) of up to 500. Which set number?', '1'));
  if (!Number.isInteger(n) || n < 1 || n > sets) return;
  if (!window.JSZip) await new Promise((ok, fail) => document.body.append(el('script', {
    src: 'https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js', onload: ok,
    onerror: () => fail(new Error('Could not load. Check your internet.')) })));
  const zip = new JSZip(), cache = await caches.open('photos');
  const list = photos.slice((n - 1) * 500, n * 500);
  for (const [i, x] of list.entries()) {
    say('Collecting photo ' + (i + 1) + ' of ' + list.length + '…');
    const saved = await cache.match('/photo/' + x.path);
    zip.file(x.path, saved ? await saved.blob() : check(await store().download(x.path)));
  }
  download('photos-set' + n + '-' + today() + '.zip', await zip.generateAsync({ type: 'blob' }));
  say('');
}

const beforeBackup = route;
route = async () => {
  await beforeBackup();
  if (!session || location.hash.length > 1 || box.value.trim() || $('backup')) return;
  const action = (text, fn) => {
    const b = btn(text, async () => { b.disabled = true; await run(fn); b.disabled = false; }, 'main');
    return b;
  };
  $('view').append(el('div', { id: 'backup' }, el('h3', {}, 'Backup'),
    action('Excel parts list', excelList), action('Full data file', fullData), action('Photos (ZIP)', photoZip)));
};
if (session) route();
