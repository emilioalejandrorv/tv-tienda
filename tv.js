// Pestaña TV: carrusel de productos + reproductor de YouTube
{
const $ = i => document.getElementById(i);
let productos = [], idx = 0, timer = null, empezado = false, hojaFalla = false;
let ajustes = leer('ajustes', { secs: 8, modo: 'carrusel', mini: true, vol: 60 });
let musica = leer('musica', null); // {url}
let player = null, ytListo = false;
// Modo directo: la propia TV (Oficina) abre esta página sola; la computadora solo manda el enlace con los ajustes.
const P = new URLSearchParams(location.search);
const DIRECTO = P.get('directo') === '1';
let pausado = false, saltarA = 0;
if (DIRECTO) {
  ajustes = { secs: Math.min(30, Math.max(4, Number(P.get('s')) || 8)), modo: P.get('modo') === 'video' ? 'video' : 'carrusel', mini: P.get('mini') === '1', vol: 100 };
  musica = enlaceYT(P.get('m')) ? { url: P.get('m') } : null;
  pausado = P.get('p') === '1';
  saltarA = Math.max(0, parseInt(P.get('n'), 10) || 0);
  document.body.classList.add('directo');
}

/* ---------- carrusel ---------- */
// El carrusel pasa con animaciones de CSS, no con temporizadores: así Chrome no lo frena aunque la pestaña quede detrás
function pintar() {
  $('msg').hidden = productos.length > 0;
  const n = productos.length, T = Math.max(3, Number(ajustes.secs) || 8), tot = n * T;
  const f = Math.min(0.9 / tot * 100, 100 / n / 3), u = 100 / n;
  $('anim').textContent = n > 1
    ? `@keyframes ciclo{0%{opacity:0}${f}%{opacity:1}${u}%{opacity:1}${u + f}%{opacity:0}100%{opacity:0}}@keyframes punto{0%,${u}%{background:#f26a1b}${u + 0.01}%,100%{background:#444a50}}`
    : '';
  const anim = (k, i) => n > 1 ? ` style="animation:${k} ${tot}s linear ${i * T}s infinite both"` : '';
  $('slides').innerHTML = productos.map((p, i) => `<div class="slide${n === 1 ? ' solo' : ''}${/^https:\/\//.test(p.foto) ? '' : ' sinfoto'}"${anim('ciclo', i)}>
    <div class="pic">${/^https:\/\//.test(p.foto) ? `<img src="${esc(p.foto)}" alt="" onerror="this.closest('.slide').classList.add('sinfoto')">` : ''}</div>
    <div class="info">${p.etiqueta ? `<span class="badge">${esc(p.etiqueta)}</span>` : ''}
      <h2 class="name">${esc(p.nombre)}</h2>
      <div class="price" style="--n:${Math.max(4, String(p.precio).replace(/[^\d]/g, '').length + 3)}">${dinero(p.precio)}${p.antes ? `<span class="old">Antes ${dinero(p.antes)}</span>` : ''}</div>
      ${p.nota ? `<div class="note">${esc(p.nota)}</div>` : ''}</div></div>`).join('');
  $('dots').innerHTML = n > 1 && n <= 12 ? productos.map((p, i) => `<i${anim('punto', i)}></i>`).join('') : '';
  const pr = $('prog');
  pr.style.animation = 'none'; void pr.offsetWidth;
  pr.style.animation = n > 1 ? `barra ${T}s linear infinite` : 'none';
}
async function actualizar() {
  try {
    const nuevos = await cargarProductos();
    hojaFalla = false;
    if (JSON.stringify(nuevos) !== JSON.stringify(productos)) { productos = nuevos; pintar(); }
    if (!productos.length) $('msg').textContent = 'No hay productos marcados para mostrar en la hoja.';
  } catch (e) {
    hojaFalla = true;
    if (!productos.length) $('msg').textContent = 'No se pudo leer la hoja de productos. Revise el internet.';
  }
  avisar();
}
actualizar();
setInterval(actualizar, 60000);

/* ---------- modo y mini reproductor ---------- */
function aplicarModo() {
  document.body.classList.toggle('video', ajustes.modo === 'video');
  document.body.classList.toggle('sinmini', !ajustes.mini);
}
aplicarModo();

/* ---------- YouTube ---------- */
window.onYouTubeIframeAPIReady = () => {
  player = new YT.Player('player', {
    width: '100%', height: '100%',
    playerVars: { autoplay: 0, controls: 0, rel: 0, playsinline: 1, modestbranding: 1 },
    events: {
      onReady: () => {
        ytListo = true; window.tvPlayer = player; player.setVolume(ajustes.vol);
        if (empezado && musica && !pausado) poner(musica.url);
        // Botones que llegaron mientras el reproductor cargaba
        cola.splice(0).forEach(m => { comando(m); if (m.id) setTimeout(() => reportar(m.id), 1500); });
        avisar();
      },
      onStateChange: e => {
        if (e.data === YT.PlayerState.PLAYING && saltarA) {
          // "Otra canción" en modo directo: brinca a otra canción de la lista
          const pl = player.getPlaylist?.();
          if (pl && pl.length > 1) { const i = saltarA % pl.length || 1; saltarA = 0; if (i !== player.getPlaylistIndex()) { player.playVideoAt(i); return; } }
        }
        if (e.data === YT.PlayerState.PLAYING && saltar) {
          // El Mix a veces empieza con la misma canción que ya sonó: la saltamos
          const id = player.getVideoData?.()?.video_id;
          if (id === saltar) player.nextVideo();
          saltar = null;
        }
        if (e.data === YT.PlayerState.ENDED) {
          const pl = player.getPlaylist?.();
          if (!pl || !pl.length) { if (esMix) nuevoMix(); else player.playVideo(); }       // terminó tu canción: siguen las recomendadas
          else if (esMix && player.getPlaylistIndex() >= pl.length - 1) nuevoMix();       // se acabó el Mix: sigue con más
        }
        avisar();
      },
      onError: () => {
        const pl = player.getPlaylist?.();
        if (pl && pl.length) { if (esMix && player.getPlaylistIndex() >= pl.length - 1) nuevoMix(); else player.nextVideo(); avisar('Una canción no se pudo poner; pasé a la siguiente.'); }
        else if (esMix) { nuevoMix(); avisar('Esa canción no se deja poner fuera de YouTube. Puse canciones parecidas.'); }
        else avisar('Ese video no se puede poner fuera de YouTube. Pruebe otro.');
      }
    }
  });
};
function cargarYT() {
  if (window.YT || document.getElementById('ytapi')) return;
  const s = document.createElement('script'); s.id = 'ytapi'; s.src = 'https://www.youtube.com/iframe_api';
  document.head.appendChild(s);
}
cargarYT();

function poner(url) {
  quiere = true;
  const y = enlaceYT(url);
  if (!y) { avisar('Ese enlace no parece de YouTube.'); return; }
  musica = { url }; guardar('musica', musica); pausado = false;
  if (!ytListo) return;
  clearTimeout(revisar); saltar = null;
  if (DIRECTO && saltarA && y.v && !y.list) {
    // Otra canción: Mix de YouTube a partir de la escogida, y se brinca a una del medio
    esMix = true;
    player.loadPlaylist({ listType: 'playlist', list: 'RD' + y.v, index: 0 });
    player.setLoop?.(false);
    revisar = setTimeout(() => { const pl = player.getPlaylist?.(); if (!pl || !pl.length) { saltarA = 0; player.loadVideoById(y.v); } }, 8000);
  } else if (y.list) {
    // Una lista que la persona escogió (o un Mix de YouTube)
    esMix = /^RD/.test(y.list);
    player.loadPlaylist({ listType: 'playlist', list: y.list, index: 0 });
    player.setLoop?.(!esMix);
  } else {
    // Una sola canción: suena primero esa, y al terminar siguen las recomendadas (Mix de YouTube)
    esMix = true;
    player.loadVideoById(y.v);
  }
  player.setVolume(ajustes.vol);
}
let esMix = false, revisar = null, saltar = null, quiere = false, fallas = 0;
// Vigilante: si la música debía sonar y se cayó (por ejemplo se fue el internet), la vuelve a poner sola
function vigilar() {
  if (apagada || !empezado || !quiere || !musica || !ytListo) { fallas = 0; return; }
  const st = player.getPlayerState();
  if (st === YT.PlayerState.PLAYING || st === YT.PlayerState.BUFFERING) { fallas = 0; return; }
  fallas++;
  if (fallas === 1) player.playVideo();
  else if (fallas >= 2) { fallas = 0; poner(musica.url); }
}
setInterval(vigilar, 30000);
addEventListener('online', () => setTimeout(() => { fallas = 1; vigilar(); actualizar(); }, 3000));
// Arranca un Mix de YouTube a partir de la canción actual, para que la música nunca pare
function nuevoMix() {
  const id = player.getVideoData?.()?.video_id;
  if (!id) { player.playVideoAt?.(0); return; }
  saltar = id;
  player.loadPlaylist({ listType: 'playlist', list: 'RD' + id, index: 0 });
  player.setLoop?.(false);
  clearTimeout(revisar);
  revisar = setTimeout(() => {
    const pl = player.getPlaylist?.();
    if (!pl || !pl.length) { esMix = false; saltar = null; player.loadVideoById(id); } // si YouTube no da Mix, se repite la canción
  }, 8000);
}

/* ---------- mensajes con la pestaña Control ---------- */
let apagada = false;
function avisar(error) {
  if (apagada) return;
  let titulo = '', sonando = false;
  try { if (ytListo) { titulo = player.getVideoData()?.title || ''; sonando = player.getPlayerState() === YT.PlayerState.PLAYING; } } catch (e) {}
  $('now').textContent = sonando && titulo ? '♪ ' + titulo : '';
  if (error) reportar(null, error);
  canal.postMessage({ estado: { titulo, sonando, empezado, productos: productos.length, hojaFalla, internet: navigator.onLine, ...ajustes, url: musica?.url || '' }, error });
}
// Si ya hay otra pantalla de TV abierta, esta nueva se apaga (la vieja es la que está en el Vizio)
// En modo directo es al revés: cada vez que la computadora manda un cambio, la TV abre una página nueva y la vieja se apaga.
const miId = Date.now() + Math.random();
canal.postMessage(DIRECTO ? { tvNueva: miId } : { tvHola: miId });
function apagar() {
  apagada = true; clearTimeout(timer);
  try { if (DIRECTO) player?.destroy(); else player?.pauseVideo(); } catch (e) {}
  try { oido?.close(); } catch (e) {}
  $('start').hidden = true;
  if (!DIRECTO) $('dup').hidden = false;
}
canal.onmessage = ({ data: m }) => {
  if (m && m.tvNueva && m.tvNueva !== miId) { if (DIRECTO && !apagada) apagar(); return; }
  if (m && m.tvHola && m.tvHola !== miId && !apagada) { canal.postMessage({ tvYaEsta: m.tvHola }); return; }
  if (m && m.tvYaEsta === miId) { apagar(); return; }
  if (apagada || !m || !m.cmd) return;
  comando(m);
};
// Hace lo que pide el Control (por esta computadora, o por la línea en vivo si la TV está en modo directo)
const cola = [];
function comando(m) {
  // Si el reproductor todavía no está listo, el botón espera (y la TV contesta cuando lo haga)
  if (!ytListo && /^(pausa|seguir|siguiente|anterior)$/.test(m.cmd)) { cola.push(m); return false; }
  if (m.cmd === 'hola') return true;
  if (m.cmd === 'poner') poner(m.url);
  else if (m.cmd === 'pausa' && ytListo) { quiere = false; pausado = true; player.pauseVideo(); }
  else if (m.cmd === 'seguir' && ytListo) { quiere = true; pausado = false; if (player.getPlayerState() === -1 && musica) poner(musica.url); else player.playVideo(); }
  else if (m.cmd === 'siguiente' && ytListo) { quiere = true; pausado = false; const pl = player.getPlaylist?.(); if ((!pl || !pl.length || player.getPlaylistIndex() >= pl.length - 1) && esMix) nuevoMix(); else player.nextVideo(); }
  else if (m.cmd === 'anterior' && ytListo) { quiere = true; pausado = false; player.previousVideo(); }
  else if (m.cmd === 'vol') { ajustes.vol = Number(m.valor); if (ytListo) player.setVolume(ajustes.vol); }
  else if (m.cmd === 'modo') { ajustes.modo = m.valor; aplicarModo(); }
  else if (m.cmd === 'mini') { ajustes.mini = !!m.valor; aplicarModo(); }
  else if (m.cmd === 'secs') { ajustes.secs = Number(m.valor); pintar(); }
  else if (m.cmd === 'recargar') actualizar();
  guardar('ajustes', ajustes);
  recordar();
  setTimeout(avisar, 600);
  return true;
}
// En modo directo la dirección de la página guarda cómo está todo, así si la TV se recarga sola sigue igual
function recordar() {
  if (!DIRECTO) return;
  try {
    const q = new URLSearchParams(location.search);
    q.set('m', musica?.url || ''); q.set('p', pausado ? 1 : 0); q.set('s', ajustes.secs); q.set('modo', ajustes.modo); q.set('mini', ajustes.mini ? 1 : 0); q.delete('n');
    history.replaceState(null, '', '?' + q);
  } catch (e) {}
}
setInterval(avisar, 3000);

/* ---------- línea en vivo (modo directo) ---------- */
// El Control manda los cambios por internet y la TV contesta qué está sonando, sin recargar la página.
const CN = DIRECTO && nubeValida(P.get('c')) ? P.get('c') : '';
let oido = null, ultError = 0;
// Para gastar poco: la TV solo habla cuando contesta un botón, o cuando hay un problema (máximo 1 por minuto)
function reportar(ack, error) {
  if (!CN || apagada) return;
  if (!ack && (!error || Date.now() - ultError < 60000)) return;
  if (!ack) ultError = Date.now();
  let titulo = '', sonando = false;
  try { if (ytListo) { titulo = player.getVideoData()?.title || ''; sonando = player.getPlayerState() === YT.PlayerState.PLAYING; } } catch (e) {}
  nubeMandar(CN + '-est', { titulo, sonando, pausado, productos: productos.length, hojaFalla, internet: navigator.onLine, t: Date.now(), ack, error }, 150);
}
if (CN) {
  oido = nubeEscuchar(CN + '-cmd', m => {
    if (apagada || !m || !m.cmd) return;
    // Contesta cuando ya hizo el cambio (si el reproductor estaba cargando, contesta luego)
    if (comando(m)) setTimeout(() => reportar(m.id), m.cmd === 'poner' || m.cmd === 'siguiente' ? 3000 : 800);
  });
}

/* ---------- empezar ---------- */
if (DIRECTO) {
  // La TV no tiene ratón: empieza sola
  $('start').hidden = true; empezado = true; quiere = !pausado;
  // Una vez al día (4 de la mañana) se refresca sola para que la TV no se ponga lenta con las horas
  const desde = Date.now();
  setInterval(() => { if (new Date().getHours() === 4 && Date.now() - desde > 2 * 3600e3 && !apagada) location.reload(); }, 10 * 60e3);
}
$('go').onclick = async () => {
  $('start').hidden = true; empezado = true; window.tvEmpezada = true;
  prenderPantalla();
  if (ytListo && musica) poner(musica.url);
  avisar();
};

}

// Hora y fecha en la barra de abajo
{
  const hora = () => { const d = new Date(); document.getElementById('hora').textContent = d.toLocaleTimeString('es-US', { hour: 'numeric', minute: '2-digit' }) + ' · ' + d.toLocaleDateString('es-US', { weekday: 'long', day: 'numeric', month: 'long' }); };
  hora(); setInterval(hora, 10000);
}

// Si alguien va a cerrar o recargar la pestaña de la TV, Chrome pregunta antes (cerrarla corta la transmisión)
addEventListener('beforeunload', e => { if (window.tvEmpezada && !new URLSearchParams(location.search).has('directo')) { e.preventDefault(); e.returnValue = ''; } });
