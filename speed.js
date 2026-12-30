// Faster opening and saving
const memo = {};   // where you were in each group
let shownGroup = null;

async function freshParts(gid) {
  const load = async () => {
    const rows = [];
    for (let from = 0; ; from += 1000) {
      const page = check(await db.from('parts').select('*,part_photos(*)').eq('group_id', gid).order('name').order('id').range(from, from + 999));
      rows.push(...page);
      if (page.length < 1000) return rows;
    }
  };
  const [group, parts] = await Promise.all([db.from('groups').select('name').eq('id', gid).single().then(check), load()]);
  return { name: group.name, parts };
}

function showParts(gid, data) {
  const spot = memo[gid] || { count: 30, y: 0 };
  const y = shownGroup === gid ? scrollY : spot.y;
  let count = 0;
  const list = el('div'), end = el('div', {}, data.parts.length ? '' : 'No parts yet.');
  const card = p => el('div', { className: 'card', onclick: () => { memo[gid] = { count, y: scrollY }; location.hash = 'p/' + p.id; } },
    photo(cover(p)?.thumb_path, 'thumb'),
    el('div', { className: 'grow' }, el('b', { textContent: p.name }), el('div', { textContent: p.description }), ...prices(p)));
  const more = n => {
    list.append(...data.parts.slice(count, count + n).map(card));
    count = Math.min(count + n, data.parts.length);
  };
  screen(data.name, '', btn('+ Add part', () => location.hash = 'n/' + gid, 'main'), list, end);
  more(Math.max(30, spot.count));
  scrollTo(0, y);
  shownGroup = gid;
  const watcher = new IntersectionObserver(seen => {
    if (!list.isConnected) return watcher.disconnect();
    if (seen[0].isIntersecting && count < data.parts.length) {
      more(30);
      watcher.unobserve(end);
      watcher.observe(end);
    }
  }, { rootMargin: '600px' });
  end.style.minHeight = '1px';
  watcher.observe(end);
}

// Show the copy saved on this device at once, then check for changes
partsScreen = async (gid, mine) => {
  const cache = await caches.open('lists'), key = '/list/' + gid;
  const saved = await cache.match(key);
  const old = saved ? await saved.text() : '';
  if (mine !== turn) return;
  if (old) showParts(gid, JSON.parse(old));
  else $('view').replaceChildren('Loading…');
  const data = await freshParts(gid), text = JSON.stringify(data);
  await cache.put(key, new Response(text));
  if (mine === turn && text !== old) showParts(gid, data);
};

addEventListener('hashchange', () => {
  shownGroup = null;
  if (location.hash.length <= 1) for (const k in memo) delete memo[k];
});
$('out').addEventListener('click', () => caches.delete('lists'));

// Prepare photos as soon as you choose them
const made = new WeakMap(), slowShrink = shrink;
shrink = (file, size) => {
  if (!made.has(file)) made.set(file, {});
  return made.get(file)[size] ||= slowShrink(file, size);
};
document.addEventListener('change', e => {
  if (e.target.type !== 'file' || e.target.accept !== 'image/*') return;
  for (const f of e.target.files) { shrink(f, 1000).catch(() => {}); shrink(f, 320).catch(() => {}); }
}, true);

if (session) route();
