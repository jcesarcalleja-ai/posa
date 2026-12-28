// Pantallas principales: Inicio, Poses, Fotos, la ficha de cada pose y los ajustes.
import { S, guarda, ic, $, $$, capa, aviso, mini } from './nucleo.js';
import { POSES, CATEGORIAS, poseDe } from './poses.js';
import { abreCamara, camaraAbierta, recrea } from './camara.js';
import { pintaFotos, carga, celda, ver, eligeMejor, importa } from './fotos.js';
import { cargarCuerpos, Maniqui, Escena } from './maniqui.js';

const app = $('#app'), nav = $('#nav'); let tab = 'inicio', cat = 'todas';
const TABS = [['inicio', 'casa', 'Inicio'], ['poses', 'figura', 'Poses'], ['fotos', 'fotos', 'Fotos']];
nav.innerHTML = TABS.map(([k, i, n]) => `<button data-a="tab" data-v="${k}">${ic(i, 24)}<span>${n}</span></button>`).join('') + `<button class="cam-boton" data-a="camara" aria-label="Abrir cámara">${ic('camara', 26)}</button>`;

const LOGO = '<span class="logo"><i>po</i>sa</span>';
const tarjeta = p => `<button class="pose" data-a="pose" data-v="${p.id}"><img src="${mini(p)}" alt="" loading="lazy" width="360" height="480"><span>${p.n}</span>${S.favs.includes(p.id) ? `<i>${ic('corazon', 16)}</i>` : ''}</button>`;
// Una tira distinta cada día, con las favoritas y las que aún no ha probado por delante
function delDia() { const d = Math.floor(Date.now() / 864e5), h = s => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, d * 2654435761 >>> 0); return [...POSES].filter(p => p.cat !== 'espejo').sort((a, b) => (h(a.id) % 1000 + S.vistas.includes(a.id) * 400 - S.favs.includes(a.id) * 200) - (h(b.id) % 1000 + S.vistas.includes(b.id) * 400 - S.favs.includes(b.id) * 200)).slice(0, 8); }

async function inicio() {
  app.innerHTML = `<header class="marca">${LOGO}<button class="redondo suave" data-a="ajustes" aria-label="Ajustes">${ic('ajustes')}</button></header>
    <h1 class="grande">A por la foto</h1>
    <button class="abre" data-a="camara"><span><b>Abrir cámara</b><small>Elige una pose y encaja en ella</small></span><img src="${mini(poseDe('codos-rodillas'))}" alt=""></button>
    <div class="dos">
      <button class="modo" data-a="modo" data-v="escanea">${ic('escaner', 24)}<b>Escanear</b><small>Miro el sitio y te propongo poses</small></button>
      <button class="modo" data-a="modo" data-v="guia">${ic('ojo', 24)}<b>Guíame</b><small>Le digo a quien dispara qué corregir</small></button>
    </div>
    <button class="recrea" data-a="recrea">${ic('copiar', 24)}<span><b>Recrear una foto</b><small>Elige una que te guste y cópiala</small></span>${ic('sig', 18)}</button>
    <div class="sec"><h2>Para hoy</h2><button class="enlace" data-a="tab" data-v="poses">Ver las ${POSES.length}</button></div>
    <div class="carril">${delDia().map(tarjeta).join('')}</div><div class="ultimas"></div>`;
  const l = await carga(); if (tab !== 'inicio' || !l.length) return;
  $('.ultimas', app).innerHTML = `<div class="sec"><h2>Tus fotos</h2><button class="enlace" data-a="tab" data-v="fotos">Ver todas</button></div><div class="carril chico">${l.slice(0, 10).map(celda).join('')}</div>`;
}
function poses() {
  const favs = S.favs.length ? [['favs', 'Favoritas']] : [], l = cat === 'todas' ? POSES : cat === 'favs' ? POSES.filter(p => S.favs.includes(p.id)) : POSES.filter(p => p.cat === cat);
  app.innerHTML = `<header class="cab"><h1>Poses</h1><div class="sexo" role="group" aria-label="Figura">${['chico', 'chica'].map(s => `<button data-a="sexo" data-v="${s}" aria-pressed="${S.sexo === s}">${s === 'chico' ? 'Chico' : 'Chica'}</button>`).join('')}</div></header>
    <div class="chips">${[CATEGORIAS[0], ...favs, ...CATEGORIAS.slice(1)].map(([k, n]) => `<button data-a="cat" data-v="${k}" aria-pressed="${k === cat}">${n}</button>`).join('')}</div><div class="cuadro">${l.map(tarjeta).join('')}</div>`;
  const c = $('.chips', app), a = $('[aria-pressed=true]', c); if (a) c.scrollLeft = a.offsetLeft - c.clientWidth / 2 + a.clientWidth / 2;
}
async function pinta(sube) {
  $$('[data-a=tab]', nav).forEach(b => b.setAttribute('aria-current', b.dataset.v === tab ? 'page' : 'false')); app.className = tab;
  if (tab === 'inicio') await inicio(); if (tab === 'poses') poses(); if (tab === 'fotos') await pintaFotos(app); if (sube) scrollTo(0, 0);
}
function ir(t) { tab = t; if (t === 'poses' && cat === 'favs' && !S.favs.length) cat = 'todas'; pinta(true); }

// ---------- Ficha de una pose, con la figura en 3D para girarla con el dedo ----------
function ficha(id) {
  const p = poseDe(id); let e = null, m = null, g = 0, x0 = null, g0 = 0, tocado = false;
  const el = capa('ficha', `<header class="cam-top"><button class="redondo suave" data-c="cierra" aria-label="Cerrar">${ic('atras')}</button><button class="redondo suave" data-c="fav" aria-label="Favorita" aria-pressed="${S.favs.includes(id)}">${ic('corazon')}</button></header>
    <div class="peana"><img src="${mini(p)}" alt=""><canvas></canvas><small>${ic('girar', 18)}Gírala con el dedo</small></div>
    <div class="texto"><h1>${p.n}</h1><ol>${p.pasos.map(t => `<li>${t}</li>`).join('')}</ol><p class="consejo">${ic('camara', 20)}<span>${p.foto}</span></p></div>
    <footer><button class="btn" data-c="usa">Usar en la cámara</button></footer>`, () => e?.suelta());
  const c = $('canvas', el), z = $('.peana', el);
  const dib = () => { if (!e) return; const r = z.getBoundingClientRect(); e.tam(r.width, r.height); m.pose({ ...p, g: (p.g || 0) + g }); e.pinta(); };
  cargarCuerpos().then(() => { if (!el.isConnected) return; e = new Escena(c); m = new Maniqui(S.sexo); e.pon(m); const r = z.getBoundingClientRect(); e.tam(r.width, r.height); m.pose(p); const E = m.esc; e.encuadra(m.caja(), { margen: 1.2, alto: p.plano === 'cerca' ? .62 * E : null }); dib(); z.classList.add('viva'); }).catch(() => aviso('No se pudo cargar la figura en 3D'));
  z.onpointerdown = v => { x0 = v.clientX; g0 = g; z.setPointerCapture(v.pointerId); }; z.onpointerup = z.onpointercancel = () => x0 = null;
  z.onpointermove = v => { if (x0 === null) return; g = g0 + (v.clientX - x0) * .7; if (!tocado) { tocado = true; z.classList.add('girada'); } requestAnimationFrame(dib); };
  el.onclick = v => {
    const b = v.target.closest('[data-c]'); if (!b) return;
    if (b.dataset.c === 'cierra') el.cierra(); if (b.dataset.c === 'usa') { abreCamara({ pose: id }); el.cierra(); }
    if (b.dataset.c === 'fav') { const f = S.favs.includes(id); S.favs = f ? S.favs.filter(q => q !== id) : [id, ...S.favs]; guarda(); b.setAttribute('aria-pressed', !f); if (tab !== 'fotos') pinta(); }
  };
}

// ---------- Ajustes ----------
function ajustes() {
  const fila = (k, t, d) => `<button class="fila" data-c="${k}" role="switch" aria-checked="${S[k]}"><span><b>${t}</b><small>${d}</small></span><i></i></button>`;
  const el = capa('ajustes', `<div class="velo" data-c="cierra"></div><div class="hoja"><h2>Ajustes</h2>
    <div class="fila"><span><b>Figura</b><small>La que ves en las poses y en la cámara</small></span><div class="sexo">${['chico', 'chica'].map(s => `<button data-c="sexo" data-v="${s}" aria-pressed="${S.sexo === s}">${s === 'chico' ? 'Chico' : 'Chica'}</button>`).join('')}</div></div>
    ${fila('auto', 'Disparo automático', 'Hace la foto sola cuando clavas la pose')}${fila('voz', 'Voz', 'Dice en alto los pasos y las correcciones')}${fila('rejilla', 'Rejilla', 'Líneas de tercios en la cámara')}
    <p class="nota">Todo se analiza en tu móvil y las fotos no salen de él.<br>Versión ${window.BUILD || 'local'} · Cuerpo 3D de MakeHuman (CC0)</p><button class="btn" data-c="cierra">Listo</button></div>`);
  el.onclick = e => { const b = e.target.closest('[data-c]'); if (!b) return; const k = b.dataset.c; if (k === 'cierra') return el.cierra(); if (k === 'sexo') { S.sexo = b.dataset.v; $$('[data-c=sexo]', el).forEach(x => x.setAttribute('aria-pressed', x === b)); guarda(); return pinta(); } S[k] = !S[k]; guarda(); b.setAttribute('aria-checked', S[k]); };
}

document.addEventListener('click', e => {
  const b = e.target.closest('[data-a]'); if (!b) return; const v = b.dataset.v;
  ({ tab: () => ir(v), camara: () => abreCamara(), modo: () => abreCamara(v === 'guia' ? { modo: 'guia' } : { escanea: true }), recrea, pose: () => ficha(v), cat: () => { cat = v; poses(); }, sexo: () => { S.sexo = v; guarda(); poses(); }, ajustes, foto: () => ver(+v), mejor: () => eligeMejor(v.split(',').map(Number)), importa })[b.dataset.a]?.();
});
document.addEventListener('ir', e => ir(e.detail));
document.addEventListener('fotos', () => { if (tab === 'fotos' || tab === 'inicio') pinta(); });
document.addEventListener('gesturestart', e => e.preventDefault());
pinta();

// ---------- Actualizarse sola ----------
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  const habia = !!navigator.serviceWorker.controller; let toca = false;
  const recarga = () => { if (toca && !camaraAbierta() && !$('.capa')) location.reload(); };
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (habia) { toca = true; recarga(); } });
  document.addEventListener('visibilitychange', recarga);
  navigator.serviceWorker.register('sw.js').then(r => {
    const mira = () => fetch('version.txt?t=' + Date.now(), { cache: 'no-store' }).then(x => x.ok && x.text()).then(t => { if (t && t.trim() !== window.BUILD) r.update(); }).catch(() => {});
    navigator.serviceWorker.ready.then(q => setTimeout(() => q.active?.postMessage('pesados'), 4000)); // el detector se baja solo, para que la cámara abra lista y sin cobertura
    mira(); document.addEventListener('visibilitychange', () => { if (!document.hidden) mira(); });
  });
}
