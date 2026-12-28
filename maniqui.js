// Maniquí 3D: carga el cuerpo, lo coloca en una pose y lo pinta (macizo o solo el contorno).
// Ejes: +x izquierda del maniquí, +y arriba, +z hacia donde mira. Medidas en metros del cuerpo «chico».
import * as T from './vendor/three.js';
const SALTO = String.fromCharCode(10); // salto de línea para los sombreadores

const V = (x, y, z) => new T.Vector3(x, y, z), rad = g => g * Math.PI / 180;
const eul = (a = [0, 0, 0]) => new T.Quaternion().setFromEuler(new T.Euler(rad(a[0]), rad(a[1]), rad(a[2]), 'YXZ'));
const vec = a => V(a[0], a[1], a[2]);
// Giro que lleva el par (a0,b0) al par (a,b): a manda, b orienta
function base(a, b) { const x = a.clone().normalize(), z = x.clone().cross(b).normalize(), y = z.clone().cross(x); return new T.Matrix4().makeBasis(x, y, z); }
function gira(a0, b0, a, b) { return new T.Quaternion().setFromRotationMatrix(base(a, b).multiply(base(a0, b0).transpose())); }

let datos = null;
export async function cargarCuerpos(raiz = 'cuerpo/') {
  if (datos) return datos;
  const pide = async f => { const r = await fetch(raiz + f); if (!r.ok) throw new Error('No se pudo cargar ' + f); return r; };
  const [c, cb, a] = await Promise.all([pide('comun.json').then(r => r.json()), ...['comun.bin', 'chica.bin'].map(f => pide(f).then(r => r.arrayBuffer()))]);
  const nt = c.t * 3, nv = c.v * 4;
  const pos = b => { const e = new Int16Array(b), f = new Float32Array(e.length); for (let i = 0; i < e.length; i++) f[i] = e[i] / 16000; return f; };
  return datos = { c, tri: new Uint16Array(cb, 0, nt), hi: new Uint8Array(cb, nt * 2, nv), hw: new Uint8Array(cb, nt * 2 + nv, nv), pos: { chica: pos(a) } };
}

export class Maniqui {
  constructor(sexo = 'chica') {
    const d = datos, h = d.c.huesos[sexo];
    this.sexo = sexo; this.n = {}; h.forEach((x, i) => this.n[x[0]] = i);
    this.rest = h.map(x => V(x[2], x[3], x[4])); this.padre = h.map(x => x[1]);
    this.esc = (this.rest[this.n.thighL].y - this.rest[this.n.footL].y) / .861;
    this.cab = d.c.cabeza[sexo];
    const g = new T.BufferGeometry();
    g.setIndex(new T.BufferAttribute(d.tri, 1));
    g.setAttribute('position', new T.BufferAttribute(d.pos[sexo], 3));
    g.setAttribute('skinIndex', new T.BufferAttribute(d.hi, 4));
    g.setAttribute('skinWeight', new T.BufferAttribute(d.hw, 4, true));
    g.computeVertexNormals();
    this.huesos = h.map(() => new T.Bone());
    h.forEach((x, i) => { if (x[1] >= 0) { this.huesos[x[1]].add(this.huesos[i]); this.huesos[i].position.copy(this.rest[i]).sub(this.rest[x[1]]); } else this.huesos[i].position.copy(this.rest[i]); });
    this.raiz = new T.Group(); this.raiz.add(this.huesos[0]); this.raiz.updateMatrixWorld(true);
    this.esq = new T.Skeleton(this.huesos);
    this.mat = this.tela();
    this.malla = new T.SkinnedMesh(g, this.mat); this.malla.frustumCulled = false; this.malla.bind(this.esq, new T.Matrix4());
    this.raiz.add(this.malla);
    this.cosas = new T.Group(); this.raiz.add(this.cosas);
    this.peina();
    this.sitios();
    this.manoRef = {};
    for (const s of 'LR') {
      const m = this.r('hand' + s), f = vec(d.c.dedo[sexo][s]).sub(m), ind = this.r('f21' + s), men = this.r('f51' + s);
      const n = f.clone().cross(ind.clone().sub(men)).normalize(); if (n.x * (s === 'L' ? 1 : -1) > 0) n.negate();
      this.manoRef[s] = { f: f.normalize(), n };
    }
  }
  // Camiseta y pantalón: se pintan en el sombreador según la posición en reposo, con el borde nítido
  tela() {
    const h = this.r('armL'), c = this.r('foreL'), m = new T.MeshStandardMaterial({ color: 0xffffff, roughness: .7, metalness: 0 });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, { uH: { value: h }, uD: { value: c.clone().sub(h).normalize() }, uM: { value: h.distanceTo(c) * .74 }, uCin: { value: this.r('hips').y + .05 }, uCue: { value: this.r('neck').y - .028 }, uTob: { value: this.r('footL').y + .028 } });
      s.vertexShader = `varying vec3 vRep;${SALTO}${s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>' + SALTO + 'vRep = position;')}`;
      s.fragmentShader = `varying vec3 vRep; uniform vec3 uH, uD; uniform float uM, uCin, uCue, uTob; ` + SALTO + s.fragmentShader.replace('#include <color_fragment>', `
        vec3 q = vec3(abs(vRep.x), vRep.yz); float f = .0015, br = dot(q - uH, uD), brazo = step(.02, br) * step(uH.x * .8, q.x) * step(min(length(q - uH - uD * br) - .085, uH.x * 1.22 - q.x), 0.);
        float cami = smoothstep(uCin - f, uCin + f, q.y) * (1. - smoothstep(uCue - f, uCue + f, q.y - .32 * q.x + .55 * max(0., q.z - .03) * step(q.x, .12)));
        cami = mix(cami, 1. - smoothstep(uM - f, uM + f, br), brazo);
        float pant = (1. - smoothstep(uCin - f, uCin + f, q.y)) * smoothstep(uTob - f, uTob + f, q.y) * step(q.x, uH.x * 1.45);
        diffuseColor.rgb = mix(mix(vec3(.80, .69, .56), vec3(.60, .47, .355), cami * (1. - pant)), vec3(.225, .16, .118), pant);`);
    };
    return m;
  }
  // Pelo recogido en un moño bajo, pegado al hueso de la cabeza
  peina() {
    const [cx, cy, cz, rx, ry, rz] = this.cab, h = this.r('head'), g = new T.Group(), m = new T.MeshStandardMaterial({ color: 0x4a3325, roughness: .8, side: T.DoubleSide }), N = 40, M = 18, p = [], t = [], inc = rad(-52);
    for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) {
      const f = 2 * Math.PI * i / N, a = j / M * rad(98 + 8 * Math.cos(2 * f)), x = Math.sin(a) * Math.sin(f), y0 = Math.cos(a), z0 = Math.sin(a) * Math.cos(f); // casquete echado hacia atrás
      const y = y0 * Math.cos(inc) - z0 * Math.sin(inc), z = y0 * Math.sin(inc) + z0 * Math.cos(inc), b = Math.max(0, -y), k = 1 - .34 * b ** 1.5, e = 1.065 - .06 * (j / M) ** 6;
      p.push(x * k * rx * e, y * ry * e, (z * k + (z > 0 ? .13 : .3) * b) * rz * e);
    }
    for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + N + 1; t.push(a, b, a + 1, a + 1, b, b + 1); }
    const casco = new T.BufferGeometry(); casco.setAttribute('position', new T.BufferAttribute(new Float32Array(p), 3)); casco.setIndex(t); casco.computeVertexNormals();
    const mono = new T.Mesh(new T.SphereGeometry(rx * .52, 24, 18), m); mono.position.set(0, -ry * .02, -rz * 1.32); mono.scale.set(1.12, .95, .85);
    g.add(new T.Mesh(casco, m), mono); g.position.set(cx - h.x, cy - h.y, cz - h.z); this.huesos[this.n.head].add(g); this.peinado = g;
  }
  r(n) { return this.rest[this.n[n]].clone(); }
  // Puntos de la piel donde se apoyan las manos: se buscan una vez en el cuerpo en reposo
  sitios() {
    const p = datos.pos[this.sexo], hi = datos.hi, N = this.n, tronco = ['hips', 'spine1', 'spine2', 'chest', 'neck', 'thighL', 'thighR'].map(x => N[x]);
    const busca = (o, d, hs) => {
      const D = vec(d).normalize(), q = V(); let mejor = -1, mv = -9;
      for (let i = 0; i < p.length / 3; i++) {
        if (!hs.includes(hi[i * 4])) continue;
        q.set(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]).sub(o); const a = q.dot(D); if (a < 0) continue;
        const v = a - Math.sqrt(Math.max(0, q.lengthSq() - a * a)) * 6; if (v > mv) { mv = v; mejor = i; }
      }
      return mejor;
    };
    const y = n => this.r(n).y, S = this.S = {};
    for (const s of 'LR') {
      const k = s === 'L' ? 1 : -1, th = this.r('thigh' + s), sh = this.r('shin' + s);
      S['cintura' + s] = busca(V(0, y('spine1') + .01, 0), [k, 0, 0], tronco);
      S['cadera' + s] = busca(V(0, y('hips') + .035, 0), [k, 0, .1], tronco);
      S['bolsillo' + s] = busca(V(k * .05, y('hips') - .005, 0), [k * .85, 0, .55], tronco);
      S['pecho' + s] = busca(V(k * .07, y('chest') + .13, 0), [0, 0, 1], tronco);
      S['rodilla' + s] = busca(sh.clone().add(V(0, .03, 0)), [0, 0, 1], [N['thigh' + s], N['shin' + s]]);
      S['muslo' + s] = busca(th.clone().lerp(sh, .62), [0, 0, 1], [N['thigh' + s]]);
    }
    S.vientre = busca(V(0, y('spine1') + .02, 0), [0, 0, 1], tronco); S.pecho = busca(V(0, y('chest') + .14, 0), [0, 0, 1], tronco);
    S.nuca = busca(V(0, y('neck') + .045, 0), [0, 0, -1], [N.neck, N.chest]);
  }
  piel(i) { // posición de un punto de la piel con los huesos ya colocados
    const p = datos.pos[this.sexo], q = V(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]), o = V();
    for (let k = 0; k < 4; k++) { const w = datos.hw[i * 4 + k] / 255; if (!w) continue; const b = datos.hi[i * 4 + k]; o.addScaledVector(q.clone().sub(this.rest[b]).applyQuaternion(this.Q[b]).add(this.P[b]), w); }
    return o;
  }
  pon(n, q, pos) { // giro absoluto de un hueso
    const i = this.n[n], p = this.padre[i];
    this.Q[i] = q; this.P[i] = pos || this.rest[i].clone().sub(this.rest[p]).applyQuaternion(this.Q[p]).add(this.P[p]);
  }
  q(n) { return this.Q[this.n[n]]; }
  p(n) { return this.P[this.n[n]]; }
  // Dos huesos hasta un objetivo; polo = hacia dónde apunta el codo o la rodilla
  dos(a, b, c, meta, polo, eje0) {
    const A0 = this.r(a), B0 = this.r(b), u0 = B0.clone().sub(A0), f0 = this.r(c).sub(B0), l1 = u0.length(), l2 = f0.length();
    const ia = this.n[a], ip = this.padre[ia], A = this.rest[ia].clone().sub(this.rest[ip]).applyQuaternion(this.Q[ip]).add(this.P[ip]);
    const d = meta.clone().sub(A), L = Math.min(Math.max(d.length(), Math.abs(l1 - l2) + .02), (l1 + l2) * .9985); d.normalize();
    let e = polo.clone().addScaledVector(d, -polo.dot(d)); if (e.lengthSq() < 1e-5) e = V(0, 0, 1).cross(d); e.normalize();
    const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), y = Math.sqrt(Math.max(0, l1 * l1 - x * x));
    const B = A.clone().addScaledVector(d, x).addScaledVector(e, y), C = A.clone().addScaledVector(d, L), n = e.clone().cross(d).normalize();
    this.pon(a, gira(u0, eje0, B.clone().sub(A), n), A); this.pon(b, gira(f0, eje0, C.clone().sub(B), n), B);
  }
  pose(p) {
    this.Q = []; this.P = []; const k3 = v => vec(v).multiplyScalar(this.esc);
    this.pon('hips', eul(p.r), k3(p.h || [0, .93, 0]));
    const s = p.s || [0, 0, 0], c = p.c || [0, 0, 0], par = (n, pa, a, f) => this.pon(n, this.q(pa).clone().multiply(eul(a.map(x => x * f))));
    par('spine1', 'hips', s, .3); par('spine2', 'spine1', s, .35); par('chest', 'spine2', s, .35); par('neck', 'chest', c, .4); par('head', 'neck', c, .6);
    for (const l of 'LR') {
      const z = l === 'L' ? 1 : -1, a = p['p' + l] || { a: [z * .1, .075, 0] };
      this.dos('thigh' + l, 'shin' + l, 'foot' + l, k3(a.a), vec(a.k || [z * .12, 0, 1]), V(1, 0, 0));
      const q = eul([a.f?.[1] || 0, (a.f?.[0] ?? z * 12) + z * 6, a.f?.[2] || 0]);
      this.pon('foot' + l, q); this.pon('toe' + l, q.clone().multiply(eul([a.t || 0, 0, 0])));
    }
    for (const l of 'LR') for (const n of ['clav', 'arm', 'fore', 'twist', 'hand']) this.pon(n + l, this.q('chest').clone()); // provisional: la piel del pecho depende de ellos
    for (const l of /^(codo|mano)R/.test(p.mL?.en || '') ? 'RL' : 'LR') this.brazo(l, p['m' + l] || {});
    // A los huesos, que guardan giros locales
    this.huesos.forEach((b, i) => { const pa = this.padre[i]; if (pa < 0) { b.quaternion.copy(this.Q[i]); b.position.copy(this.P[i]); } else b.quaternion.copy(this.Q[pa]).invert().multiply(this.Q[i]); });
    this.objetos(p);
    this.raiz.rotation.y = rad(p.g || 0); this.raiz.updateMatrixWorld(true);
    return this;
  }
  brazo(l, m) {
    const z = l === 'L' ? 1 : -1, E = this.esc;
    const f = vec(m.f || [z * .05, -1, .12]).normalize(), n = vec(m.n || [-z, 0, 0]).normalize(); n.addScaledVector(f, -n.dot(f)).normalize();
    const pecho = this.q('chest'), hb = this.rest[this.n['arm' + l]].clone().sub(this.rest[this.n.chest]).applyQuaternion(pecho).add(this.p('chest'));
    const libre = !m.en, largo = this.r('arm' + l).distanceTo(this.r('fore' + l)) + this.r('fore' + l).distanceTo(this.r('hand' + l));
    let meta;
    if (libre) meta = hb.clone().addScaledVector(vec(m.v || [z * .13, -1, .06]).normalize(), largo * (m.a ?? .985));
    else {
      if (m.en === 'cabeza') { const [cx, cy, cz, rx, ry, rz] = this.cab, d = vec(m.d).normalize(); meta = this.enCabeza(V(cx + d.x * rx, cy + d.y * ry, cz + d.z * rz)); }
      else if (/^(codo|mano|pie)[LR]$/.test(m.en)) meta = this.p({ c: 'fore', m: 'hand', p: 'foot' }[m.en[0]] + m.en.slice(-1)).clone();
      else meta = this.piel(this.S[m.en]);
      if (m.o) meta.addScaledVector(vec(m.o), E);
      meta.addScaledVector(f, -(m.l ?? .075) * E).addScaledVector(n, -(m.e ?? .022) * E);
    }
    // La clavícula acompaña al brazo cuando sube o cruza
    const alto = Math.max(0, Math.min(1, (meta.y - hb.y) / (largo * .9) + .15)), cruza = Math.max(0, -z * (meta.x - hb.x) / largo);
    this.pon('clav' + l, pecho.clone().multiply(eul([0, -z * cruza * 14, z * alto * 24])));
    const u0 = this.r('fore' + l).sub(this.r('arm' + l)), f0 = this.r('hand' + l).sub(this.r('fore' + l));
    this.dos('arm' + l, 'fore' + l, 'hand' + l, meta, vec(m.k || [z * .35, 0, -1]), u0.cross(f0.clone()).normalize());
    const R = this.manoRef[l], qf = this.q('fore' + l), qm = m.f || m.n || !libre ? gira(R.f, R.n, f, n) : qf.clone();
    // El antebrazo se lleva la mitad de la torsión de la muñeca
    const loc = qf.clone().invert().multiply(qm), ej = f0.normalize(), pr = ej.x * loc.x + ej.y * loc.y + ej.z * loc.z, tw = new T.Quaternion(ej.x * pr, ej.y * pr, ej.z * pr, loc.w).normalize();
    this.pon('twist' + l, qf.clone().multiply(new T.Quaternion().slerp(tw, .5)));
    this.pon('hand' + l, qm);
    const eD = R.f.clone().cross(R.n).normalize(); // eje que cierra los dedos hacia la palma
    for (let d = 1; d <= 5; d++) for (let k = 1; k <= 3; k++) {
      const cu = m.paz ? (d === 2 || d === 3 ? 0 : 1.05) : m.c ?? .35, pa = k === 1 ? 'hand' + l : `f${d}${k - 1}${l}`, amp = d === 1 ? [6, 22, 30][k - 1] * cu : [52, 78, 48][k - 1] * cu * (.82 + d * .06);
      this.pon(`f${d}${k}${l}`, this.q(pa).clone().multiply(new T.Quaternion()
        .setFromAxisAngle(eD, rad(amp))).multiply(m.paz && k === 1 && (d === 2 || d === 3) ? new T.Quaternion().setFromAxisAngle(R.n, rad((d === 2 ? 1 : -1) * z * 11)) : new T.Quaternion()));
    }
  }
  enCabeza(p) { return p.sub(this.r('head')).applyQuaternion(this.q('head')).add(this.p('head')); }
  objetos(p) {
    const G = this.cosas, E = this.esc; G.clear();
    const mat = (c, r = .9) => new T.MeshStandardMaterial({ color: c, roughness: r });
    for (const o of p.o || []) {
      let m;
      if (o.t === 'caja') { m = new T.Mesh(new T.BoxGeometry(...o.m.map(x => x * E)), mat(o.c || 0xd3c4ae)); m.position.copy(vec(o.p).multiplyScalar(E)); }
      else {
        m = o.t === 'movil' ? new T.Mesh(new T.BoxGeometry(.072, .15, .009), mat(0x2b211a, .4)) : new T.Mesh(new T.CylinderGeometry(.04, .031, .11, 24), mat(0x6b4a33));
        const R = this.manoRef[o.s], q = this.q('hand' + o.s), f = R.f.clone().applyQuaternion(q), n = R.n.clone().applyQuaternion(q);
        m.position.copy(this.p('hand' + o.s)).addScaledVector(f, .095 * E).addScaledVector(n, (o.t === 'movil' ? .03 : .052) * E);
        if (o.t === 'movil') { m.position.addScaledVector(f, .02); m.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(f.clone().cross(n).normalize(), f, n)); }
      }
      if (o.t === 'bolso') { // cuelga de la mano
        m.geometry = new T.BoxGeometry(.1, .2, .3); const asa = new T.Mesh(new T.TorusGeometry(.085, .007, 8, 28, Math.PI), m.material); asa.rotation.y = Math.PI / 2; asa.position.y = .095; m.add(asa);
        const q = this.q('hand' + o.s), f = this.manoRef[o.s].f.clone().applyQuaternion(q), n = this.manoRef[o.s].n.clone().applyQuaternion(q); m.position.copy(this.p('hand' + o.s)).addScaledVector(f, .085 * E).addScaledVector(n, .02).add(V(0, -.175, 0));
      }
      G.add(m);
    }
  }
  // Articulaciones en el mundo, con los nombres que usa el detector de cuerpo (vision.js)
  puntos() {
    const M = this.raiz.matrixWorld, g = n => this.p(n).clone().applyMatrix4(M), [cx, cy, cz, rx, , rz] = this.cab, c = (x, z) => this.enCabeza(V(cx + x, cy, cz + z)).applyMatrix4(M);
    const o = { nariz: c(0, rz), orejaL: c(rx, 0), orejaR: c(-rx, 0) };
    for (const [a, b] of [['hombro', 'arm'], ['codo', 'fore'], ['mano', 'hand'], ['cadera', 'thigh'], ['rodilla', 'shin'], ['pie', 'foot']]) for (const l of 'LR') o[a + l] = g(b + l);
    return o;
  }
  caja() { // límites de la figura colocada (con muestreo de la piel)
    const b = new T.Box3(), M = this.raiz.matrixWorld; for (let i = 0; i < datos.c.v; i += 5) b.expandByPoint(this.piel(i).applyMatrix4(M)); return b;
  }
}

// Escenario: un lienzo transparente con luz suave
export class Escena {
  constructor(lienzo, { nitidez = Math.min(devicePixelRatio || 1, 2), guarda = false } = {}) {
    this.r = new T.WebGLRenderer({ canvas: lienzo, alpha: true, antialias: true, stencil: true, preserveDrawingBuffer: guarda });
    this.r.setPixelRatio(nitidez); this.r.setClearColor(0, 0);
    this.e = new T.Scene(); this.c = new T.PerspectiveCamera(26, 1, .1, 60);
    const sol = new T.DirectionalLight(0xffffff, 2.1), rim = new T.DirectionalLight(0xffe9cc, .8);
    sol.position.set(-2.2, 3.4, 3.2); rim.position.set(3, 2, -2.5); this.e.add(new T.HemisphereLight(0xfffaf2, 0xa08a72, 1.75), sol, rim);
    // Contorno: la figura marca la plantilla sin pintarse y una copia algo más gorda se pinta solo por fuera
    this.sil = new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false, stencilWrite: true, stencilRef: 1, stencilFunc: T.AlwaysStencilFunc, stencilZPass: T.ReplaceStencilOp, stencilZFail: T.ReplaceStencilOp });
    this.bor = new T.MeshBasicMaterial({ color: 0xfffaf0, side: T.DoubleSide, depthTest: false, transparent: true, stencilWrite: true, stencilRef: 1, stencilFunc: T.NotEqualStencilFunc });
    this.grosor = { value: .012 };
    this.bor.onBeforeCompile = s => { s.uniforms.g = this.grosor; s.vertexShader = 'uniform float g;' + SALTO + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>' + SALTO + 'transformed += normal * g;'); };
  }
  tam(w, h) { this.w = w; this.h = h; this.r.setSize(w, h, false); this.c.aspect = w / h; this.c.updateProjectionMatrix(); }
  pon(m) { if (this.m === m) return; if (this.m) { this.e.remove(this.m.raiz); this.copia?.removeFromParent(); this.copia = null; } this.m = m; this.e.add(m.raiz); }
  modo(modo) { // 'cuerpo' o 'contorno'
    const m = this.m;
    if (modo === 'contorno') {
      if (!this.copia) { const b = this.copia = new T.SkinnedMesh(m.malla.geometry, this.bor); b.bind(m.esq, new T.Matrix4()); b.frustumCulled = false; b.renderOrder = 5; m.raiz.add(b); }
      m.peinado.visible = false; m.malla.material = this.sil; this.copia.visible = true;
    } else { m.peinado.visible = true; m.malla.material = m.mat; if (this.copia) this.copia.visible = false; }
  }
  encuadra(caja, { margen = 1.12, alto = null, elev = 6 } = {}) { // cámara de frente que mete la caja entera (o solo los `alto` metros de arriba)
    const c = caja.getCenter(V()), s = caja.getSize(V()), t = Math.tan(rad(this.c.fov / 2));
    if (alto && alto < s.y) { c.y = caja.max.y - alto / 2 + .03; s.y = alto; s.x = Math.min(s.x, alto * this.c.aspect * .92); }
    const d = Math.max(s.y * margen / (2 * t), s.x * margen / (2 * t * this.c.aspect)) + s.z / 2;
    this.c.position.set(c.x, c.y + d * Math.sin(rad(elev)), c.z + d * Math.cos(rad(elev))); this.c.lookAt(c); this.c.updateMatrixWorld();
    this.grosor.value = d * .0024;
  }
  pinta() { this.r.render(this.e, this.c); }
  aPantalla(v) { const p = v.clone().project(this.c); return [(p.x + 1) / 2 * this.w, (1 - p.y) / 2 * this.h]; }
  suelta() { this.r.dispose(); this.r.forceContextLoss(); }
}
