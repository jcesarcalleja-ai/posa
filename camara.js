// La cámara: maniquí encima, pasos, encaje en directo, escaneo, guía para el que dispara y disparo.
import { S, guarda, ic, $, $$, capa, aviso, Fotos, aJpeg, lienzo, reduce, mini, abreFoto, pideFoto } from './nucleo.js';
import { POSES, poseDe } from './poses.js';
import { cargarCuerpos, Maniqui, Escena } from './maniqui.js';
import * as V from './vision.js';

const AW = 288, AH = 384; // cuadro que analiza la visión
let C = null; // sesión de cámara abierta
const RELOJES = [{ s: 0, t: '' }, { s: 3, t: '3' }, { s: 10, t: '10' }, { s: 10, t: '×4', n: 4 }];

export function abreCamara({ modo = 'posa', pose = null, foto = null, escanea: mirar = false } = {}) {
  if (C) return;
  const el = capa('cam', `
    <header class="cam-top">
      <button class="redondo" data-c="cierra" aria-label="Cerrar">${ic('x')}</button>
      <div class="grupo">
        <button data-c="flash" aria-label="Flash" aria-pressed="false">${ic('rayo', 20)}</button>
        <button data-c="reloj" aria-label="Temporizador">${ic('reloj', 20)}<sup></sup></button>
        <button data-c="rejilla" aria-label="Rejilla" aria-pressed="${S.rejilla}">${ic('rejilla', 20)}</button>
        <button data-c="voz" aria-label="Voz" aria-pressed="${S.voz}">${ic(S.voz ? 'voz' : 'mudo', 20)}</button>
      </div>
      <button class="pastilla" data-c="escanea">${ic('escaner', 18)}<span>Escanear</span></button>
    </header>
    <div class="visor">
      <video playsinline muted autoplay></video>
      <canvas class="fig" aria-hidden="true"></canvas><canvas class="ref" aria-hidden="true"></canvas>
      <div class="rejilla" hidden></div><div class="marco" hidden><i></i><i></i></div>
      <button class="paso" data-c="paso" hidden>${ic('figura', 20)}<span></span><b></b></button>
      <p class="vivo" role="status" hidden></p>
      <div class="lado" hidden>
        <button data-c="girar" aria-label="Girar la figura">${ic('girar', 20)}</button>
        <button data-c="espejar" aria-label="Cambiar de lado">${ic('espejar', 20)}</button>
        <button data-c="forma" aria-label="Cuerpo, contorno u oculto">${ic('ojo', 20)}</button>
        <button data-c="reset" aria-label="Colocar de nuevo">${ic('reset', 20)}</button>
      </div>
      <div class="zoom"></div><div class="cuenta" hidden></div>
      <div class="barrido" hidden><span>Mirando el sitio…</span></div><div class="destello"></div>
      <div class="sin" hidden></div>
    </div>
    <footer class="cam-pie">
      <div class="tira" hidden></div>
      <div class="mandos">
        <button class="accion" data-c="mas">${ic('figura', 24)}<span>Poses</span></button>
        <button class="disparo" data-c="dispara" aria-label="Hacer la foto"><svg viewBox="0 0 84 84"><circle cx="42" cy="42" r="39"/><circle class="encaje" cx="42" cy="42" r="39" pathLength="100"/></svg><i></i></button>
        <button class="accion" data-c="otra">${ic('cambiar', 24)}<span>Otra pose</span></button>
      </div>
      <div class="bajos">
        <button class="ultima" data-c="fotos" aria-label="Ver tus fotos">${ic('fotos', 20)}</button>
        <div class="modos" role="tablist"><button role="tab" data-c="modo" data-v="posa">Pósame</button><button role="tab" data-c="modo" data-v="guia">Guíame</button></div>
        <button class="redondo" data-c="cambia" aria-label="Cambiar de cámara">${ic('cambiar')}</button>
      </div>
    </footer>`, cierra);
  C = { el, modo, video: $('video', el), visor: $('.visor', el), fig: $('.fig', el), ref: $('.ref', el), delante: false, zoom: 1, dig: 1, reloj: 0, t: { x: 0, y: 0, k: 1, e: 1 }, giro: 0, paso: 0, lista: [], i: 0, an: lienzo(AW, AH), vivo: true, buena: 0, incl: null, mirar };
  C.actx = C.an.getContext('2d', { willReadFrequently: true });
  const p = pose ? poseDe(pose) : null; C.lista = p ? [p] : [];
  if (p?.cat === 'selfie') C.delante = true;
  el.addEventListener('click', toque); gestos();
  document.addEventListener('visibilitychange', vuelve); addEventListener('resize', mide);
  $('.rejilla', el).hidden = !S.rejilla;
  $('.tira', el).innerHTML = POSES.map(q => `<button data-c="pon" data-v="${q.id}" aria-label="${q.n}"><img src="${mini(q)}" alt="" loading="lazy"></button>`).join('');
  mide(); ponModo(modo); enciende(); arrancaFigura(foto); ultimaFoto(); velar();
}

// ---------- Encender y apagar ----------
async function enciende() {
  const c = C, sin = $('.sin', c.el); apagaVideo(); sin.hidden = true;
  if (!navigator.mediaDevices?.getUserMedia) return sinCamara('Este navegador no deja usar la cámara.');
  const pet = c.pet = Symbol();
  try {
    const q = { width: { ideal: 4032 }, height: { ideal: 3024 }, frameRate: { ideal: 30 } };
    const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: c.idCam ? { deviceId: { exact: c.idCam }, ...q } : { facingMode: c.delante ? 'user' : 'environment', ...q } });
    if (C !== c || c.pet !== pet) return s.getTracks().forEach(t => t.stop());
    c.stream = s; c.pista = s.getVideoTracks()[0]; c.video.srcObject = s; c.video.classList.toggle('espejo', c.delante);
    c.pista.onended = () => { if (C === c && !document.hidden) enciende(); };
    await c.video.play().catch(() => {});
    await zooms(); if (C !== c) return; bucle(c); if (c.mirar) { c.mirar = false; setTimeout(() => C === c && escanea(), 900); }
    V.preparaCuerpo().catch(e => { console.warn(e); if (C === c && c.modo === 'guia') vivo('No se pudo cargar la guía. Revisa la conexión y vuelve a entrar.'); });
  } catch (e) {
    if (C !== c || c.pet !== pet) return;
    if (c.idCam) { c.idCam = null; return enciende(); }
    sinCamara(e.name === 'NotAllowedError' ? 'La cámara está bloqueada. En el iPhone: Ajustes › Apps › Safari › Cámara › Permitir.' : e.name === 'NotFoundError' ? 'No se encuentra ninguna cámara.' : 'Otra app está usando la cámara. Ciérrala y prueba otra vez.');
  }
}
function sinCamara(t) { const s = $('.sin', C.el); s.hidden = false; s.innerHTML = `<p>${t}</p><button class="btn claro" data-c="reintenta">Probar otra vez</button>`; }
function apagaVideo() { if (!C) return; clearTimeout(C.tb); if (C.pista) C.pista.onended = null; C.stream?.getTracks().forEach(t => t.stop()); C.stream = C.pista = null; }
function vuelve() { if (document.hidden) { cancelaCuenta(); apagaVideo(); } else if (C && !C.stream) { enciende(); velar(); } }
async function velar() { try { C.vela = await navigator.wakeLock?.request('screen'); } catch (e) {} }
function cierra() {
  const c = C; cancelaCuenta(); apagaVideo(); c.video.srcObject = null; c.vela?.release?.().catch(() => {}); c.escena?.suelta(); C = null; window.speechSynthesis?.cancel();
  document.removeEventListener('visibilitychange', vuelve); removeEventListener('resize', mide); removeEventListener('deviceorientation', inclina); if (c.urlMini) URL.revokeObjectURL(c.urlMini);
  document.dispatchEvent(new Event('fotos'));
}
// Zoom: 0,5 con la lente ultra gran angular si el móvil la enseña; 1 y 2 con la principal
async function zooms() {
  const c = C, cap = c.pista.getCapabilities?.() || {}; c.cap = cap; c.dig = 1; c.zoom = c.gran ? .5 : 1;
  const ds = (await navigator.mediaDevices.enumerateDevices().catch(() => [])).filter(d => d.kind === 'videoinput'); if (C !== c) return;
  c.ultra = !c.delante && ds.find(d => /ultra/i.test(d.label) && !/front|delant/i.test(d.label))?.deviceId;
  const v = [...(c.ultra || cap.zoom?.min <= .5 ? [.5] : []), 1, 2, ...(c.delante ? [] : [3])];
  $('.zoom', c.el).innerHTML = v.map(z => `<button data-c="zoom" data-v="${z}" aria-pressed="${z === c.zoom}">${String(z).replace('.', ',')}${z === c.zoom ? '×' : ''}</button>`).join('');
  $('[data-c=flash]', c.el).hidden = !c.delante && !cap.torch; if (c.flash && !c.delante && cap.torch) c.pista.applyConstraints({ advanced: [{ torch: true }] }).catch(() => {});
}
async function ponZoom(z) {
  const c = C;
  if (z === .5 && !(c.cap.zoom?.min <= .5)) { c.gran = true; c.idCam = c.ultra; return enciende(); }
  if (c.gran && z !== .5) { c.gran = false; c.idCam = null; await enciende(); if (C !== c || !c.pista) return; }
  let dig = z; if (c.cap.zoom && z >= c.cap.zoom.min && z <= c.cap.zoom.max) { try { await c.pista.applyConstraints({ advanced: [{ zoom: z }] }); dig = 1; } catch (e) {} }
  c.zoom = z; c.dig = dig; c.video.style.setProperty('--z', dig);
  $$('.zoom button', c.el).forEach(b => { const x = +b.dataset.v; b.setAttribute('aria-pressed', x === z); b.textContent = String(x).replace('.', ',') + (x === z ? '×' : ''); });
}

// ---------- Cuadro visible (3:4, con el zoom digital) ----------
function pinta(ctx, w, h, espejo) {
  const v = C.video, vw = v.videoWidth, vh = v.videoHeight; if (!vw) return false;
  const sw = Math.min(vw, vh * .75) / C.dig, sh = sw / .75; ctx.save(); if (espejo) { ctx.translate(w, 0); ctx.scale(-1, 1); }
  ctx.drawImage(v, (vw - sw) / 2, (vh - sh) / 2, sw, sh, 0, 0, w, h); ctx.restore(); return true;
}
function mide() { if (!C) return; const r = C.visor.getBoundingClientRect(); C.w = r.width; C.h = r.height; if (C.escena && C.pose) dibuja(); mueve(); }

// ---------- Figura ----------
async function arrancaFigura(foto) {
  const c = C;
  if (foto) { try { await ponReferencia(foto); } catch (e) { console.warn(e); aviso('No se pudo leer esa foto'); } if (C !== c) return; }
  try { await cargarCuerpos(); } catch (e) { aviso('No se pudo cargar la figura. Revisa la conexión.'); return; }
  if (C !== c) return;
  c.escena = new Escena(c.fig); c.man = new Maniqui();
  if (c.lista.length) ponPose(c.lista[0]); else if (c.modo === 'posa' && !c.foto) ponPose(poseDe(S.vistas[0]) || POSES[0], true);
}
function ponPose(p, callado) {
  const c = C; if (!c) return; c.pose = p; c.foto = null; c.ref.hidden = true; c.giro = 0; c.t = { x: 0, y: 0, k: 1, e: 1 }; c.paso = 0; c.buena = 0;
  if (!callado) { S.vistas = [p.id, ...S.vistas.filter(x => x !== p.id)].slice(0, 12); guarda(); }
  if (!c.lista.includes(p)) { c.lista = [p]; c.i = 0; }
  dibuja(); pasos(); botones(); if (c.modo === 'posa') di(p.pasos[0]);
  $$('.tira button', c.el).forEach(b => b.setAttribute('aria-pressed', b.dataset.v === p.id));
}
function dibuja() {
  const c = C, p = c.pose; if (!c.escena || !p || !c.w) return;
  c.escena.tam(c.w, c.h); c.escena.pon(c.man); c.man.pose({ ...p, o: [], g: (p.g || 0) + c.giro }); c.escena.modo(S.forma === 'contorno' ? 'contorno' : 'cuerpo');
  const E = c.man.esc; c.escena.encuadra(c.man.caja(), { margen: p.plano === 'entero' ? 1.24 : 1.16, alto: p.plano === 'cerca' ? .62 * E : p.plano === 'medio' ? 1.02 * E : null, elev: 3 }); c.escena.pinta();
  const pt = c.man.puntos(); c.obj = {}; for (const k in pt) c.obj[k] = c.escena.aPantalla(pt[k]);
  c.fig.className = 'fig ' + S.forma; mueve();
}
function mueve() { if (!C) return; const { x, y, k, e } = C.t; for (const n of [C.fig, C.ref]) n.style.transform = `translate(${x}px,${y}px) scale(${k * e},${k})`; }
// Articulaciones de la figura tal y como se ven en pantalla (movida, ampliada o cambiada de lado)
function objetivo() {
  const { obj, w, h, t } = C; if (!obj) return null; const o = {};
  for (const k in obj) { const n = t.e < 0 ? k.replace(/[LR]$/, z => z === 'L' ? 'R' : 'L') : k; o[n] = [(obj[k][0] - w / 2) * t.k * t.e + w / 2 + t.x, (obj[k][1] - h / 2) * t.k + h / 2 + t.y]; }
  return o;
}
function pasos() {
  const c = C, b = $('.paso', c.el), ps = c.foto ? ['Colócate igual que en la foto'] : c.pose?.pasos; b.hidden = !(c.modo === 'posa' && ps); if (b.hidden) return;
  $('span', b).textContent = ps[c.paso % ps.length]; $('b', b).textContent = ps.length > 1 ? `${c.paso % ps.length + 1}/${ps.length}` : ''; b.classList.remove('late'); void b.offsetWidth; b.classList.add('late');
}
function pasa() { const c = C, n = c.pose?.pasos.length; if (c.foto || !n) return; c.paso = (c.paso + 1) % n; c.tPaso = performance.now(); pasos(); di(c.pose.pasos[c.paso]); }
function botones() {
  const c = C, posa = c.modo === 'posa'; $('.lado', c.el).hidden = !posa || !(c.pose || c.foto); $$('.lado [data-c=girar]', c.el).forEach(b => b.hidden = !!c.foto);
  const o = $('[data-c=otra]', c.el); o.style.visibility = posa ? '' : 'hidden'; $('span', o).textContent = c.lista.length > 1 ? `Otra ${c.i + 1}/${c.lista.length}` : 'Otra pose';
  $('[data-c=mas]', c.el).style.visibility = posa ? '' : 'hidden'; $('[data-c=escanea]', c.el).style.visibility = posa ? '' : 'hidden';
}

// ---------- Recrear una foto: la persona recortada hace de figura ----------
async function ponReferencia(blob) {
  const c = C, img = await abreFoto(blob), r = lienzo(600, 800), x = r.getContext('2d'), iw = img.width, ih = img.height, k = Math.max(600 / iw, 800 / ih);
  x.drawImage(img, (600 - iw * k) / 2, (800 - ih * k) / 2, iw * k, ih * k);
  aviso('Leyendo la foto…'); const { p, mascara } = await V.leeFoto(r); if (C !== c) return;
  c.ref.width = 600; c.ref.height = 800; const g = c.ref.getContext('2d'); g.drawImage(r, 0, 0);
  if (p && mascara) {
    const m = lienzo(mascara.w, mascara.h), mx = m.getContext('2d'), d = mx.createImageData(m.width, m.height); for (let i = 0; i < mascara.d.length; i++) d.data[i * 4 + 3] = Math.max(0, Math.min(1, (mascara.d[i] - .35) / .3)) * 255;
    mx.putImageData(d, 0, 0); g.globalCompositeOperation = 'destination-in'; g.drawImage(m, 0, 0, 600, 800); g.globalCompositeOperation = 'source-over';
  }
  c.foto = blob; c.pose = null; c.lista = []; c.obj = null; c.t = { x: 0, y: 0, k: 1, e: 1 };
  if (p) { c.obj = {}; for (const n in p) c.obj[n] = [p[n][0] * c.w, p[n][1] * c.h]; c.planoFoto = p.pieL[2] > .5 && p.pieL[1] < 1 ? 'entero' : p.caderaL[1] < 1 ? 'medio' : 'cerca'; }
  else aviso('No se ve a nadie en esa foto: te la dejo de fondo para copiarla');
  c.ref.hidden = false; c.fig.className = 'fig oculto'; mueve(); pasos(); botones();
}

// ---------- Mirar en directo ----------
function bucle(c) {
  clearTimeout(c.tb);
  const vuelta = () => {
    if (C !== c || !c.stream) return; const t0 = performance.now();
    if (!c.escaneando && pinta(c.actx, AW, AH, false)) try { analiza(t0); } catch (e) { console.warn(e); }
    c.tb = setTimeout(vuelta, Math.max(70, (performance.now() - t0) * 1.6)); // nunca más de un tercio del tiempo: que el móvil no se caliente
  };
  vuelta();
}
function analiza(t) {
  const c = C, p = V.mira(c.an, c.w, c.h, c.delante); let q = p;
  // En la delantera la imagen se ve en espejo: los nombres siguen siendo los de la persona, y la figura se lee igual que se pinta
  if (c.modo === 'guia') {
    const luz = V.mideLuz(c.actx, AW, AH, p && Object.fromEntries(Object.entries(p).map(([k, v]) => [k, [(c.delante ? c.w - v[0] : v[0]) * AW / c.w, v[1] * AH / c.h, v[2]]])));
    const r = V.encuadre(q, c.w, c.h, { luz, giro: c.incl, delante: c.delante }); $('.marco', c.el).classList.toggle('ok', r.ok); encaje(r.ok ? 1 : 0); estable(r.clave, r.aviso, t, r.ok); return;
  }
  const o = objetivo(); if (!o) { encaje(0); return vivo(''); }
  if (c.pose && !c.cuenta && t - (c.tPaso ||= t) > 4200) pasa();
  if (!q) { encaje(0); return estable('nadie', '', t); }
  if (c.delante) q = Object.fromEntries(Object.keys(q).map(k => [k, q[k.replace(/[LR]$/, z => z === 'L' ? 'R' : 'L')]])); // vista en espejo: su izquierda ocupa el lado de la derecha de la figura
  const r = V.compara(q, o, { plano: c.foto ? c.planoFoto : c.pose.plano, alReves: c.delante }); let av = r.aviso;
  if (c.delante) av = av.replace(/(mano|rodilla|pierna) (izquierda|derecha)/, (_, a, b) => `${a} ${b === 'izquierda' ? 'derecha' : 'izquierda'}`);
  const k = Math.exp(-(t - (c.tNota || 0)) / 260); c.tNota = t; c.nota = (c.nota || 0) * k + r.nota * (1 - k); encaje(c.nota);
  const clava = c.nota > .8; estable(clava ? 'ok' : av, clava ? 'Clavada. No te muevas' : av, t, clava);
  // Disparo automático: aguantar la pose un segundo
  if (clava) { c.buena ||= t; if (S.auto && !c.cuenta && t - c.buena > 1100 && t - (c.tFoto || 0) > 4500) { c.tFoto = t; dispara(true); } } else c.buena = 0;
}
const encaje = n => C.el.style.setProperty('--encaje', Math.round(n * 100));
// Un consejo tiene que repetirse un poco antes de salir y quedarse un rato: si no, parpadea
function estable(clave, texto, t, ok = false) {
  const c = C; if (clave !== c.cl) { c.cl = clave; c.tCl = t; } if (t - c.tCl < 350 || texto === c.dicho || t - (c.tDicho || 0) < (ok ? 300 : 1300)) return;
  c.dicho = texto; c.tDicho = t; vivo(texto, ok); if (texto) di(texto);
}
function vivo(t, ok) { const v = $('.vivo', C.el); v.hidden = !t; v.textContent = t; v.classList.toggle('ok', !!ok); }
let tVoz = 0;
function di(t) {
  if (!S.voz || !window.speechSynthesis || !t) return; const n = performance.now(); if (speechSynthesis.speaking && n - tVoz < 2500) return; tVoz = n; speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(t); u.lang = 'es-ES'; u.rate = 1.05; const v = speechSynthesis.getVoices().find(x => x.lang === 'es-ES'); if (v) u.voice = v; speechSynthesis.speak(u);
}
// Inclinación del móvil, para enderezar el horizonte
function inclina(e) {
  if (!C || e.beta === null) return; const r = Math.PI / 180, b = e.beta * r, g = e.gamma * r;
  C.incl = Math.abs(Math.cos(b) * Math.cos(g)) < .6 && Math.sin(b) > 0 ? Math.atan2(Math.cos(b) * Math.sin(g), Math.sin(b)) / r : null; // tumbado del todo no dice nada
}
function escuchaInclinacion() { // el iPhone pide permiso, y solo deja pedirlo al tocar algo
  const D = window.DeviceOrientationEvent; if (!D || C.oye) return; C.oye = true; const c = C, pon = () => C === c && addEventListener('deviceorientation', inclina);
  if (D.requestPermission) D.requestPermission().then(r => r === 'granted' && pon()).catch(() => {}); else pon();
}

// ---------- Escanear el sitio ----------
async function escanea() {
  const c = C; if (c.escaneando || !c.stream) return; c.escaneando = true; const b = $('.barrido', c.el); b.hidden = false; vivo('');
  try {
    const t0 = performance.now(), persona = V.mira(c.an, 1, 1, c.delante); pinta(c.actx, AW, AH, false);
    const s = await V.escanea(c.an, c.actx, AW, AH); await new Promise(r => setTimeout(r, Math.max(0, 1400 - (performance.now() - t0)))); if (C !== c) return;
    c.lista = V.sugiere(POSES, s, { delante: c.delante, favs: S.favs, evita: c.lista.map(p => p.id) }); c.i = 0; c.sitios = s; ponPose(c.lista[0]); coloca(persona);
    const v = Object.keys(s).filter(k => V.NOMBRES[k] && c.lista.some(p => p.sitio?.includes(k))).map(k => V.NOMBRES[k]); aviso(v.length ? `Veo ${v.join(' y ')}: prueba estas ${c.lista.length}` : `Tres poses para este sitio`);
  } catch (e) { console.warn(e); aviso('No se pudo mirar el sitio. Elige una pose a mano.'); } finally { if (C === c) c.escaneando = false; b.hidden = true; }
}
// Pone la figura donde toca: encima del asiento que se ha visto, o donde ya está la persona
function coloca(persona) {
  const c = C, o = c.obj; if (!o) return; const cad = [(o.caderaL[0] + o.caderaR[0]) / 2, (o.caderaL[1] + o.caderaR[1]) / 2], alto = Math.max(o.pieL[1], o.pieR[1]) - Math.min(o.nariz[1], o.hombroL[1]);
  const lleva = (k, x, y) => { c.t = { ...c.t, k, x: x - c.w / 2 - (cad[0] - c.w / 2) * k, y: y - c.h / 2 - (cad[1] - c.h / 2) * k }; };
  const k = c.pose.sitio?.find(s => c.sitios?.[s]?.caja), T = persona && persona.hombroL[2] > .5 && V.torso(persona);
  if (k === 'asiento' && c.pose.plano === 'entero') { const [bx, by, bw, bh] = c.sitios[k].caja, m = c.h * bh / .85, K = Math.max(.45, Math.min(1.25, m * 1.2 / Math.max(alto, 1))); lleva(K, (bx + bw / 2) * c.w, (by + bh * .42) * c.h); }
  else if (T && !c.delante) { const px = (persona.hombroL[0] + persona.hombroR[0]) / 2 * c.w, hy = (persona.hombroL[1] + persona.hombroR[1]) / 2 * c.h, cy = (persona.caderaL[1] + persona.caderaR[1]) / 2 * c.h, t = V.torso(o).t, K = Math.max(.45, Math.min(1.35, (cy - hy) / t)); lleva(K, px, cy); }
  mueve();
}

// ---------- Disparar ----------
function cancelaCuenta() { if (!C?.cuenta) return; clearTimeout(C.cuenta); C.cuenta = null; C.serie = 0; $('.cuenta', C.el).hidden = true; C.el.classList.remove('contando'); }
function dispara(solo) {
  const c = C; if (c.cuenta) return cancelaCuenta(); if (!c.stream) return;
  const r = RELOJES[c.reloj]; c.serie = solo ? 1 : r.n || 1; cuenta(solo ? 0 : r.s);
}
function cuenta(s) {
  const c = C, d = $('.cuenta', c.el);
  if (s <= 0) { hazFoto().finally(() => { if (C !== c) return; if (--c.serie > 0) cuenta(3); else { c.cuenta = null; d.hidden = true; c.el.classList.remove('contando'); } }); d.hidden = true; return; }
  c.el.classList.add('contando'); d.hidden = false; d.textContent = s; d.classList.remove('late'); void d.offsetWidth; d.classList.add('late'); if (s <= 3 && S.voz) { speechSynthesis.cancel(); tVoz = 0; di(String(s)); }
  c.cuenta = setTimeout(() => C === c && cuenta(s - 1), 1000);
}
async function hazFoto() {
  const c = C, v = c.video, f = $('.destello', c.el);
  if (c.flash && c.delante) { f.classList.add('fijo'); await new Promise(r => setTimeout(r, 420)); }
  if (C !== c || !c.stream || !v.videoWidth) { f.classList.remove('fijo'); return; }
  const w = Math.round(Math.min(v.videoWidth, v.videoHeight * .75) / c.dig), h = Math.round(w / .75), l = lienzo(w, h); pinta(l.getContext('2d'), w, h, c.delante);
  f.classList.remove('fijo', 've'); void f.offsetWidth; f.classList.add('ve'); navigator.vibrate?.(12); c.buena = 0; c.tFoto = performance.now();
  try {
    const m = reduce(l, 420), mb = await aJpeg(m, .8); await Fotos.guarda(await aJpeg(l), mb, { pose: c.pose?.id, nota: c.modo === 'posa' && c.obj ? c.nota || 0 : null }); l.width = 0;
    if (C === c) { ultimaFoto(mb); if (!c.yaDicho) { c.yaDicho = true; aviso('Guardada en Posa'); } }
  } catch (e) { console.warn(e); aviso(e.name === 'QuotaExceededError' ? 'No queda sitio en el móvil para más fotos' : 'No se pudo guardar la foto'); }
}
async function ultimaFoto(b) {
  const c = C; if (!b) b = (await Fotos.lista().catch(() => []))[0]?.blob; if (C !== c || !b) return;
  if (c.urlMini) URL.revokeObjectURL(c.urlMini); c.urlMini = URL.createObjectURL(b); $('.ultima', c.el).innerHTML = `<img src="${c.urlMini}" alt="">`;
}

// ---------- Toques ----------
function ponModo(m) {
  const c = C; c.modo = m; c.dicho = c.cl = null; c.nota = 0; $$('[data-c=modo]', c.el).forEach(b => b.setAttribute('aria-selected', b.dataset.v === m));
  c.fig.hidden = m !== 'posa'; c.ref.hidden = m !== 'posa' || !c.foto; $('.marco', c.el).hidden = m !== 'guia'; $('.tira', c.el).hidden = true; vivo('');
  if (m === 'guia') escuchaInclinacion();
  if (m === 'posa' && !c.pose && !c.foto && c.escena) ponPose(poseDe(S.vistas[0]) || POSES[0], true); pasos(); botones();
}
async function toque(e) {
  const b = e.target.closest('[data-c]'); if (!b || !C) return; const c = C, v = b.dataset.v;
  switch (b.dataset.c) {
    case 'cierra': return c.el.cierra();
    case 'reintenta': return enciende();
    case 'dispara': return dispara();
    case 'modo': cancelaCuenta(); return ponModo(v);
    case 'paso': return pasa();
    case 'escanea': return escanea();
    case 'pon': c.lista = []; return ponPose(poseDe(v));
    case 'mas': { const t = $('.tira', c.el); t.hidden = !t.hidden; mide(); if (!t.hidden) $('[aria-pressed=true]', t)?.scrollIntoView({ inline: 'center', block: 'nearest' }); return; }
    case 'otra': {
      if (c.lista.length > 1) { c.i = (c.i + 1) % c.lista.length; ponPose(c.lista[c.i]); return coloca(null); }
      const g = POSES.filter(p => c.delante ? p.cat === 'selfie' : p.cat !== 'selfie'), i = g.indexOf(c.pose); c.lista = []; return ponPose(g[(i + 1) % g.length]);
    }
    case 'girar': c.giro = (c.giro + 30) % 360; return dibuja();
    case 'espejar': c.t.e *= -1; return mueve();
    case 'forma': S.forma = { cuerpo: 'contorno', contorno: 'oculto', oculto: 'cuerpo' }[S.forma]; guarda(); if (c.foto) c.ref.classList.toggle('oculto', S.forma === 'oculto'); else dibuja(); return aviso({ cuerpo: 'Figura entera', contorno: 'Solo el contorno', oculto: 'Figura oculta' }[S.forma]);
    case 'reset': c.t = { x: 0, y: 0, k: 1, e: 1 }; c.giro = 0; return c.foto ? mueve() : dibuja();
    case 'zoom': return ponZoom(+v);
    case 'cambia': cancelaCuenta(); c.delante = !c.delante; c.gran = false; c.idCam = null; c.video.style.setProperty('--z', 1);
      if (c.pose && c.delante !== (c.pose.cat === 'selfie')) { const v = q => (q.cat === 'selfie') === c.delante; c.lista = []; ponPose(poseDe(S.vistas.find(i => v(poseDe(i) || {}))) || POSES.find(v), true); }
      return enciende();
    case 'rejilla': S.rejilla = !S.rejilla; guarda(); $('.rejilla', c.el).hidden = !S.rejilla; return b.setAttribute('aria-pressed', S.rejilla);
    case 'voz': S.voz = !S.voz; guarda(); b.innerHTML = ic(S.voz ? 'voz' : 'mudo', 20); b.setAttribute('aria-pressed', S.voz); if (S.voz) { tVoz = 0; di('Te voy diciendo'); } else window.speechSynthesis?.cancel(); return;
    case 'reloj': c.reloj = (c.reloj + 1) % RELOJES.length; $('sup', b).textContent = RELOJES[c.reloj].t; b.setAttribute('aria-pressed', c.reloj > 0); return aviso(['Sin temporizador', '3 segundos', '10 segundos', 'Manos libres: 4 fotos seguidas'][c.reloj]);
    case 'flash': c.flash = !c.flash; b.setAttribute('aria-pressed', c.flash); if (!c.delante && c.cap?.torch) c.pista.applyConstraints({ advanced: [{ torch: c.flash }] }).catch(() => aviso('Este móvil no deja usar el flash desde la web')); return;
    case 'fotos': c.el.cierra(); return document.dispatchEvent(new CustomEvent('ir', { detail: 'fotos' }));
  }
}
// Un dedo mueve la figura; dos la agrandan
function gestos() {
  const c = C, z = c.visor, d = new Map(); let ini = null;
  const medio = () => { const p = [...d.values()]; return { x: p.reduce((s, q) => s + q.x, 0) / p.length, y: p.reduce((s, q) => s + q.y, 0) / p.length, r: p.length > 1 ? Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) : 0 }; };
  const empieza = () => ini = d.size ? { m: medio(), t: { ...c.t } } : null;
  z.addEventListener('pointerdown', e => { if (e.target.closest('button') || c.modo !== 'posa') return; z.setPointerCapture(e.pointerId); d.set(e.pointerId, { x: e.clientX, y: e.clientY }); empieza(); });
  z.addEventListener('pointermove', e => {
    if (!d.has(e.pointerId)) return; d.set(e.pointerId, { x: e.clientX, y: e.clientY }); const m = medio(), k = ini.m.r ? Math.max(.35, Math.min(2.6, ini.t.k * m.r / ini.m.r)) : ini.t.k;
    c.t = { ...ini.t, k, x: ini.t.x + m.x - ini.m.x, y: ini.t.y + m.y - ini.m.y }; mueve();
  });
  for (const n of ['pointerup', 'pointercancel']) z.addEventListener(n, e => { d.delete(e.pointerId); empieza(); });
}
export async function recrea() { const f = await pideFoto(); if (f) abreCamara({ modo: 'posa', foto: f }); }
export const camaraAbierta = () => !!C;
