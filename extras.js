// Share the photo to WhatsApp, and Move to another group
async function photoFile(path) {
  const saved = await (await caches.open('photos')).match('/photo/' + path);
  const blob = saved ? await saved.blob() : check(await store().download(path));
  return new File([await shrink(blob, 1280)], 'part.jpg', { type: 'image/jpeg' });
}

async function addExtras() {
  const id = location.hash.slice(3);
  const p = await getPart(id);
  const row = document.querySelector('#view .row');
  if (!row || location.hash !== '#p/' + id || $('move')) return;

  // Share: the cover photo only, no name and no prices
  let file = null;
  const share = btn('Share', () => run(async () => {
    if (!file) return say('This part has no photo to share.');
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file] }).catch(e => { if (e.name !== 'AbortError') throw e; });
    } else {
      download('part.jpg', file);
      say('Photo downloaded. Attach it in WhatsApp.');
    }
  }));

  const move = btn('Move', () => run(async () => {
    if ($('mover')) return $('mover').remove();
    const groups = check(await db.from('groups').select('*').order('name'));
    const pick = el('select', {}, el('option', { value: '' }, 'Move to which group?'),
      ...groups.filter(g => g.id !== p.group_id).map(g => el('option', { value: g.id }, g.name)));
    pick.onchange = () => run(async () => {
      const name = pick.selectedOptions[0].textContent;
      if (!pick.value || !confirm('Move this part to "' + name + '"?')) return;
      check(await db.from('parts').update({ group_id: pick.value }).eq('id', p.id));
      location.hash = 'g/' + pick.value;
    });
    row.after(el('div', { id: 'mover' }, pick));
  }));
  move.id = 'move';
  row.append(share, move);

  // Get the photo ready before you tap Share
  const main = cover(p);
  if (main) {
    share.disabled = true;
    share.textContent = 'Preparing…';
    await photoFile(main.path).then(f => file = f).catch(() => say('Could not prepare the photo.'));
    share.disabled = false;
    share.textContent = 'Share';
  }
}

document.head.append(el('style', { textContent: 'select{width:100%;font:inherit;min-height:46px;border-radius:12px;border:1px solid #8fc4a0;background:#f3faf4;color:#10281b;padding:8px;margin-bottom:10px}' }));

const beforeExtras = route;
route = async () => {
  await beforeExtras();
  if (session && location.hash.startsWith('#p/')) await run(addExtras);
};
if (session) route();
