// Todo lo que «mira» la app: detectar el cuerpo, compararlo con la pose, aconsejar al que hace la foto y escanear el sitio.
// Se ejecuta en el propio móvil (MediaPipe). Ninguna imagen sale de él.
let lib = null, cuerpo = null, objetos = null, modoCuerpo = '', cargaCuerpo = null, cargaObjetos = null;

async function base() {
  if (!lib) { const m = await import('./vendor/vision_bundle.mjs'); lib = { m, w: await m.FilesetResolver.forVisionTasks(new URL('vendor/wasm', import.meta.url).href) }; }
  return lib;
}
// Primero la GPU, que va más suelta; si el móvil no la deja, el procesador
async function crea(clase, modelo, op) {
  const { m, w } = await base(); let err;
  for (const delegate of clase === 'ObjectDetector' ? ['CPU'] : ['GPU', 'CPU']) {
    try { return await m[clase].createFromOptions(w, { baseOptions: { modelAssetPath: new URL('modelos/' + modelo, import.meta.url).href, delegate }, ...op }); } catch (e) { err = e; }
  }
  throw err;
}
export const preparaCuerpo = () => cargaCuerpo ||= crea('PoseLandmarker', 'cuerpo.task', { runningMode: 'VIDEO', numPoses: 1, minPoseDetectionConfidence: .5, minTrackingConfidence: .5 })
  .then(x => { modoCuerpo = 'VIDEO'; return cuerpo = x; }).catch(e => { cargaCuerpo = null; throw e; });
const preparaObjetos = () => cargaObjetos ||= crea('ObjectDetector', 'objetos.tflite', { runningMode: 'IMAGE', scoreThreshold: .32, maxResults: 12 })
  .then(x => objetos = x).catch(e => { cargaObjetos = null; throw e; });

const IDX = { nariz: 0, orejaL: 7, orejaR: 8, hombroL: 11, hombroR: 12, codoL: 13, codoR: 14, manoL: 15, manoR: 16, caderaL: 23, caderaR: 24, rodillaL: 25, rodillaR: 26, pieL: 27, pieR: 28 };
function puntos(r, w, h, espejo) { // a píxeles del visor; [x, y, seguridad]
  const l = r?.landmarks?.[0]; if (!l) return null;
  const o = {}; for (const k in IDX) { const p = l[IDX[k]]; o[k] = [(espejo ? 1 - p.x : p.x) * w, p.y * h, p.visibility ?? 1]; }
  return o;
}
let ultimo = 0;
export function mira(lienzo, w, h, espejo) {
  if (!cuerpo || modoCuerpo !== 'VIDEO') return null;
  const t = Math.max(performance.now(), ultimo + 1); ultimo = t;
  return puntos(cuerpo.detectForVideo(lienzo, t), w, h, espejo);
}
// Foto suelta: devuelve las articulaciones (0..1) y la silueta recortada de la persona
export async function leeFoto(lienzo) {
  await preparaCuerpo();
  try {
    await cuerpo.setOptions({ runningMode: 'IMAGE', outputSegmentationMasks: true }); modoCuerpo = 'IMAGE';
    let mascara = null; const r = cuerpo.detect(lienzo), p = puntos(r, 1, 1, false), m = r.segmentationMasks?.[0];
    if (m) { mascara = { w: m.width, h: m.height, d: new Float32Array(m.getAsFloat32Array()) }; m.close(); }
    return { p, mascara };
  } finally { await cuerpo.setOptions({ runningMode: 'VIDEO', outputSegmentationMasks: false }); modoCuerpo = 'VIDEO'; }
}

// ---------- Geometría ----------
const ve = (p, u = .5) => p && p[2] >= u, medio = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const angulo = (a, b, c) => { const u = [a[0] - b[0], a[1] - b[1]], v = [c[0] - b[0], c[1] - b[1]]; return Math.acos(Math.max(-1, Math.min(1, (u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v) || 1)))) * 180 / Math.PI; };
export function torso(p) { // centro y tamaño: referencia para todo lo demás
  if (!p) return null; const h = medio(p.hombroL, p.hombroR), c = medio(p.caderaL, p.caderaR);
  return { h, c, t: Math.max(dist(h, c), dist(p.hombroL, p.hombroR) * .9, 1) };
}
const MIEMBROS = [['hombro', 'codo', 1], ['codo', 'mano', 1], ['cadera', 'rodilla', .9], ['rodilla', 'pie', .7]];

// Compara a la persona con la pose. Devuelve { nota 0..1, aviso }.
// `alReves`: la imagen se ve como en un espejo (cámara delantera), así que su derecha está a la derecha de la pantalla.
export function compara(per, obj, { plano = 'entero', alReves = false } = {}) {
  const a = torso(per), b = torso(obj);
  if (!a || !ve(per.hombroL, .4) || !ve(per.hombroR, .4)) return { nota: 0, aviso: 'Ponte donde está la figura', falta: true };
  const LADO = { L: 'izquierda', R: 'derecha' }, espaldas = obj.hombroL[0] < obj.hombroR[0], der = d => (d > 0) === (alReves !== espaldas) ? 'derecha' : 'izquierda';
  // 1. ¿Está en su sitio y a su tamaño?
  const dx = b.h[0] - a.h[0], dy = b.h[1] - a.h[1], tam = a.t / b.t;
  let sitio = 1 - Math.min(1, Math.max(0, Math.hypot(dx, dy) / b.t - .15) / 1.1) * .6 - Math.min(1, Math.max(0, Math.abs(Math.log(tam)) - .14) / .8) * .4;
  // 2. ¿Tiene los brazos y las piernas igual?
  let s = 0, w = 0; const fallos = [];
  for (const l of 'LR') for (const [x, y, peso] of MIEMBROS) {
    if (plano !== 'entero' && (x === 'rodilla' || (plano === 'cerca' && x === 'cadera'))) continue;
    const o1 = obj[x + l], o2 = obj[y + l], p1 = per[x + l], p2 = per[y + l], lo = dist(o1, o2) / b.t;
    if (!ve(p1, .3) || !ve(p2, .3)) continue;
    // La punta del miembro, medida desde su origen y en tamaños de torso, sirve también cuando el brazo va hacia la cámara
    const e = Math.hypot((p2[0] - p1[0]) / a.t - (o2[0] - o1[0]) / b.t, (p2[1] - p1[1]) / a.t - (o2[1] - o1[1]) / b.t) / Math.max(lo, .55), n = 1 - Math.min(1, Math.max(0, e - .16) / .95), k = peso;
    s += n * k; w += k; fallos.push({ m: x, l, n });
  }
  const forma = w ? s / w : 0, nota = Math.max(0, Math.min(1, forma * .78 + sitio * .22));
  // 3. El consejo: lo más gordo primero
  let aviso = '';
  if (tam < .72) aviso = 'Acércate un poco'; else if (tam > 1.4) aviso = 'Aléjate un poco';
  else if (Math.abs(dx) > b.t * .55) aviso = 'Muévete a tu ' + der(dx);
  else {
    const dif = (p, q, t) => [(p[0] - q.h[0]) / t, (p[1] - q.h[1]) / t], cand = [];
    for (const l of 'LR') {
      if (ve(per['mano' + l], .4)) {
        const p = dif(per['mano' + l], a, a.t), o = dif(obj['mano' + l], b, b.t), y = p[1] - o[1], x = Math.abs(p[0]) - Math.abs(o[0]);
        if (y > .38) cand.push([y, `Sube la mano ${LADO[l]}`]); else if (y < -.38) cand.push([-y, `Baja la mano ${LADO[l]}`]);
        if (x > .34) cand.push([x * .9, `Acerca la mano ${LADO[l]} al cuerpo`]); else if (x < -.34) cand.push([-x * .9, `Separa la mano ${LADO[l]}`]);
      }
      if (plano === 'entero' && ve(per['rodilla' + l]) && ve(per['pie' + l])) {
        const g = angulo(per['cadera' + l], per['rodilla' + l], per['pie' + l]) - angulo(obj['cadera' + l], obj['rodilla' + l], obj['pie' + l]);
        if (g > 28) cand.push([g / 70, `Dobla la rodilla ${LADO[l]}`]); else if (g < -28) cand.push([-g / 70, `Estira la pierna ${LADO[l]}`]);
      }
    }
    if (plano === 'entero' && ve(per.pieL) && ve(per.pieR)) { const d = dist(per.pieL, per.pieR) / a.t - dist(obj.pieL, obj.pieR) / b.t; if (d > .42) cand.push([d * .8, 'Junta los pies']); else if (d < -.42) cand.push([-d * .8, 'Separa los pies']); }
    const cara = (p, t) => (p.nariz[0] - (p.orejaL[0] + p.orejaR[0]) / 2) / t, gc = cara(obj, b.t) - cara(per, a.t);
    if (ve(per.nariz) && Math.abs(gc) > .16) cand.push([Math.abs(gc) * 1.6, 'Gira la cara a tu ' + der(gc)]);
    cand.sort((x, y) => y[0] - x[0]); aviso = cand[0]?.[1] || '';
  }
  return { nota, forma, sitio, aviso };
}

// ---------- Guíame: consejos para el que sostiene el móvil ----------
// luz: { todo, persona } de 0 a 255; giro: grados de inclinación lateral del móvil (o null)
export function encuadre(p, w, h, { luz, giro = null, delante = false } = {}) {
  if (giro !== null && Math.abs(giro) > 3.5 && Math.abs(giro) < 40) return { aviso: giro > 0 ? 'Endereza: gira un poco a la izquierda' : 'Endereza: gira un poco a la derecha', ok: false, clave: 'nivel' };
  if (!p || !ve(p.hombroL, .4) || !ve(p.hombroR, .4)) return { aviso: delante ? 'Ponte dentro del cuadro' : 'Busca a la persona', ok: false, clave: 'nadie' };
  if (luz && luz.todo < 48) return { aviso: 'Hay poca luz: busca una ventana o una farola', ok: false, clave: 'oscuro' };
  if (luz && luz.persona < luz.todo - 48 && luz.persona < 95) return { aviso: 'Está a contraluz: cambiad de lado', ok: false, clave: 'contraluz' };
  const t = torso(p), coronilla = Math.min(p.nariz[1], p.orejaL[1], p.orejaR[1]) - t.t * .3, dentro = q => q[2] > .5 && q[1] < h * .985;
  const rod = dentro(p.rodillaL) || dentro(p.rodillaR), pies = Math.max(p.pieL[1], p.pieR[1]) + t.t * .16, hayPies = dentro(p.pieL) || dentro(p.pieR);
  const x = t.h[0] / w;
  if (coronilla < h * .015) return { aviso: 'Sube el móvil: le cortas la cabeza', ok: false, clave: 'cabeza' };
  if (rod && (!hayPies || pies > h * .995)) return { aviso: 'Da un paso atrás: le cortas los pies', ok: false, clave: 'pies' };
  if (hayPies && (pies - coronilla) < h * .42) return { aviso: 'Acércate: sale muy pequeño', ok: false, clave: 'lejos' };
  if (coronilla > h * (hayPies ? .3 : .24)) return { aviso: hayPies ? 'Baja el móvil: sobra aire arriba' : 'Sobra aire arriba: baja un poco el móvil', ok: false, clave: 'aire' };
  if (x < .24 || x > .76) return { aviso: 'Se sale: gira hacia ' + (x < .24 ? 'la izquierda' : 'la derecha'), ok: false, clave: 'lado' };
  if (hayPies && coronilla < h * .05) return { aviso: 'Deja un poco de aire arriba', ok: false, clave: 'justo' };
  return { aviso: 'Así está perfecta', ok: true, clave: 'ok' };
}

export function mideLuz(ctx, w, h, p) { // brillo medio del cuadro y de la cara y el pecho
  const d = ctx.getImageData(0, 0, w, h).data, L = i => d[i] * .299 + d[i + 1] * .587 + d[i + 2] * .114; let s = 0, n = 0, sp = 0, np = 0;
  const t = p && torso(p), c = t && [Math.min(p.nariz[0], t.h[0]) - t.t * .3, p.nariz[1] - t.t * .25, Math.max(p.nariz[0], t.h[0]) + t.t * .3, t.h[1] + t.t * .3];
  for (let y = 0; y < h; y += 6) for (let x = 0; x < w; x += 6) { const l = L((y * w + x) * 4); s += l; n++; if (c && x > c[0] && x < c[2] && y > c[1] && y < c[3]) { sp += l; np++; } }
  return { todo: s / n, persona: np > 4 ? sp / np : s / n };
}

// ---------- Escaneo: qué hay en el sitio ----------
const COSAS = { chair: 'asiento', couch: 'asiento', bench: 'asiento', bed: 'asiento', 'dining table': 'mesa', car: 'coche', motorcycle: 'coche', truck: 'coche', boat: 'paisaje' };
export const NOMBRES = { asiento: 'un asiento', mesa: 'una mesa', coche: 'un coche', pared: 'una pared', paisaje: 'cielo abierto' };
export async function escanea(lienzo, ctx, w, h) {
  const sitios = {}, pon = (k, v) => { if (!sitios[k] || sitios[k].v < v.v) sitios[k] = v; };
  try {
    await preparaObjetos();
    for (const d of objetos.detect(lienzo).detections) { const k = COSAS[d.categories[0].categoryName], b = d.boundingBox; if (k && b.height > h * .09) pon(k, { v: d.categories[0].score, caja: [b.originX / w, b.originY / h, b.width / w, b.height / h] }); }
  } catch (e) { console.warn('Sin detector de objetos', e); }
  for (const [k, v] of Object.entries(escenaBasica(ctx.getImageData(0, 0, w, h).data, w, h))) pon(k, { v });
  return sitios;
}
// Sin modelo: una pared es una zona grande, lisa y vertical a media altura; el cielo, lo claro y liso de arriba del todo
export function escenaBasica(d, w, h) {
  const N = 12, M = 16, g = [], o = {};
  for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) {
    let s = 0, s2 = 0, r = 0, b = 0, n = 0;
    for (let y = j * h / M | 0; y < ((j + 1) * h / M | 0); y += 3) for (let x = i * w / N | 0; x < ((i + 1) * w / N | 0); x += 3) { const k = (y * w + x) * 4, l = d[k] * .3 + d[k + 1] * .59 + d[k + 2] * .11; s += l; s2 += l * l; r += d[k]; b += d[k + 2]; n++; }
    g.push({ l: s / n, v: Math.sqrt(Math.max(0, s2 / n - (s / n) ** 2)), az: (b - r) / n });
  }
  const zona = (a, b) => g.slice(a * N, b * N), parte = (z, f) => z.filter(f).length / z.length;
  const cielo = parte(zona(0, 4), c => c.v < 13 && c.l > 120 && (c.az > 8 || c.l > 205)), liso = parte(zona(3, 11), c => c.v < 11);
  if (cielo > .6 && parte(zona(0, 4), c => c.az > 8) > .35) o.paisaje = .4 + cielo * .3; else if (liso > .42) o.pared = .3 + liso * .4;
  return o;
}
// Ordena las poses para lo que se ha visto
export function sugiere(poses, sitios, { delante = false, favs = [], evita = [], azar = Math.random } = {}) {
  const v = poses.filter(p => delante ? p.cat === 'selfie' : p.cat !== 'selfie' && p.cat !== 'espejo').map(p => {
    const t = (p.sitio || []).filter(s => sitios[s]), pide = (p.sitio || []).length;
    return { p, k: (t.length ? 2 + Math.max(...t.map(s => sitios[s].v)) * 2 : pide ? -3 : .6) + (favs.includes(p.id) ? .5 : 0) - (evita.includes(p.id) ? 3 : 0) + azar() * .9 };
  }).sort((a, b) => b.k - a.k);
  // Que las tres no sean casi iguales
  const s = []; for (const x of v) { if (s.length < 3 && s.filter(y => y.p.cat === x.p.cat).length < 2 || delante) s.push(x); if (s.length === 3) break; }
  return s.map(x => x.p);
}
