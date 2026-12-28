// Lo común a toda la app: ajustes guardados, iconos, avisos y el almacén de fotos.
const CLAVE = 'posa.v1', BASE = { sexo: 'chico', voz: false, auto: true, forma: 'cuerpo', favs: [], vistas: [], rejilla: false };
export const S = (() => { try { return { ...BASE, ...JSON.parse(localStorage.getItem(CLAVE) || '{}') }; } catch (e) { return { ...BASE }; } })();
export const guarda = () => { try { localStorage.setItem(CLAVE, JSON.stringify(S)); } catch (e) {} };

const I = {
  x: '<path d="M6 6l12 12M18 6L6 18"/>', atras: '<path d="M15 5l-7 7 7 7"/>', sig: '<path d="M9 5l7 7-7 7"/>', casa: '<path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z"/>',
  figura: '<circle cx="12" cy="4.6" r="2.1"/><path d="M12 7.5v6M12 9.2l-4.2 2.4 1.9 2.6M12 9.2l4 2.6-2.2 2.2M12 13.5l-2.6 7M12 13.5l3 3.3-.6 3.9"/>',
  camara: '<path d="M4.5 8h3l1.6-2.5h5.8L16.5 8h3A1.5 1.5 0 0 1 21 9.5v8a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5v-8A1.5 1.5 0 0 1 4.5 8z"/><circle cx="12" cy="13.2" r="3.4"/>',
  fotos: '<rect x="3.5" y="6.5" width="14" height="14" rx="2.5"/><path d="M7 3.5h11A2.5 2.5 0 0 1 20.5 6v11M3.8 17l4-3.8 3 2.6 2.4-2 4 3.6"/>',
  ajustes: '<path d="M4 7.5h9M18 7.5h2M4 16.5h2M11 16.5h9"/><circle cx="15.5" cy="7.5" r="2.3"/><circle cx="8.5" cy="16.5" r="2.3"/>',
  rayo: '<path d="M13 3L6 13.5h5L10.5 21 18 10h-5.2z"/>', reloj: '<circle cx="12" cy="13" r="7.5"/><path d="M12 13V9M10 3h4"/>', rejilla: '<path d="M9 4v16M15 4v16M4 9h16M4 15h16"/>',
  voz: '<path d="M5 10v4h3l4.5 3.5v-11L8 10zM16 9.5a3.5 3.5 0 0 1 0 5M18.3 7a7 7 0 0 1 0 10"/>', mudo: '<path d="M5 10v4h3l4.5 3.5v-11L8 10zM16.5 10l4 4M20.5 10l-4 4"/>',
  girar: '<path d="M4 12c0-2 3.6-3.6 8-3.6s8 1.6 8 3.6-3.6 3.6-8 3.6"/><path d="M14.5 13l-2.7 2.6 2.7 2.6"/>', espejar: '<path d="M12 4v16M9 8l-5 8h5zM15 8l5 8h-5z"/>', ojo: '<path d="M3 12s3.3-6 9-6 9 6 9 6-3.3 6-9 6-9-6-9-6z"/><circle cx="12" cy="12" r="2.6"/>',
  reset: '<path d="M5 12a7 7 0 1 0 2.2-5.1L5 9M5 4.5V9h4.5"/>', cambiar: '<path d="M4.5 10A8 8 0 0 1 19 8.5M19.5 14A8 8 0 0 1 5 15.500M19 4.500v4h-4M5 19.500v-4h4"/>',
  chispa: '<path d="M12 4l1.7 5.300L19 11l-5.300 1.700L12 18l-1.700-5.300L5 11l5.300-1.700zM19 16.500v4M17 18.500h4"/>', escaner: '<path d="M4 8.500V6a2 2 0 0 1 2-2h2.500M15.500 4H18a2 2 0 0 1 2 2v2.500M20 15.500V18a2 2 0 0 1-2 2h-2.500M8.500 20H6a2 2 0 0 1-2-2v-2.500M7.500 12h9"/>',
  corazon: '<path d="M12 19.500S4.500 15 4.500 9.700A4 4 0 0 1 12 7.800a4 4 0 0 1 7.500 1.900C19.500 15 12 19.500 12 19.500z"/>', guardar: '<path d="M12 4v11M7.800 11L12 15.200 16.200 11M5 19.500h14"/>', editar: '<path d="M4 7h10M18 7h2M4 12h3M11 12h9M4 17h8M16 17h4"/><circle cx="16" cy="7" r="1.900"/><circle cx="9" cy="12" r="1.900"/><circle cx="14" cy="17" r="1.900"/>',
  borrar: '<path d="M5 7h14M10 7V4.500h4V7M7 7l.8 12.500h8.400L17 7M10.300 10.500v5.500M13.700 10.500v5.500"/>', estrella: '<path d="M12 4.500l2.300 4.800 5.200.7-3.800 3.600.9 5.200-4.600-2.500-4.600 2.500.9-5.200L4.500 10l5.200-.7z"/>', copiar: '<rect x="4" y="5" width="16" height="14" rx="2.500"/><circle cx="9" cy="10" r="1.600"/><path d="M4.500 17l4.700-4 3.200 2.600 2.800-2.300 4.500 3.700"/>', mas: '<path d="M12 5v14M5 12h14"/>',
};
export const ic = (n, t = 22) => `<svg class="ic" width="${t}" height="${t}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[n]}</svg>`;
export const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const mini = (p, sexo = S.sexo) => `poses/${sexo}-${p.id}.webp`;

let tAviso;
export function aviso(t) { let a = $('#aviso'); if (!a) { a = document.createElement('div'); a.id = 'aviso'; a.setAttribute('role', 'status'); document.body.append(a); } a.textContent = t; a.classList.add('ve'); clearTimeout(tAviso); tAviso = setTimeout(() => a.classList.remove('ve'), 2600); }

// Pantallas que tapan todo (cámara, detalle, visor). Cada una sabe limpiarse al cerrar.
export function capa(clase, html, alCerrar) {
  const d = document.createElement('section'); d.className = 'capa ' + clase; d.innerHTML = html; document.body.append(d); document.body.classList.add('tapado');
  requestAnimationFrame(() => d.classList.add('ve'));
  let cerrada = false;
  d.cierra = () => { if (cerrada) return; cerrada = true; alCerrar?.(); d.classList.remove('ve'); setTimeout(() => d.remove(), 260); if ($$('.capa').filter(x => x !== d && x.classList.contains('ve')).length === 0) document.body.classList.remove('tapado'); };
  return d;
}

// ---------- Fotos (IndexedDB del móvil) ----------
let bd;
const abre = () => bd ||= new Promise((ok, no) => { const r = indexedDB.open('posa', 1); r.onupgradeneeded = () => { r.result.createObjectStore('fotos', { keyPath: 'id' }); r.result.createObjectStore('minis', { keyPath: 'id' }); }; r.onsuccess = () => { r.result.onclose = () => bd = null; ok(r.result); }; r.onerror = () => { bd = null; no(r.error); }; });
const tx = async (almacenes, modo, f) => { const b = await abre(); return new Promise((ok, no) => { const t = b.transaction(almacenes, modo); const r = f(t); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error || new Error('No se pudo guardar')); }); };
// Safari pierde a veces los Blob guardados: se guardan los bytes
const aBytes = async b => ({ b: await b.arrayBuffer(), t: b.type }), aBlob = o => new Blob([o.b], { type: o.t });
export const Fotos = {
  async guarda(blob, mini, datos = {}) {
    const id = datos.id || Date.now() + Math.random(), g = await aBytes(blob), m = await aBytes(mini);
    await tx(['fotos', 'minis'], 'readwrite', t => { t.objectStore('fotos').put({ id, ...g }); t.objectStore('minis').put({ ...datos, id, fecha: datos.fecha || Date.now(), ...m }); });
    navigator.storage?.persist?.(); return id;
  },
  async lista() { const l = await tx(['minis'], 'readonly', t => t.objectStore('minis').getAll()); return l.sort((a, b) => b.fecha - a.fecha).map(m => ({ ...m, blob: aBlob(m) })); },
  async lee(id) { const f = await tx(['fotos'], 'readonly', t => t.objectStore('fotos').get(id)); return f && aBlob(f); },
  borra: id => tx(['fotos', 'minis'], 'readwrite', t => { t.objectStore('fotos').delete(id); t.objectStore('minis').delete(id); }),
  async marca(id, x) { const b = await abre(); return new Promise((ok, no) => { const t = b.transaction('minis', 'readwrite'), s = t.objectStore('minis'), r = s.get(id); r.onsuccess = () => r.result && s.put({ ...r.result, ...x }); t.oncomplete = ok; t.onerror = no; }); },
};
export const aJpeg = (c, q = .93) => new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('No se pudo crear la foto')), 'image/jpeg', q));
export function lienzo(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
export function reduce(img, lado) { const w = img.videoWidth || img.width, h = img.videoHeight || img.height, k = Math.min(1, lado / Math.max(w, h)), c = lienzo(Math.round(w * k), Math.round(h * k)); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); return c; }
export async function abreFoto(blob) { // respeta la orientación con la que se hizo
  try { return await createImageBitmap(blob, { imageOrientation: 'from-image' }); } catch (e) {
    const u = URL.createObjectURL(blob); try { const i = new Image(); i.src = u; await i.decode(); return i; } finally { setTimeout(() => URL.revokeObjectURL(u), 5000); }
  }
}
export function pideFoto() { return new Promise(ok => { const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.hidden = true; document.body.append(i); i.onchange = () => { ok(i.files[0] || null); i.remove(); }; i.oncancel = () => { ok(null); i.remove(); }; i.click(); }); }
export async function comparte(blob, nombre = `posa-${Date.now()}.jpg`) {
  const f = new File([blob], nombre, { type: 'image/jpeg' });
  if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return true; } catch (e) { if (e.name === 'AbortError') return false; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nombre; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 20000); return true;
}
