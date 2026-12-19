// Página de inicio = control de la TV, hecha para que cualquiera la use
{
const $ = i => document.getElementById(i);
let ultimo = 0, est = null;

/* ---------- modo directo: la TV abre la página sola (sin transmitir la pestaña) ---------- */
// App de Chromecast "DashCast": abre una página web dentro de la TV. Así la computadora no tiene que transmitir nada.
const APP_TV = '84912283', NS_TV = 'urn:x-cast:com.madmod.dashcast';
let sesion = null, castCtx = null, eco = null, envio = null, reabrir = false;
const D = Object.assign({ m: leer('musica', null)?.url || '', p: 0, s: 8, modo: 'carrusel', mini: false, nombre: '', forzar: false }, leer('directo', {}));
delete D.n;

// Canal privado de esta tienda en la línea en vivo (se inventa una sola vez y se guarda)
let CANAL = leer('canalNube', '');
if (!nubeValida(CANAL)) { CANAL = 'tvtienda-' + Array.from(crypto.getRandomValues(new Uint8Array(12)), b => (b % 36).toString(36)).join(''); guardar('canalNube', CANAL); }
// Lo que la TV dice de sí misma (qué suena, si tiene internet…) y los cambios que esperan confirmación
const tv = { est: null, visto: 0 }, pend = {};
const abierto = Date.now();
// La TV solo habla cuando contesta un botón; si contestó hace poco, lo que dijo todavía sirve
const tvViva = () => Date.now() - tv.visto < 15 * 60000;
nubeEscuchar(CANAL + '-est', m => {
  if ((m.t || 0) < abierto - 60000) return; // algo viejo, no sirve
  tv.est = m; tv.visto = Date.now();
  if (typeof m.pausado === 'boolean' && !Object.keys(pend).length) { D.p = m.pausado ? 1 : 0; guardar('directo', D); }
  if (m.ack && pend[m.ack]) { clearTimeout(pend[m.ack]); delete pend[m.ack]; }
  if (m.error && (m.t || 0) > abierto) toast(m.error);
  pintar();
});
// Pregunta a la TV qué está sonando (cuesta 2 mensajes; solo al conectar)
function preguntar(espera) { clearTimeout(preguntar.t); preguntar.t = setTimeout(() => { if (sesion) nubeMandar(CANAL + '-cmd', { cmd: 'hola', id: 'hola' }, 80); }, espera); }

function urlTV(n = 0) {
  const q = new URLSearchParams({ directo: 1, c: CANAL, m: D.m || '', p: D.p ? 1 : 0, s: D.s, modo: D.modo, mini: D.mini ? 1 : 0, t: Date.now() });
  if (n) q.set('n', n);
  return new URL('tv.html?' + q, location.href).href;
}
// Abre (o vuelve a abrir) la página en la TV. Si tocan varios botones seguidos, la TV recibe un solo envío.
function mandarTV(n = 0) {
  guardar('directo', D); clearTimeout(envio); clearTimeout(eco);
  const url = urlTV(n);
  envio = setTimeout(() => enviarTV(url, 0), 700);
  preguntar(20000);
  pintar();
}
function enviarTV(url, intento) {
  if (!sesion) return;
  sesion.sendMessage(NS_TV, { url, force: !!D.forzar, reload: false, reload_time: 0 }).catch(() => {});
  // La app de la TV contesta con el mismo mensaje; si no contesta (todavía estaba abriendo), se manda el MISMO enlace otra vez
  if (!D.forzar && intento < 3) eco = setTimeout(() => enviarTV(url, intento + 1), 5000);
}
async function conectar() {
  if (!castCtx) { toast(window.chrome && !/Edg\//.test(navigator.userAgent) ? 'Espere unos segundos y toque otra vez.' : 'Esto funciona solo en Google Chrome. Abra este enlace en Chrome.'); return false; }
  $('dPrender').classList.remove('late');
  try { await castCtx.requestSession(); } catch (e) {
    if (e !== 'cancel' && e?.code !== 'cancel') toast('No se pudo conectar con la TV. Revise que esté prendida y en el mismo wifi, y toque 📺 Prender la TV otra vez.');
    return false;
  }
  return true;
}
window.__onGCastApiAvailable = ok => {
  if (!ok || !window.cast?.framework) return;
  castCtx = cast.framework.CastContext.getInstance();
  castCtx.setOptions({ receiverApplicationId: APP_TV, autoJoinPolicy: chrome.cast.AutoJoinPolicy.ORIGIN_SCOPED });
  const S = cast.framework.SessionState;
  castCtx.addEventListener(cast.framework.CastContextEventType.SESSION_STATE_CHANGED, e => {
    if (e.sessionState === S.SESSION_STARTED || e.sessionState === S.SESSION_RESUMED) {
      sesion = castCtx.getCurrentSession();
      try { sesion.addMessageListener(NS_TV, () => clearTimeout(eco)); } catch (er) {}
      if (e.sessionState === S.SESSION_STARTED) { mandarTV(); toast('¡Listo! La TV está abriendo los productos y la música.'); }
      else preguntar(1500);
    } else if (e.sessionState === S.SESSION_ENDED || e.sessionState === S.SESSION_START_FAILED) {
      sesion = null; clearTimeout(eco); clearTimeout(envio);
      // Chrome no deja abrir la lista de TVs sin que la persona toque: se le pide tocar otra vez
      if (reabrir && e.sessionState === S.SESSION_ENDED) { reabrir = false; toast('Ahora toque otra vez 📺 Prender la TV y escoja Oficina.'); $('dPrender').classList.add('late'); }
      else if (e.sessionState === S.SESSION_START_FAILED) toast('La TV no abrió la página. Toque 📺 Prender la TV otra vez.');
    }
    pintar();
  });
  sesion = castCtx.getCurrentSession() || null;
  pintar();
};
// Cerrar la app en la TV y abrirla de nuevo (para la "otra manera", donde la TV ya no oye a la app)
function reabrirTV() { if (!sesion) { conectar(); return; } reabrir = true; sesion.endSession(true); }

// Lo que hace cada botón cuando la TV está conectada directo
function directo(cmd, x) {
  if (cmd === 'poner') { D.m = x.url; D.p = 0; D.nombre = x.nombre || ''; }
  else if (cmd === 'pausa') D.p = 1;
  else if (cmd === 'seguir' || cmd === 'siguiente') D.p = 0;
  else if (cmd === 'vol') { sesion.setVolume?.(Number(x.valor) / 100)?.catch?.(() => {}); D.vol = Number(x.valor); guardar('directo', D); pintar(); return; }
  else if (cmd === 'modo') D.modo = x.valor;
  else if (cmd === 'mini') D.mini = !!x.valor;
  else if (cmd === 'secs') D.s = Number(x.valor);
  else if (cmd !== 'recargar') return;
  guardar('directo', D);
  // Primero por la línea en vivo (la música no se corta). Si la TV no contesta en 7 segundos, plan B.
  const id = Math.random().toString(36).slice(2, 10);
  const falla = () => { if (!pend[id]) return; clearTimeout(pend[id]); delete pend[id]; tv.visto = 0; if (cmd !== 'recargar') plan(cmd); pintar(); };
  pend[id] = setTimeout(falla, 7000);
  nubeMandar(CANAL + '-cmd', { cmd, ...x, id }, 80).then(ok => { if (!ok) falla(); });
  pintar();
}
// Plan B si la TV no contestó en vivo: volver a abrir la página en la TV con los ajustes nuevos
function plan(cmd) {
  if (D.forzar) { toast('La TV no contestó. Toque 📺 Prender la TV para mandarle el cambio.'); return; }
  mandarTV(cmd === 'siguiente' ? 1 + Math.floor(Math.random() * 15) : 0);
}
const mandar = (cmd, extra = {}) => sesion ? directo(cmd, extra) : canal.postMessage({ cmd, ...extra });
$('dPrender').onclick = () => {
  if (!sesion) { conectar(); return; }
  if (D.forzar) { reabrirTV(); return; }
  mandarTV(); toast('Mandé la página otra vez a la TV.');
};
$('dForzar').onclick = () => {
  D.forzar = !D.forzar; guardar('directo', D);
  if (D.forzar) {
    if (sesion) mandarTV(); else conectar();
    toast('Probando de otra manera. Si ahora sí suena, déjelo así.');
  } else { reabrirTV(); toast('Volviendo a la forma normal…'); }
  pintar();
};
$('dApagar').onclick = () => { if (sesion) { reabrir = false; sesion.endSession(true); sesion = null; toast('Quité la página de la TV.'); pintar(); } else toast('La TV no está conectada ahora.'); };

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
$('play').onclick = () => {
  if (!listo()) return;
  if (sesion) { const suena = !D.p; mandar(suena ? 'pausa' : 'seguir'); toast(suena ? 'Pausando…' : 'Sigue la música…'); }
  else mandar(est?.sonando ? 'pausa' : 'seguir');
};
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
  $('dForzar').textContent = D.forzar ? '↩️ Volver a la forma normal' : '🔁 La TV se ve pero no suena: probar de otra manera';
  if (!sesion) {
    de.innerHTML = castCtx ? 'Toque el botón. Sale una lista: toque <b>Oficina</b>. Listo.' : 'Preparando… (si no cambia, abra este enlace en Google Chrome)';
    $('dPrender').textContent = '📺 Prender la TV';
    return;
  }
  const viva = tvViva(), e = tv.est || {};
  $('dPrender').textContent = '📺 Mandar otra vez a la TV';
  de.innerHTML = viva ? '✅ <b>La TV está conectada directo</b> y contestando. Ya puede usar los botones de abajo.'
    : '✅ <b>Conectado a la TV.</b> Esperando que la TV conteste… (si en 1 minuto no sale nada en la TV, toque el botón otra vez)';
  if (viva) {
    $('atit').textContent = e.titulo ? (e.sonando ? '♪ ' : '⏸ ') + e.titulo : (D.m ? 'Cargando la música…' : 'Nada todavía. Escoja un estilo abajo.');
    $('aico').textContent = e.sonando ? '🎵' : (e.titulo ? '⏸' : '🔇');
    $('play').textContent = D.p ? '▶️ Seguir' : '⏸ Pausar';
    $('nprod').textContent = `Ahora la TV muestra ${e.productos} producto${e.productos === 1 ? '' : 's'}.`;
  } else {
    $('atit').textContent = D.m ? (D.p ? 'Mandé pausa a la TV' : 'Mandado a la TV: ' + (D.nombre || recientes.find(r => r.url === D.m)?.titulo || 'música de YouTube')) : 'Nada todavía. Escoja un estilo abajo.';
    $('aico').textContent = D.m ? (D.p ? '⏸' : '📡') : '🔇';
    $('play').textContent = D.p ? '▶️ Seguir' : '⏸ Pausar';
    $('nprod').textContent = 'Los cambios de productos salen en la TV en menos de 1 minuto.';
  }
  const al = $('alerta');
  if (viva && e.internet === false) { al.textContent = '⚠️ La TV no tiene internet. La música y los productos vuelven solos cuando regrese.'; al.hidden = false; }
  else if (viva && e.hojaFalla) { al.textContent = '⚠️ La TV no pudo leer la hoja de productos. Mientras tanto siguen saliendo los productos de antes.'; al.hidden = false; }
  else if (!al.classList.contains('fijo')) al.hidden = true;
  const v = sesion.getVolume?.(); if (typeof v === 'number') $('volv').textContent = Math.round(v * 100);
  if (document.activeElement !== $('secs')) { $('secs').value = D.s; $('secsv').textContent = D.s; }
  $('mini').checked = !!D.mini;
  $('mCar').classList.toggle('on', D.modo !== 'video');
  $('mVid').classList.toggle('on', D.modo === 'video');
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
  else if (!al.classList.contains('fijo')) al.hidden = true;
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
// Botones de copiar en "Preparar esta computadora"
document.querySelectorAll('[data-copiar]').forEach(b => b.onclick = async () => {
  try { await navigator.clipboard.writeText($(b.dataset.copiar).textContent); toast('Copiado. Ahora péguelo donde dice.'); }
  catch (e) { toast('No se pudo copiar. Selecciónelo con el ratón y copie.'); }
});
// El editor de productos usa esto para que la TV lea los cambios ya (por la pestaña o por la línea en vivo)
window.tvRecargar = () => mandar('recargar');
// Si no es Google Chrome, "Prender la TV" no puede funcionar: se avisa claro
setTimeout(() => {
  if (castCtx) return;
  const al = $('alerta');
  al.innerHTML = '⚠️ Para mandar a la TV, abra esta página en <b>Google Chrome</b> (no en Safari ni Edge). <button type="button" id="copiarLink">📋 Copiar el enlace</button>';
  al.hidden = false; al.classList.add('fijo');
  $('copiarLink').onclick = async () => { try { await navigator.clipboard.writeText(location.href); toast('Copiado. Abra Chrome y péguelo arriba.'); } catch (e) { toast('Copie el enlace de arriba y péguelo en Chrome.'); } };
}, 8000);
}
