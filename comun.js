// Cosas que usan las dos pestañas (TV y Control)

// Hoja de Google con los productos (compartida "cualquiera con el enlace puede ver")
const HOJA_ID = '1tpnN7j1CGNlWqP4yRmdIz8sNsefySSeP6PddNcnxkDQ';
const HOJA_CSV = `https://docs.google.com/spreadsheets/d/${HOJA_ID}/gviz/tq?tqx=out:csv`;
const HOJA_EDITAR = `https://docs.google.com/spreadsheets/d/${HOJA_ID}/edit`;

// Canal para que la pestaña Control le hable a la pestaña TV (misma PC, mismo Chrome)
const canal = new BroadcastChannel('tv-tienda');

const guardar = (k, v) => { try { localStorage.setItem('tv-' + k, JSON.stringify(v)); } catch (e) {} };
const leer = (k, def) => { try { const v = localStorage.getItem('tv-' + k); return v === null ? def : JSON.parse(v); } catch (e) { return def; } };

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Lee CSV con comillas
function csv(texto) {
  const filas = []; let fila = [], campo = '', q = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (q) { if (c === '"') { if (texto[i + 1] === '"') { campo += '"'; i++; } else q = false; } else campo += c; }
    else if (c === '"') q = true;
    else if (c === ',') { fila.push(campo); campo = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && texto[i + 1] === '\n') i++; fila.push(campo); filas.push(fila); fila = []; campo = ''; }
    else campo += c;
  }
  if (campo !== '' || fila.length) { fila.push(campo); filas.push(fila); }
  return filas;
}

async function cargarProductos() {
  const r = await fetch(HOJA_CSV + '&t=' + Date.now(), { cache: 'no-store' });
  if (!r.ok) throw new Error('hoja ' + r.status);
  const filas = csv(await r.text());
  if (filas.length && /mostrar/i.test(filas[0][0] || '')) filas.shift();
  return filas
    .map(f => ({ mostrar: (f[0] || '').trim(), nombre: (f[1] || '').trim(), precio: (f[2] || '').trim(), antes: (f[3] || '').trim(), etiqueta: (f[4] || '').trim(), nota: (f[5] || '').trim(), foto: (f[6] || '').trim() }))
    .filter(p => p.nombre && !/^no$/i.test(p.mostrar));
}

const dinero = v => {
  const n = Number(String(v).replace(/[$,\s]/g, ''));
  return v && isFinite(n) ? '$' + n.toLocaleString('en-US', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }) : esc(v);
};

// Saca el video o la lista de un enlace de YouTube
function enlaceYT(url) {
  url = String(url || '').trim();
  let v = null, list = null;
  try {
    const u = new URL(url);
    if (/youtu\.be$/.test(u.hostname)) v = u.pathname.slice(1).split('/')[0];
    else {
      v = u.searchParams.get('v');
      list = u.searchParams.get('list');
      const m = u.pathname.match(/\/(shorts|embed|live)\/([\w-]{6,})/);
      if (!v && m) v = m[2];
    }
  } catch (e) {
    if (/^[\w-]{11}$/.test(url)) v = url;
  }
  if (v && !/^[\w-]{6,}$/.test(v)) v = null;
  if (list && !/^[\w-]{6,}$/.test(list)) list = null;
  return (v || list) ? { v, list } : null;
}

// Pide a la computadora que no apague la pantalla ni se duerma mientras esta pestaña está a la vista
let candado = null;
async function prenderPantalla() {
  try {
    if (!('wakeLock' in navigator) || document.visibilityState !== 'visible' || (candado && !candado.released)) return;
    candado = await navigator.wakeLock.request('screen');
  } catch (e) {}
}
document.addEventListener('visibilitychange', prenderPantalla);
addEventListener('pointerdown', prenderPantalla);
prenderPantalla();

// Programita de Google que guarda los productos (se llena al instalarlo)
const API = 'https://script.google.com/macros/s/AKfycbxh15ZRRIM5CD9mfsCjg6wCM-7Zcb4z7iuIidXkeS8_X76CSezQW01mZO-eO29m88viOw/exec';

// Línea en vivo por internet entre el Control y la TV (servicio gratis ntfy.sh).
// En el modo directo la TV está en el Vizio, no en esta computadora, así que los mensajes van por aquí.
const NUBE = 'https://ntfy.sh/';
const nubeValida = c => /^tvtienda-[a-z0-9]{12,40}$/.test(c || '');
function nubeMandar(tema, obj) {
  return fetch(NUBE + tema, { method: 'POST', body: JSON.stringify(obj) }).then(r => r.ok).catch(() => false);
}
function nubeEscuchar(tema, fn, desde) {
  if (!window.EventSource) return null;
  const es = new EventSource(NUBE + tema + '/sse' + (desde ? '?since=' + desde : ''));
  es.onmessage = e => { try { const d = JSON.parse(e.data); if (d.event === 'message') fn(JSON.parse(d.message)); } catch (er) {} };
  return es;
}
