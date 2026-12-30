// SMRT design
document.head.append(Object.assign(document.createElement('style'), { textContent: `
body{background:#dcefe0;color:#10281b}
header{background:linear-gradient(135deg,#02572f,#0a8a47);position:sticky;top:0;z-index:5;box-shadow:0 2px 8px #0003}
.logo{width:40px;height:40px;border-radius:10px;background:#fff}
#login{text-align:center}
#login .logo{width:120px;height:120px;border-radius:24px;margin:20px 0}
input,textarea,button,.pick{background:#f3faf4;border-color:#8fc4a0;border-radius:12px;color:#10281b}
button,.pick{color:#02572f;font-weight:600}
.main{background:#02572f;color:#fff}
.del{color:#b3261e}
.card{background:#f1f9f2;border:1px solid #b9dcc3;border-left:5px solid #16a34a;border-radius:14px;box-shadow:0 2px 6px #02572f1f;transition:.15s}
.card:has(>.grow:first-child),.card:has(>img+.grow){cursor:pointer}
@media(hover:hover){
  .card:has(>.grow:first-child):hover,.card:has(>img+.grow):hover{background:#c9ebd2;border-color:#16a34a;transform:translateY(-2px);box-shadow:0 6px 14px #02572f33}
  button:hover,.pick:hover{filter:brightness(.93)}
}
.card:active{background:#c9ebd2}
.thumb{width:88px;height:88px;border-radius:10px}
.price{width:fit-content;border-radius:8px;padding:2px 9px;margin-top:4px}
.buy{background:#fde3e1}.whole{background:#dfe8fd}.sell{background:#d3f0da}
.big{display:inline-block;width:calc(50% - 6px);aspect-ratio:1;min-height:0;object-fit:contain;background:#f1f9f2;border:1px solid #b9dcc3;margin:0 8px 8px 0;cursor:zoom-in;vertical-align:top}
.big:nth-of-type(2n){margin-right:0}
.full{position:fixed;inset:0;z-index:20;background:#000e;display:flex;align-items:center;justify-content:center;cursor:zoom-out}
.full img{max-width:100%;max-height:100%}
` }));

const logo = () => Object.assign(document.createElement('img'), { src: 'icon-192.png', alt: 'SMRT', className: 'logo' });
$('title').before(logo());
$('login').prepend(logo());

const closeFull = () => document.querySelector('.full')?.remove();
addEventListener('hashchange', closeFull);

document.addEventListener('click', e => {
  // Tap a photo on the details screen to see it full screen
  if (e.target.matches('img.big') && e.target.src) {
    const box = Object.assign(document.createElement('div'), { className: 'full', onclick: closeFull });
    box.append(Object.assign(document.createElement('img'), { src: e.target.src }));
    document.body.append(box);
    return;
  }
  // Square price boxes on the part screen
document.head.append(Object.assign(document.createElement('style'), { textContent: `
#view>.price{display:inline-flex;align-items:center;justify-content:center;width:calc(33.33% - 8px);max-width:130px;aspect-ratio:1;margin:0 8px 12px 0;padding:6px;text-align:center;word-spacing:100vw;overflow-wrap:anywhere;font-size:18px;border:2px solid currentColor;border-radius:14px;vertical-align:top}
` }));
  // Open a group from anywhere on its card
  const card = e.target.closest('.card');
  const name = card?.firstElementChild;
  if (name?.onclick && !name.contains(e.target) && !e.target.closest('button')) name.click();
});
