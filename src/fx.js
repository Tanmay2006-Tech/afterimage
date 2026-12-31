// Presentation-only effects: the ambient time-loop canvas and short-lived board effects.
(() => {
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
const COLORS = ['#fffdf7', '#24d8ec', '#ff3d8b', '#9a78ff'];

/* A live miniature of the idea: one figure steps round a grid, followed by three earlier selves. */
const ROUTE = [[0,3],[0,2],[1,2],[1,1],[1,0],[2,0],[3,0],[3,1],[4,1],[4,2],[5,2],[5,3],[4,3],[3,3],[3,2],[2,2],[2,3],[1,3]];
function ambient(overlay) {
  const canvas = overlay.querySelector('.ambient'), anchor = overlay.querySelector('.orbit-space');
  const ctx = canvas.getContext('2d');
  let timer = 0, running = false, step = 6;

  function figure(n, x, y, size) {
    ctx.strokeStyle = ctx.fillStyle = COLORS[n];
    ctx.lineWidth = Math.max(2, size * .09);
    ctx.beginPath();
    if (n === 2) ctx.rect(x - size * .8, y - size * .8, size * 1.6, size * 1.6);
    else if (n === 3) { ctx.arc(x, y, size, Math.PI, 0); ctx.lineTo(x + size, y + size * .8); ctx.lineTo(x - size, y + size * .8); ctx.closePath(); }
    else ctx.arc(x, y, size, 0, 7);
    if (n) ctx.stroke();
    else { ctx.fill(); ctx.fillStyle = '#0e0c13'; ctx.beginPath(); ctx.arc(x, y, size * .32, 0, 7); ctx.fill(); }
  }
  function draw() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2), width = window.innerWidth, height = window.innerHeight;
    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) { canvas.width = width * dpr; canvas.height = height * dpr; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    // The supplied logo already depicts the loop and echoes. Keep the title and
    // victory marks clean instead of drawing a second puzzle over the artwork.
    if (anchor.querySelector('.brand-logo')) return;
    const box = anchor.getBoundingClientRect();
    const tile = Math.min(box.width / 6, box.height / 4);
    const left = box.left + (box.width - tile * 6) / 2, top = box.top + (box.height - tile * 4) / 2;
    ctx.strokeStyle = '#2e293b'; ctx.lineWidth = 1;
    for (let x = 0; x < 6; x++) for (let y = 0; y < 4; y++) ctx.strokeRect(left + x * tile + .5, top + y * tile + .5, tile, tile);
    for (let n = 3; n >= 0; n--) {
      const [x, y] = ROUTE[(step - n * 2 + ROUTE.length) % ROUTE.length];
      figure(n, left + (x + .5) * tile, top + (y + .5) * tile, tile * .28);
    }
  }
  function start() { if (running) return; running = true; draw(); if (!reduced.matches) timer = setInterval(() => { step = (step + 1) % ROUTE.length; draw(); }, 600); }
  function stop() { running = false; clearInterval(timer); }
  const redraw = () => { if (running) draw(); };
  window.addEventListener('resize', redraw);
  overlay.addEventListener('scroll', redraw, { passive: true });
  document.fonts?.ready.then(redraw);
  return { start, stop };
}

/* Board effects. Positions are in grid coordinates; each element removes itself. */
function spawn(layer, className, color, style, keyframes, duration) {
  if (reduced.matches || !layer.animate) return;
  const el = document.createElement('span');
  el.className = className;
  el.style.setProperty('--c', color);
  Object.assign(el.style, style);
  layer.append(el);
  el.animate(keyframes, { duration, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'forwards' }).onfinish = () => el.remove();
}
const cellStyle = p => ({ left: `${p.x * 100 / 7}%`, top: `${p.y * 100 / 7}%` });
const board = {
  // Stepped exposure: two fading outlines left on the tile just vacated.
  ghost(layer, p, color, shape = 0) {
    [0, 1].forEach(i => spawn(layer, `ghost g${shape}`, color, cellStyle(p), [{ opacity: .85 - i * .4, transform: `scale(${1 - i * .2})` }, { opacity: 0, transform: `scale(${1 - i * .2})` }], 320 + i * 180));
  },
  ripple(layer, p, color, scale = 2.2) {
    spawn(layer, 'ripple', color, cellStyle(p), [{ opacity: 1, transform: 'scale(.4)' }, { opacity: 0, transform: `scale(${scale})` }], 560);
  },
  burst(layer, p, color, count = 10) {
    const size = layer.clientWidth / 7;
    for (let i = 0; i < count; i++) {
      const angle = i / count * 6.283, far = size * (.65 + (i % 3) * .22);
      spawn(layer, 'spark', color, { left: `${(p.x + .5) * 100 / 7}%`, top: `${(p.y + .5) * 100 / 7}%` },
        [{ opacity: 1, transform: 'translate(0,0)' }, { opacity: 0, transform: `translate(${Math.cos(angle) * far}px,${Math.sin(angle) * far}px)` }], 520);
    }
  }
};

window.AfterimageFx = Object.freeze({ ambient, board, reduced });
})();
