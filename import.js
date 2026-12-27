// Import from Store Do Simple (run on a computer)
const lib = src => new Promise((ok, fail) => document.body.append(el('script', { src, onload: ok, onerror: () => fail(new Error('Could not load. Check internet.')) })));
const SQL_CDN = 'https://cdn.jsdelivr.net/npm/sql.js@1.10.3/dist/';
const note = t => { const n = $('report'); if (n) n.textContent = t; };
let busy = false;

async function readBackup(bp, zf) {
  if (!window.initSqlJs) await lib(SQL_CDN + 'sql-wasm.js');
  if (!window.JSZip) await lib('https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js');
  const SQL = await initSqlJs({ locateFile: f => SQL_CDN + f });
  const sql = new SQL.Database(new Uint8Array(await bp.arrayBuffer()));
  const query = q => { const s = sql.prepare(q), out = []; while (s.step()) out.push(s.getAsObject()); s.free(); return out; };
  const files = {};
  (await JSZip.loadAsync(zf)).forEach((path, f) => { if (!f.dir) files[path.split('/').pop()] = f; });
  const groups = query('select _id, name from tovar_groups');
  const extras = query('select tovar_id, file_path from tovar_images order by _id');
  const problems = [], used = new Set();
  const parts = query('select * from tovars order by _id').map(t => {
    const photos = [];
    const names = [t.image_file, ...extras.filter(x => x.tovar_id === t._id).map(x => x.file_path)].filter(Boolean);
    for (const n of new Set(names.map(x => x.split('/').pop()))) {
      const full = files[n + '.png'] || files[n + 'thumb.png'], thumb = files[n + 'thumb.png'] || full;
      if (full) { photos.push({ n, full, thumb }); used.add(full).add(thumb); }
      else problems.push('Photo not in ZIP: ' + t.name + ' (' + n + ')');
    }
    const unit = t.measure && t.measure !== '0000' ? 'Unit: ' + t.measure : '';
    return {
      photos, group: groups.find(g => g._id === t.group_id)?.name || 'No group',
      row: { old_id: t._id, name: t.name || '(no name)', description: [t.description, unit].filter(Boolean).join('\n'),
        purchase_price: t.price_in === '' ? null : t.price_in, selling_price: t.price_out === '' ? null : t.price_out }
    };
  });
  const bytes = [...used].reduce((s, f) => s + f._data.uncompressedSize, 0);
  return { groups, parts, problems, bytes };
}

async function importParts(data, list) {
  const key = s => s.trim().toLowerCase();
  const ids = Object.fromEntries((await table('groups')).map(g => [key(g.name), g.id]));
  for (const name of new Set([...data.groups.map(g => g.name), ...list.map(p => p.group)]))
    if (!ids[key(name)]) ids[key(name)] = check(await db.from('groups').insert({ name }).select().single()).id;
  const saved = await table('part_photos');
  const have = new Set(saved.map(x => x.path)), covered = new Set(saved.filter(x => x.is_cover).map(x => x.part_id));
  const failed = [];
  for (const [i, p] of list.entries()) {
    note('Importing ' + (i + 1) + ' of ' + list.length + '. Keep this page open.');
    try {
      const id = check(await db.from('parts').upsert({ ...p.row, group_id: ids[key(p.group)] }, { onConflict: 'old_id' }).select('id').single()).id;
      for (const x of p.photos) {
        const base = 'imp/' + p.row.old_id + '/' + x.n, path = base + '.png', thumb_path = base + 'thumb.png';
        if (have.has(path)) continue;
        for (const [to, file] of [[path, x.full], [thumb_path, x.thumb]])
          check(await store().upload(to, await file.async('uint8array'), { contentType: 'image/png', upsert: true }));
        check(await db.from('part_photos').insert({ part_id: id, path, thumb_path, is_cover: !covered.has(id) }));
        covered.add(id);
      }
    } catch (e) { failed.push('FAILED: ' + p.row.name + ' - ' + e.message); }
  }
  note('Checking every product…');
  const after = {};
  for (let from = 0; ; from += 1000) {
    const page = check(await db.from('parts').select('*,groups(name),part_photos(path)').not('old_id', 'is', null).order('old_id').range(from, from + 999));
    page.forEach(r => after[r.old_id] = r);
    if (page.length < 1000) break;
  }
  const wrong = list.filter(p => {
    const r = after[p.row.old_id];
    return !r || r.name !== p.row.name || r.description !== p.row.description || key(r.groups.name) !== key(p.group) ||
      ['purchase_price', 'selling_price'].some(k => String(r[k] === null ? null : Number(r[k])) !== String(p.row[k] === null ? null : Number(p.row[k]))) ||
      p.photos.some(x => !r.part_photos.some(y => y.path === 'imp/' + p.row.old_id + '/' + x.n + '.png'));
  }).map(p => 'MISMATCH: ' + p.row.name);
  const all = [...failed, ...wrong, ...data.problems];
  note('Finished. ' + (list.length - wrong.length) + ' of ' + list.length + ' products verified correct. Failed or different: ' + wrong.length + '. Photos missing from ZIP: ' + data.problems.length + '.');
  if (all.length) download('import-problems.txt', new Blob([all.join('\n')], { type: 'text/plain' }));
}

function importScreen() {
  let data;
  const bp = el('input', { type: 'file' }), zf = el('input', { type: 'file', accept: '.zip' });
  const report = el('p', { id: 'report', className: 'grow' }), actions = el('div');
  const job = fn => async () => {
    if (busy) return;
    busy = true;
    await run(fn);
    busy = false;
  };
  const checkFiles = job(async () => {
    if (!bp.files[0] || !zf.files[0]) return say('Choose both files.');
    note('Reading files…');
    actions.replaceChildren();
    data = await readBackup(bp.files[0], zf.files[0]);
    const mb = Math.round(data.bytes / 1e6);
    note('Groups: ' + data.groups.length + '\nProducts: ' + data.parts.length + '\nPhotos found: ' + data.parts.reduce((s, p) => s + p.photos.length, 0) +
      '\nPhotos missing: ' + data.problems.length + '\nPhoto space: ' + mb + ' MB of 1000 MB');
    if (mb > 900) return say('Photos are too big for free storage. Do not import yet.');
    const most = [...data.parts].sort((a, b) => b.photos.length - a.photos.length).slice(0, 5);
    actions.append(btn('Test with 5 products', job(() => importParts(data, most)), 'main'),
      btn('Import all', job(async () => { if (confirm('Import all ' + data.parts.length + ' products?')) await importParts(data, data.parts); }), 'main'));
  });
  screen('Import', '', el('div', { id: 'imp' },
    el('label', {}, 'Database file (.bp)', bp), el('label', {}, 'Images file (.zip)', zf),
    btn('Check files', checkFiles, 'main'), report, actions));
}

const beforeImport = route;
route = async () => {
  if (location.hash === '#import' && session) { box.hidden = true; if (!$('imp')) importScreen(); return; }
  await beforeImport();
  if ($('backup') && !$('go-import')) {
    const b = btn('Import from Store Do Simple', () => location.hash = 'import', 'main');
    b.id = 'go-import';
    $('backup').append(b);
  }
};
window.onbeforeunload = () => busy || undefined;
if (session) route();
