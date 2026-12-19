// Página de inicio = control de la TV, hecha para que cualquiera la use
{
const $ = i => document.getElementById(i);
let ultimo = 0, est = null;

/* ---------- modo directo: la TV abre la página sola (sin transmitir la pestaña) ---------- */
// App de Chromecast "DashCast": abre una página web dentro de la TV. Así la computadora no tiene que transmitir nada.
const APP_TV = '84912283', NS_TV = 'urn:x-cast:com.madmod.dashcast';
let sesion = null, castCtx = null, eco = null;
const D = Object.assign({ m: leer('musica', null)?.url || '', p: 0, s: 8, modo: 'carrusel', mini: false, n: 0, nombre: '', forzar: false }, leer('directo', {}));
function urlTV() {
  const q = new URLSearchParams({ directo: 1, m: D.m || '', p: D.p ? 1 : 0, s: D.s, modo: D.modo, mini: D.mini ? 1 : 0, n: D.n || 0, t: Date.now() });
  return new URL('tv.html?' + q, location.href).href;
}
// Si tocan varios botones seguidos, la TV recibe un solo cambio (no se recarga 5 veces)
let envio = null;
function mandarTV() { guardar('directo', D); clearTimeout(envio); envio = setTimeout(() => enviarTV(0), 900); pintar(); }
function enviarTV(intento) {
  if (!sesion) return;
  clearTimeout(eco);
  sesion.sendMessage(NS_TV, { url: urlTV(), force: !!D.forzar, reload: false, reload_time: 0 }).catch(() => {});
  // La TV contesta con el mismo mensaje; si no contesta (la app todavía estaba abriendo), se manda otra vez
  if (!D.forzar && intento < 3) eco = setTimeout(() => enviarTV(intento + 1), 5000);
  pintar();
}
async function conectar() {
  if (!castCtx) { toast(window.chrome && !/Edg\//.test(navigator.userAgent) ? 'Espere unos segundos y toque otra vez.' : 'Esto funciona solo en Google Chrome. Abra este enlace en Chrome.'); return false; }
  try { await castCtx.requestSession(); } catch (e) {
    if (e !== 'cancel' && e?.code !== 'cancel') toast('No se pudo conectar con la TV. Revise que esté prendida y en el mismo wifi, y toque otra vez.');
    return false;
  }
  return !!sesion;
}
window.__onGCastApiAvailable = ok => {
  if (!ok || !window.cast?.framework) return;
  castCtx = cast.framework.CastContext.getInstance();
  castCtx.setOptions({ receiverApplicationId: APP_TV, autoJoinPolicy: chrome.cast.AutoJoinPolicy.ORIGIN_SCOPED });
  castCtx.addEventListener(cast.framework.CastContextEventType.SESSION_STATE_CHANGED, e => {
    const S = cast.framework.SessionState;
    sesion = castCtx.getCurrentSession();
    if (sesion && (e.sessionState === S.SESSION_STARTED || e.sessionState === S.SESSION_RESUMED)) {
      try { sesion.addMessageListener(NS_TV, () => clearTimeout(eco)); } catch (er) {}
      if (e.sessionState === S.SESSION_STARTED) { mandarTV(); toast('¡Listo! La TV está abriendo los productos y la música.'); }
    }
    if (e.sessionState === S.SESSION_ENDED) { sesion = null; }
    pintar();
  });
  sesion = castCtx.getCurrentSession();
  pintar();
};
// Lo que hace cada botón cuando la TV está conectada directo
function directo(cmd, x) {
  if (cmd === 'poner') { D.m = x.url; D.p = 0; D.n = 0; D.nombre = x.nombre || ''; }
  else if (cmd === 'pausa') D.p = 1;
  else if (cmd === 'seguir') D.p = 0;
  else if (cmd === 'siguiente') { D.n = (D.n || 0) + 1; D.p = 0; }
  else if (cmd === 'vol') { sesion.setVolume?.(Number(x.valor) / 100)?.catch?.(() => {}); D.vol = Number(x.valor); guardar('directo', D); pintar(); return; }
  else if (cmd === 'modo') D.modo = x.valor;
  else if (cmd === 'mini') D.mini = !!x.valor;
  else if (cmd === 'secs') D.s = Number(x.valor);
  else if (cmd === 'recargar') { return; } // la TV lee la hoja sola cada minuto
  else return;
  if (D.forzar) {
    // En la otra manera la TV ya no escucha cambios: se vuelve a abrir la página con los ajustes nuevos
    guardar('directo', D); sesion.endSession(true); sesion = null; conectar(); return;
  }
  mandarTV();
}
const mandar = (cmd, extra = {}) => sesion ? directo(cmd, extra) : canal.postMessage({ cmd, ...extra });
$('dPrender').onclick = async () => {
  if (sesion) { mandarTV(); toast('Mandé la página otra vez a la TV.'); return; }
  await conectar();
};
$('dForzar').onclick = async () => {
  D.forzar = !D.forzar; guardar('directo', D);
  if (!sesion && !(await conectar())) return;
  if (D.forzar) {
    // Abre la página "por encima" en la TV; para cambiar algo luego, hay que volver a prender la TV
    mandarTV(); toast('Probando de otra manera. Si ahora sí suena, déjelo así.');
  } else { sesion.endSession(true); toast('Volví a la forma normal. Toque 📺 Prender la TV.'); }
  pintar();
};
$('dApagar').onclick = () => { if (sesion) { sesion.endSession(true); sesion = null; toast('Quité la página de la TV.'); pintar(); } else toast('La TV no está conectada ahora.'); };

// Estilos de música: cada botón pone una mezcla larga de YouTube y luego siguen canciones parecidas
const ESTILOS = [
  { n: 'Salsa', e: '💃', c: '#e8452c', v: 'pxm6n7KpPEo' },
  { n: 'Reggaetón', e: '🔥', c: '#7b3fe4', v: 'M1hV7xwWvZk' },
  { n: 'Bachata', e: '❤️', c: '#d6336c', v: '4K7iVm3A__g' },
  { n: 'Música cubana', e: '🇨🇺', c: '#1f6fd1', v: '06wszwFwOu0' },
  { n: 'Merengue', e: '🎺', c: '#f08c00', v: 'CQDUtTDEtyo' },
  { n: 'Baladas', e: '🌹', c: '#9c2f5b', v: 'b_TWnLyIO0M' },
  { n: 'Música suave de fondo', e: '☕', c: '#2b8a6e', v: 'fUjbj3sNWuU' },
];
$('estilos').innerHTML = ESTILOS.map((s, i) => `<button class="estilo" data-i="${i}" style="--c:${s.c}"><span>${s.e}</span>${esc(s.n)}</button>`).join('');
$('estilos').onclick = e => {
  const b = e.target.closest('[data-i]'); if (!b) return;
  const s = ESTILOS[b.dataset.i];
  if (!listo()) return;
  mandar('poner', { url: 'https://www.youtube.com/watch?v=' + s.v, nombre: s.n });
  toast('Poniendo ' + s.n + '…');
};

function toast(t) { const e = $('toast'); e.textContent = t; e.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => e.hidden = true, 3500); }
function listo() {
  if (sesion) return true;
  if (castCtx && Date.now() - ultimo > 7000) { toast('Primero toque 📺 Prender la TV, arriba.'); return false; }
  if (Date.now() - ultimo > 7000) { toast('Primero haga el paso 1: abrir la pantalla de la TV'); return false; }
  if (!est?.empezado) { toast('Falta el paso 2: toque EMPEZAR en la pestaña de la TV'); return false; }
  return true;
}

$('abrir').onclick = () => {
  if (Date.now() - ultimo < 7000) { toast('La pantalla de la TV ya está abierta: es la pestaña "📺 TV - no cerrar" de arriba.'); return; }
  window.open('tv.html?v=14', '_blank');
};
$('hoja').href = HOJA_EDITAR;

/* ---------- música ---------- */
$('play').onclick = () => { if (!listo()) return; if (sesion) { mandar(D.p ? 'seguir' : 'pausa'); toast(D.p ? 'Pausado.' : 'Sigue la música.'); } else mandar(est?.sonando ? 'pausa' : 'seguir'); };
$('sig').onclick = () => { if (listo()) { mandar('siguiente'); toast('Cambiando de canción…'); } };
const vol = d => { if (!listo()) return; const ahora = sesion ? Math.round((sesion.getVolume?.() ?? (D.vol ?? 50) / 100) * 100) : Number(est?.vol) || 0; const v = Math.max(0, Math.min(100, ahora + d)); if (sesion) { directo('vol', { valor: v }); $('volv').textContent = v; return; } est.vol = v; $('volv').textContent = v; mandar('vol', { valor: v }); };
$('vmenos').onclick = () => vol(-10);
$('vmas').onclick = () => vol(10);

let recientes = leer('recientes', []);
function pintarRecientes() {
  $('recientes').innerHTML = recientes.length
    ? '<h3>Puestas hace poco</h3>' + recientes.map((r, i) => `<div class="rec"><span>${esc(r.titulo || r.url)}</span><button data-i="${i}">Poner</button></div>`).join('')
    : '';
}
pintarRecientes();
$('recientes').onclick = e => { const b = e.target.closest('[data-i]'); if (b && listo()) { mandar('poner', { url: recientes[b.dataset.i].url }); toast('Poniendo…'); } };
$('f').onsubmit = e => {
  e.preventDefault();
  const url = $('url').value.trim();
  if (!enlaceYT(url)) { toast('Ese enlace no es de YouTube. Cópielo de la barra de arriba de YouTube.'); return; }
  if (!listo()) return;
  mandar('poner', { url });
  recientes = [{ url, titulo: '' }, ...recientes.filter(r => r.url !== url)].slice(0, 6);
  guardar('recientes', recientes); pintarRecientes();
  $('url').value = ''; toast('Poniendo en la TV…');
};

/* ---------- pantalla y productos ---------- */
$('mCar').onclick = () => { if (listo()) mandar('modo', { valor: 'carrusel' }); };
$('mVid').onclick = () => { if (listo()) mandar('modo', { valor: 'video' }); };
$('recargar').onclick = () => { if (listo()) { mandar('recargar'); toast(sesion ? 'Listo. Los cambios salen en la TV en menos de 1 minuto.' : 'Listo. Los cambios salen en la TV en unos segundos.'); } };
$('secs').oninput = e => $('secsv').textContent = e.target.value;
$('secs').onchange = e => { if (listo()) mandar('secs', { valor: e.target.value }); };
function velocidad(d) {
  if (!listo()) return;
  const v = Math.min(30, Math.max(4, Number($('secs').value) + d));
  $('secs').value = v; $('secsv').textContent = v; mandar('secs', { valor: v });
  toast(v <= 4 ? 'Ya está en lo más rápido (4 segundos).' : v >= 30 ? 'Ya está en lo más lento (30 segundos).' : `Listo: cada producto dura ${v} segundos.`);
}
$('velRap').onclick = () => velocidad(-2);
$('velLen').onclick = () => velocidad(2);
$('mini').onchange = e => { if (listo()) mandar('mini', { valor: e.target.checked }); };

/* ---------- estado que manda la TV ---------- */
function paso(id, hecho, texto) { $(id).classList.toggle('hecho', hecho); if (texto !== undefined) $(id + 't').textContent = texto; }
canal.onmessage = ({ data: m }) => {
  if (!m || !m.estado) return;
  est = m.estado; ultimo = Date.now();
  if (m.error) toast(m.error);
  pintar();
};
function pintarDirecto() {
  const de = $('dEstado');
  if (sesion) {
    de.innerHTML = '✅ <b>La TV está conectada directo.</b> Ya puede usar los botones de abajo.';
    $('dPrender').textContent = '📺 Mandar otra vez a la TV';
    $('dForzar').textContent = D.forzar ? '↩️ Volver a la forma normal' : '🔁 La TV se ve pero no suena: probar de otra manera';
    $('atit').textContent = D.m ? (D.p ? 'En pausa' : '♪ ' + (D.nombre || recientes.find(r => r.url === D.m)?.titulo || 'Música de YouTube')) : 'Nada todavía. Escoja un estilo abajo.';
    $('aico').textContent = D.m ? (D.p ? '⏸' : '🎵') : '🔇';
    $('play').textContent = D.p ? '▶️ Seguir' : '⏸ Pausar';
    const v = sesion.getVolume?.(); if (typeof v === 'number') $('volv').textContent = Math.round(v * 100);
    if (document.activeElement !== $('secs')) { $('secs').value = D.s; $('secsv').textContent = D.s; }
    $('mini').checked = !!D.mini;
    $('mCar').classList.toggle('on', D.modo !== 'video');
    $('mVid').classList.toggle('on', D.modo === 'video');
    $('nprod').textContent = 'Los cambios de productos salen en la TV en menos de 1 minuto.';
  } else {
    de.innerHTML = castCtx ? 'Toque el botón. Sale una lista: toque <b>Oficina</b>. Listo.' : 'Preparando… (si no cambia, abra este enlace en Google Chrome)';
    $('dPrender').textContent = '📺 Prender la TV';
  }
}
function pintar() {
  pintarDirecto();
  if (sesion) return;
  const hay = Date.now() - ultimo < 7000;
  if (hay) $('dePestana').open = true;
  paso('p1', hay, hay ? '✅ La pantalla de la TV está abierta.' : 'Se abre en otra pestaña. No la cierre.');
  $('abrir').textContent = hay ? 'Ir a la pantalla de la TV' : 'Abrir la pantalla de la TV';
  paso('p2', hay && est?.empezado, hay && est?.empezado ? '✅ Listo.' : 'Luego vuelva a esta pestaña.');
  const al = $('alerta');
  if (hay && est && est.internet === false) { al.textContent = '⚠️ La computadora no tiene internet. La música y los productos vuelven solos cuando regrese.'; al.hidden = false; }
  else if (hay && est && est.hojaFalla) { al.textContent = '⚠️ La TV no pudo leer la hoja de productos. Revise el internet. Mientras tanto siguen saliendo los productos de antes.'; al.hidden = false; }
  else al.hidden = true;
  if (!hay || !est) { $('atit').textContent = 'Nada todavía. Primero haga los pasos de arriba.'; $('aico').textContent = '🔇'; return; }
  $('atit').textContent = est.titulo || 'Nada todavía. Escoja un estilo abajo.';
  $('aico').textContent = est.sonando ? '🎵' : (est.titulo ? '⏸' : '🔇');
  $('play').textContent = est.sonando ? '⏸ Pausar' : '▶️ Seguir';
  $('volv').textContent = est.vol;
  if (est.titulo && est.url) {
    const r = recientes.find(x => x.url === est.url);
    if (r && r.titulo !== est.titulo) { r.titulo = est.titulo; guardar('recientes', recientes); pintarRecientes(); }
  }
  if (document.activeElement !== $('secs')) { $('secs').value = est.secs; $('secsv').textContent = est.secs; }
  $('mini').checked = !!est.mini;
  $('mCar').classList.toggle('on', est.modo !== 'video');
  $('mVid').classList.toggle('on', est.modo === 'video');
  $('nprod').textContent = `Ahora la TV muestra ${est.productos} producto${est.productos === 1 ? '' : 's'}.`;
}
setInterval(pintar, 2000);
pintar();
mandar('hola');
}

// Botones de copiar en "Preparar esta computadora"
document.querySelectorAll('[data-copiar]').forEach(b => b.onclick = async () => {
  try { await navigator.clipboard.writeText($(b.dataset.copiar).textContent); toast('Copiado. Ahora péguelo donde dice.'); }
  catch (e) { toast('No se pudo copiar. Selecciónelo con el ratón y copie.'); }
});
