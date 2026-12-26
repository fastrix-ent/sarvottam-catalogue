// Smart search for Sarvottam Traders
const box = el('input', { type: 'search', placeholder: '🔍 Search all parts', hidden: true });
$('view').before(box);
let all = null, ticket = 0, wait;

const clean = s => (s || '').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();

// How many letters are wrong, missing, extra or swapped
function distance(a, b) {
  const d = [...Array(a.length + 1)].map((_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  return d[a.length][b.length];
}

function score(part, terms) {
  let total = 0;
  for (const t of terms) {
    const slips = /\d/.test(t) || t.length < 4 ? 0 : t.length < 7 ? 1 : 2;
    if (part.name.includes(t)) total += 4;
    else if (part.text.includes(t)) total += 3;
    else if (slips && part.words.some(w => distance(t, w) <= slips || distance(t, w.slice(0, t.length)) <= slips)) total += 1;
    else return 0;
  }
  return total;
}

async function loadAll() {
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const page = check(await db.from('parts').select('*,groups(name),part_photos(*)').order('name').order('id').range(from, from + 999));
    rows.push(...page);
    if (page.length < 1000) break;
  }
  return rows.map(p => {
    const text = clean(p.name + ' ' + p.description);
    return { p, name: clean(p.name), text, words: text.split(' ') };
  });
}

async function search() {
  const mine = ++ticket, terms = clean(box.value).split(' ').filter(Boolean);
  await run(async () => {
    all = all || await loadAll();
    if (mine !== ticket || box.hidden) return;
    const found = all.map(x => ({ p: x.p, s: score(x, terms) })).filter(x => x.s).sort((a, b) => b.s - a.s);
    $('view').replaceChildren(el('p', {}, found.length ? found.length + ' found' : 'Nothing found'),
      ...found.slice(0, 50).map(({ p }) => el('div', { className: 'card', onclick: () => location.hash = 'p/' + p.id },
        photo(cover(p)?.thumb_path, 'thumb'),
        el('div', { className: 'grow' }, el('b', { textContent: p.name }),
          el('div', { textContent: p.description }), el('small', { textContent: p.groups?.name || '' }), ...prices(p)))));
  });
}

box.oninput = () => {
  clearTimeout(wait);
  wait = setTimeout(() => box.value.trim() ? search() : route(), 300);
};

const openScreen = route;
route = async () => {
  box.hidden = !session || /^#[pen]\//.test(location.hash);
  if (!session) { all = null; box.value = ''; }
  await openScreen();
  if (!box.hidden && box.value.trim()) await search();
};
$('out').addEventListener('click', () => box.hidden = true);

const watch = db.channel('search');
for (const table of ['groups', 'parts', 'part_photos'])
  watch.on('postgres_changes', { event: '*', schema: 'public', table }, () => all = null);
watch.subscribe();
if (session) route();
