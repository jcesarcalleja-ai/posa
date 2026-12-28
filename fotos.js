// Tus fotos: rejilla por días, visor, editor y «la mejor» de cada tanda.
import { ic, $, $$, capa, aviso, Fotos, aJpeg, lienzo, reduce, abreFoto, comparte, pideFoto } from './nucleo.js';
import { poseDe } from './poses.js';

let lista = [], urls = [];
const url = b => { const u = URL.createObjectURL(b); urls.push(u); return u; };
export async function carga() { try { lista = await Fotos.lista(); } catch (e) { console.warn(e); lista = []; } urls.forEach(u => URL.revokeObjectURL(u)); urls = []; return lista; }
export const celda = f => `<button class="foto" data-a="foto" data-v="${f.id}"><img src="${url(f.blob)}" alt="Foto del ${new Date(f.fecha).toLocaleDateString('es-ES')}">${f.mejor ? `<i class="mejor">${ic('estrella', 14)}</i>` : ''}</button>`;

const dia = t => { const d = new Date(t), h = new Date(), a = new Date(h - 864e5); return d.toDateString() === h.toDateString() ? 'Hoy' : d.toDateString() === a.toDateString() ? 'Ayer' : d.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }); };
// Una tanda son las fotos hechas con menos de 10 minutos entre una y otra
export function tandas(l) { const t = []; for (const f of l) { const u = t.at(-1), p = u?.at(-1); if (p && p.fecha - f.fecha < 6e5 && dia(p.fecha) === dia(f.fecha)) u.push(f); else t.push([f]); } return t; }
export async function pintaFotos(raiz) {
  await carga();
  raiz.innerHTML = `<header class="cab"><h1>Tus fotos</h1><button class="redondo suave" data-a="importa" aria-label="Traer una foto">${ic('mas')}</button></header>` + (lista.length ? tandas(lista).map(t => `
    <section class="tanda"><div class="sec"><h2>${dia(t[0].fecha)}</h2>${t.length > 2 ? `<button class="enlace" data-a="mejor" data-v="${t.map(f => f.id).join(',')}">${ic('estrella', 16)}Elegir la mejor</button>` : `<span>${new Date(t[0].fecha).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}</span>`}</div><div class="rejas">${t.map(celda).join('')}</div></section>`).join('') + `<p class="nota">Se guardan solo en este móvil. Para tenerlas en el carrete, ábrelas y toca Guardar.</p>`
    : `<div class="vacio">${ic('fotos', 34)}<h2>Aún no hay fotos</h2><p>Haz la primera con una pose o trae una del carrete para editarla.</p><button class="btn" data-a="camara">Abrir cámara</button></div>`);
}

// ---------- La mejor de la tanda ----------
export function nitidez(d, w, h) { // cuánto detalle fino hay en el centro: baja si la foto está movida
  let s = 0, s2 = 0, n = 0, luz = 0, q = 0; const L = i => d[i] * .299 + d[i + 1] * .587 + d[i + 2] * .114;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = (y * w + x) * 4, l = L(i); luz += l; if (l > 250 || l < 5) q++; if (x > w * .15 && x < w * .85) { const v = 4 * l - L(i - 4) - L(i + 4) - L(i - w * 4) - L(i + w * 4); s += v; s2 += v * v; n++; } }
  const t = (w - 2) * (h - 2); return { det: Math.sqrt(s2 / n - (s / n) ** 2), luz: luz / t, quemado: q / t };
}
export async function eligeMejor(ids) {
  aviso('Comparando…'); const v = [];
  for (const id of ids) { const f = lista.find(x => x.id === id), b = await Fotos.lee(id); if (!b) continue; const c = reduce(await abreFoto(b), 480); v.push({ id, f, ...nitidez(c.getContext('2d').getImageData(0, 0, c.width, c.height).data, c.width, c.height) }); }
  if (!v.length) return; const m = Math.max(...v.map(x => x.det)) || 1;
  for (const x of v) x.k = x.det / m * .55 + (1 - Math.min(1, Math.abs(x.luz - 125) / 110)) * .15 + (1 - Math.min(1, x.quemado * 4)) * .1 + (x.f.nota ?? .5) * .2;
  v.sort((a, b) => b.k - a.k); const g = v[0], s = v[1];
  for (const x of v) await Fotos.marca(x.id, { mejor: x === g });
  const por = !s ? '' : g.det > s.det * 1.12 ? 'es la más nítida' : (g.f.nota ?? 0) > (s.f.nota ?? 0) + .06 ? 'es la que mejor clava la pose' : 'tiene mejor luz y nitidez';
  await carga(); document.dispatchEvent(new Event('fotos')); ver(g.id); aviso('La mejor: ' + por);
}

// ---------- Visor ----------
export async function ver(id) {
  let i = lista.findIndex(f => f.id === id); if (i < 0) return; let u, blob;
  const el = capa('ver', `<header class="cam-top"><button class="redondo" data-c="cierra" aria-label="Cerrar">${ic('x')}</button><p></p><button class="redondo" data-c="borra" aria-label="Borrar">${ic('borrar')}</button></header>
    <div class="lamina"><img alt=""></div><div class="confirma" hidden><span>¿Borrar esta foto?</span><button class="btn claro" data-c="no">No</button><button class="btn rojo" data-c="si">Borrar</button></div>
    <footer class="ver-pie"><button class="btn hueco" data-c="edita">${ic('editar', 20)}Editar</button><button class="btn claro" data-c="guarda">${ic('guardar', 20)}Guardar</button></footer>`, () => u && URL.revokeObjectURL(u));
  const pon = async () => { const f = lista[i]; blob = null; const b = await Fotos.lee(f.id).catch(() => null); if (lista[i]?.id !== f.id) return; blob = b; if (u) URL.revokeObjectURL(u); u = URL.createObjectURL(b || f.blob); $('img', el).src = u; $('p', el).textContent = poseDe(f.pose)?.n || ''; $('.confirma', el).hidden = true; };
  let x0 = null; const L = $('.lamina', el); L.onpointerdown = e => x0 = e.clientX; L.onpointerup = e => { const d = e.clientX - x0; if (x0 === null || Math.abs(d) < 45) return; const n = i + (d < 0 ? 1 : -1); if (lista[n]) { i = n; pon(); } };
  el.onclick = async e => {
    const c = e.target.closest('[data-c]')?.dataset.c;
    if (c === 'cierra') el.cierra(); if (c === 'borra') $('.confirma', el).hidden = false; if (c === 'no') $('.confirma', el).hidden = true;
    if (c === 'guarda' && blob) comparte(blob); if (c === 'edita' && blob) edita(blob, lista[i]);
    if (c === 'si') { try { await Fotos.borra(lista[i].id); lista.splice(i, 1); document.dispatchEvent(new Event('fotos')); if (!lista.length) return el.cierra(); i = Math.min(i, lista.length - 1); pon(); } catch (x) { aviso('No se pudo borrar'); } }
  };
  document.addEventListener('editada', function f() { if (!el.isConnected) return document.removeEventListener('editada', f); setTimeout(() => { i = 0; pon(); }, 60); });
  await pon();
}

// ---------- Editor ----------
// luz, contraste, calidez, color, sombras (levantar negros), viñeta. Los tonos son sutiles: que no parezca editada.
export const TONOS = [['Original', {}], ['Natural', { luz: 6, con: 8, col: 6, som: 8 }], ['Dorado', { luz: 5, con: 6, cal: 26, col: 8, som: 10 }], ['Tarde', { luz: -4, con: 14, cal: 16, col: -6, vin: 22 }], ['Fresco', { luz: 8, con: 8, cal: -18, col: 4 }], ['Película', { con: -8, cal: 9, col: -16, som: 34, vin: 12 }], ['Noche', { luz: 14, con: 16, cal: -6, col: -4, som: 16 }], ['Blanco y negro', { con: 18, col: -100, som: 10, vin: 14 }]];
const MANDOS = [['luz', 'Luz'], ['con', 'Contraste'], ['cal', 'Calidez'], ['col', 'Color'], ['som', 'Sombras'], ['vin', 'Viñeta']];
export function revela(d, w, h, a) {
  const { luz = 0, con = 0, cal = 0, col = 0, som = 0, vin = 0 } = a, R = new Float32Array(256), G = new Float32Array(256), B = new Float32Array(256), g = 2 ** (-luz / 62), k = 1 + con / 100, sat = 1 + col / 100;
  for (let i = 0; i < 256; i++) { let v = (i / 255) ** g; v = (v - .5) * k + .5; v += som / 100 * .32 * (1 - Math.min(1, Math.max(0, v))) ** 3; const c = cal / 100; R[i] = v * (1 + c * .22) * 255; G[i] = v * (1 + c * .03) * 255; B[i] = v * (1 - c * .24) * 255; }
  const cx = w / 2, cy = h / 2, m = cx * cx + cy * cy;
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) {
    let r = R[d[i]], v = G[d[i + 1]], b = B[d[i + 2]]; if (sat !== 1) { const l = r * .299 + v * .587 + b * .114; r = l + (r - l) * sat; v = l + (v - l) * sat; b = l + (b - l) * sat; }
    if (vin) { const q = ((x - cx) ** 2 + (y - cy) ** 2) / m, f = 1 - vin / 100 * q * q * .9; r *= f; v *= f; b *= f; }
    d[i] = r; d[i + 1] = v; d[i + 2] = b; // el lienzo ya recorta a 0..255
  }
}
async function edita(blob, meta = {}) {
  const img = await abreFoto(blob), base = reduce(img, 1000), W = base.width, H = base.height, org = base.getContext('2d').getImageData(0, 0, W, H), min = reduce(img, 150); let a = {}, tono = 0, m = 'luz', pend = 0, ocupado = false;
  const el = capa('edi', `<header class="cam-top"><button class="redondo" data-c="cierra" aria-label="Cerrar sin guardar">${ic('x')}</button><p>Mantén pulsada la foto para ver el antes</p><button class="pastilla llena" data-c="ok">Listo</button></header>
    <div class="lamina"><canvas width="${W}" height="${H}"></canvas></div>
    <footer class="edi-pie"><label class="mando"><span></span><input type="range" min="-60" max="60" step="1"><output></output></label><div class="chips osc">${MANDOS.map(([k, n]) => `<button data-c="mando" data-v="${k}">${n}</button>`).join('')}</div><div class="tonos">${TONOS.map(([n], i) => `<button data-c="tono" data-v="${i}"><canvas width="${min.width}" height="${min.height}"></canvas><span>${n}</span></button>`).join('')}</div></footer>`);
  const x = $('.lamina canvas', el).getContext('2d'), r = $('input', el), pinta = () => { pend = 0; const d = new ImageData(new Uint8ClampedArray(org.data), W, H); revela(d.data, W, H, a); x.putImageData(d, 0, 0); }, pide = () => pend ||= requestAnimationFrame(pinta);
  const marca = () => { $$('[data-c=mando]', el).forEach(b => b.setAttribute('aria-pressed', b.dataset.v === m)); $$('[data-c=tono]', el).forEach(b => b.setAttribute('aria-pressed', +b.dataset.v === tono)); $('.mando span', el).textContent = MANDOS.find(z => z[0] === m)[1]; r.min = m === 'vin' || m === 'som' ? 0 : m === 'col' ? -100 : -60; r.value = a[m] || 0; $('output', el).textContent = Math.round(a[m] || 0); };
  const md = min.getContext('2d').getImageData(0, 0, min.width, min.height); $$('.tonos canvas', el).forEach((c, i) => { const d = new ImageData(new Uint8ClampedArray(md.data), min.width, min.height); revela(d.data, min.width, min.height, TONOS[i][1]); c.getContext('2d').putImageData(d, 0, 0); });
  r.oninput = () => { a[m] = +r.value; $('output', el).textContent = r.value; pide(); };
  const L = $('.lamina', el); L.onpointerdown = () => x.putImageData(org, 0, 0); L.onpointerup = L.onpointercancel = L.onpointerleave = pide;
  el.onclick = async e => {
    const b = e.target.closest('[data-c]'); if (!b || ocupado) return; const c = b.dataset.c;
    if (c === 'cierra') return el.cierra(); if (c === 'mando') { m = b.dataset.v; return marca(); } if (c === 'tono') { tono = +b.dataset.v; a = { ...TONOS[tono][1] }; marca(); return pide(); }
    if (!Object.values(a).some(Boolean)) return el.cierra(); ocupado = true; b.textContent = 'Un momento'; await new Promise(q => setTimeout(q, 40));
    try {
      const g = lienzo(img.width, img.height), gx = g.getContext('2d'); gx.drawImage(img, 0, 0); const d = gx.getImageData(0, 0, g.width, g.height); revela(d.data, g.width, g.height, a); gx.putImageData(d, 0, 0);
      await Fotos.guarda(await aJpeg(g, .94), await aJpeg(reduce(g, 420), .8), { pose: meta.pose, nota: meta.nota }); g.width = 0; await carga(); document.dispatchEvent(new Event('fotos')); document.dispatchEvent(new Event('editada')); el.cierra(); aviso('Guardada como foto nueva');
    } catch (z) { console.warn(z); ocupado = false; b.textContent = 'Listo'; aviso('No se pudo guardar'); }
  };
  marca(); pinta();
}
export async function importa() {
  const f = await pideFoto(); if (!f) return;
  try { const i = await abreFoto(f), g = reduce(i, 4096); const id = await Fotos.guarda(await aJpeg(g), await aJpeg(reduce(i, 420), .8)); await carga(); document.dispatchEvent(new Event('fotos')); setTimeout(() => ver(id), 80); } catch (e) { console.warn(e); aviso('No se pudo abrir esa foto'); }
}
