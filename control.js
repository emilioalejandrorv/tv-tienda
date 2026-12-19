// Pestaña Control: maneja la música y la pantalla de la pestaña TV
{
const $ = i => document.getElementById(i);
const mandar = (cmd, extra = {}) => canal.postMessage({ cmd, ...extra });
let ultimo = 0, est = null;

function toast(t) { const e = $('toast'); e.textContent = t; e.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => e.hidden = true, 3000); }

$('hoja').href = HOJA_EDITAR;

let recientes = leer('recientes', []);
function pintarRecientes() {
  $('recientes').innerHTML = recientes.length
    ? recientes.map((r, i) => `<div class="rec"><span>${esc(r.titulo || r.url)}</span><button data-i="${i}">Poner</button></div>`).join('')
    : '<p class="hint">Todavía nada.</p>';
}
pintarRecientes();
$('recientes').onclick = e => { const b = e.target.closest('[data-i]'); if (b) { mandar('poner', { url: recientes[b.dataset.i].url }); toast('Poniendo…'); } };

$('f').onsubmit = e => {
  e.preventDefault();
  const url = $('url').value.trim();
  if (!enlaceYT(url)) { toast('Ese enlace no parece de YouTube'); return; }
  mandar('poner', { url });
  recientes = [{ url, titulo: '' }, ...recientes.filter(r => r.url !== url)].slice(0, 8);
  guardar('recientes', recientes); pintarRecientes();
  $('url').value = ''; toast('Poniendo en la TV…');
};
$('play').onclick = () => mandar(est?.sonando ? 'pausa' : 'seguir');
$('sig').onclick = () => mandar('siguiente');
$('ant').onclick = () => mandar('anterior');
$('vol').oninput = e => { $('volv').textContent = e.target.value; mandar('vol', { valor: e.target.value }); };
$('secs').oninput = e => $('secsv').textContent = e.target.value;
$('secs').onchange = e => mandar('secs', { valor: e.target.value });
$('mCar').onclick = () => mandar('modo', { valor: 'carrusel' });
$('mVid').onclick = () => mandar('modo', { valor: 'video' });
$('mini').onchange = e => mandar('mini', { valor: e.target.checked });
$('recargar').onclick = () => { mandar('recargar'); toast('Actualizando productos…'); };

canal.onmessage = ({ data: m }) => {
  if (!m || !m.estado) return;
  est = m.estado; ultimo = Date.now();
  if (m.error) toast(m.error);
  $('conex').textContent = est.empezado ? '✅ Conectado con la pestaña TV' : '⚠️ Pestaña TV abierta, pero falta tocar "Empezar" en ella';
  $('conex').className = 'estado ' + (est.empezado ? 'ok' : 'warn');
  $('sonando').textContent = est.titulo ? (est.sonando ? '♪ Sonando: ' : '⏸ En pausa: ') + est.titulo : 'Nada sonando';
  if (est.titulo && est.url) {
    const r = recientes.find(x => x.url === est.url);
    if (r && r.titulo !== est.titulo) { r.titulo = est.titulo; guardar('recientes', recientes); pintarRecientes(); }
  }
  if (document.activeElement !== $('vol')) { $('vol').value = est.vol; $('volv').textContent = est.vol; }
  if (document.activeElement !== $('secs')) { $('secs').value = est.secs; $('secsv').textContent = est.secs; }
  $('mini').checked = !!est.mini;
  $('mCar').classList.toggle('on', est.modo !== 'video');
  $('mVid').classList.toggle('on', est.modo === 'video');
  $('nprod').textContent = `La TV está mostrando ${est.productos} producto${est.productos === 1 ? '' : 's'}.`;
};
setInterval(() => {
  if (Date.now() - ultimo > 7000) {
    $('conex').textContent = '❌ No encuentro la pestaña TV. Ábrala en este mismo Chrome.';
    $('conex').className = 'estado bad';
  }
}, 2000);
}
