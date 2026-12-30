// Share to WhatsApp and Move to another group
async function photoFile(path) {
  const saved = await (await caches.open('photos')).match('/photo/' + path);
  const blob = saved ? await saved.blob() : check(await store().download(path));
  const img = await createImageBitmap(blob);
  const name = document.querySelector('#view h2').textContent;
  const W = 1080, scale = Math.min(W / img.width, 1350 / img.height);
  const w = img.width * scale, h = img.height * scale;
  const c = el('canvas'), ctx = c.getContext('2d'), font = 'bold 44px system-ui, sans-serif';
  ctx.font = font;
  const lines = [''];
  for (const word of name.split(/\s+/)) {
    const test = (lines.at(-1) + ' ' + word).trim();
    if (ctx.measureText(test).width <= W - 60) lines[lines.length - 1] = test;
    else lines.push(word);
  }
  c.width = W;
  c.height = h + lines.length * 56 + 40;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(img, (W - w) / 2, 0, w, h);
  ctx.font = font;
  ctx.fillStyle = '#10281b';
  ctx.textAlign = 'center';
  lines.forEach((line, i) => ctx.fillText(line, W / 2, h + 60 + i * 56, W - 40));
  const jpg = await new Promise(done => c.toBlob(done, 'image/jpeg', 0.85));
  return new File([jpg], 'part.jpg', { type: 'image/jpeg' });
}

async function addExtras() {
  const id = location.hash.slice(3);
  const p = await getPart(id);
  const row = document.querySelector('#view .row');
  if (!row || location.hash !== '#p/' + id || $('move')) return;

  // Share: photo and name only, never prices
  let file = null;
  const share = btn('Share', () => run(async () => {
    const data = { text: p.name };
    if (file) data.files = [file];
    if (navigator.share && (!file || navigator.canShare?.({ files: [file] }))) {
      await navigator.share(data).catch(e => { if (e.name !== 'AbortError') throw e; });
    } else {
      if (file) download('part.jpg', file);
      await navigator.clipboard.writeText(p.name);
      say('Photo downloaded and name copied. Attach and paste them in WhatsApp.');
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
