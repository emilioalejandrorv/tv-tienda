// Página de inicio = control de la TV, hecha para que cualquiera la use
{
const $ = i => document.getElementById(i);
const mandar = (cmd, extra = {}) => canal.postMessage({ cmd, ...extra });
let ultimo = 0, est = null;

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
  mandar('poner', { url: 'https://www.youtube.com/watch?v=' + s.v });
  toast('Poniendo ' + s.n + '…');
};

function toast(t) { const e = $('toast'); e.textContent = t; e.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => e.hidden = true, 3500); }
function listo() {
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
$('play').onclick = () => { if (listo()) mandar(est?.sonando ? 'pausa' : 'seguir'); };
$('sig').onclick = () => { if (listo()) { mandar('siguiente'); toast('Cambiando de canción…'); } };
const vol = d => { if (!listo()) return; const v = Math.max(0, Math.min(100, (Number(est?.vol) || 0) + d)); est.vol = v; $('volv').textContent = v; mandar('vol', { valor: v }); };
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
$('recargar').onclick = () => { if (listo()) { mandar('recargar'); toast('Listo. Los cambios salen en la TV en unos segundos.'); } };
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
function pintar() {
  const hay = Date.now() - ultimo < 7000;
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
