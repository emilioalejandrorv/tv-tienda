// Editor fácil de productos (guarda en la hoja de Google por medio del programita de Emilio, con PIN)
{
const $ = i => document.getElementById(i);
let lista = [], editando = null, etiqueta = '', fotoUrl = '', subiendo = false;
const ETIQUETAS = ['', 'Oferta', 'Nuevo', 'Más vendido', 'Últimos'];

function aviso(t) { const e = $('toast'); e.textContent = t; e.hidden = false; clearTimeout(aviso.t); aviso.t = setTimeout(() => e.hidden = true, 3500); }

async function api(datos) {
  const r = await fetch(API, { method: 'POST', body: JSON.stringify({ pin: leer('pin', ''), ...datos }) });
  const j = await r.json();
  if (!j.ok && j.error === 'pin') { guardar('pin', ''); throw new Error('pin'); }
  if (!j.ok && j.error === 'cambio') throw new Error('cambio');
  if (!j.ok) throw new Error('falla');
  return j;
}

async function cargar() {
  try {
    const r = await fetch(API + '?t=' + Date.now()); const j = await r.json();
    lista = j.productos || [];
    pintar();
  } catch (e) { $('plist').innerHTML = '<p class="hint">No pude cargar los productos. Revise el internet y toque 🔄.</p>'; }
}

function pintar() {
  $('plist').innerHTML = lista.length ? lista.map((p, i) => {
    const visible = !/^no$/i.test(p.mostrar);
    return `<div class="pcard${visible ? '' : ' oculto'}">
      <div class="pfoto">${/^https:\/\//.test(p.foto) ? `<img src="${esc(p.foto)}" alt="" loading="lazy">` : '<span>Sin foto</span>'}</div>
      <div class="pdatos"><b>${esc(p.nombre)}</b><span class="pprecio">${dinero(p.precio)}${p.antes ? ` <s>${dinero(p.antes)}</s>` : ''}</span>
        <span class="pestado">${visible ? '✅ Se ve en la TV' : '🙈 Escondido'}</span></div>
      <div class="pbotones">
        <button data-a="editar" data-i="${i}">✏️ Cambiar</button>
        <button data-a="ver" data-i="${i}">${visible ? '🙈 Esconder' : '👁 Mostrar'}</button>
        <button data-a="borrar" data-i="${i}" class="rojo">🗑 Borrar</button>
      </div></div>`;
  }).join('') : '<p class="hint">Todavía no hay productos. Toque "Agregar producto".</p>';
}

// PIN: se pide una vez en cada computadora o celular
function pedirPin() {
  return new Promise(res => {
    if (leer('pin', '')) return res(true);
    $('pinIn').value = ''; $('pinErr').hidden = true; $('pinBox').hidden = false; $('pinIn').focus();
    $('pinOk').onclick = async () => {
      guardar('pin', $('pinIn').value.trim());
      try { await api({ accion: 'probar' }); $('pinBox').hidden = true; res(true); }
      catch (e) { $('pinErr').hidden = false; }
    };
    $('pinNo').onclick = () => { $('pinBox').hidden = true; res(false); };
  });
}

function abrir(p) {
  editando = p;
  $('eTitulo').textContent = p ? 'Cambiar producto' : 'Producto nuevo';
  $('eNombre').value = p?.nombre || ''; $('ePrecio').value = (p?.precio || '').replace(/[$,]/g, '');
  $('eAntes').value = (p?.antes || '').replace(/[$,]/g, ''); $('eNota').value = p?.nota || '';
  $('eMostrar').checked = !p || !/^no$/i.test(p.mostrar);
  etiqueta = p?.etiqueta || ''; fotoUrl = p?.foto || ''; $('eFotoUrl').value = '';
  pintarEtiquetas(); pintarFoto();
  $('editor').hidden = false; $('eNombre').focus();
}
function pintarEtiquetas() {
  const extra = etiqueta && !ETIQUETAS.includes(etiqueta) ? [etiqueta] : [];
  $('eEtiq').innerHTML = [...ETIQUETAS, ...extra].map(t => `<button type="button" class="chip${t === etiqueta ? ' on' : ''}" data-t="${esc(t)}">${t ? esc(t) : 'Ninguna'}</button>`).join('');
}
function pintarFoto() {
  $('eFoto').innerHTML = /^https:\/\//.test(fotoUrl) ? `<img src="${esc(fotoUrl)}" alt="">` : '<span>Sin foto</span>';
}

// Achica la foto antes de subirla, para que suba rápido
async function achicar(archivo) {
  const img = await createImageBitmap(archivo);
  const k = Math.min(1, 1000 / Math.max(img.width, img.height));
  const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.85).split(',')[1];
}

$('eArchivo').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  subiendo = true; $('eFoto').innerHTML = '<span>Subiendo foto…</span>';
  try { const j = await api({ accion: 'foto', imagen: await achicar(f) }); fotoUrl = j.url; pintarFoto(); }
  catch (err) { aviso('No se pudo subir la foto. Pruebe otra vez.'); pintarFoto(); }
  subiendo = false;
};
$('eFotoUrl').oninput = e => { const v = e.target.value.trim(); if (/^https:\/\//.test(v)) { fotoUrl = v; pintarFoto(); } };
$('eQuitarFoto').onclick = () => { fotoUrl = ''; pintarFoto(); };
$('eEtiq').onclick = e => { const b = e.target.closest('[data-t]'); if (b) { etiqueta = b.dataset.t; pintarEtiquetas(); } };
$('eCancelar').onclick = () => { $('editor').hidden = true; };

$('eForm').onsubmit = async e => {
  e.preventDefault();
  if (subiendo) { aviso('Espere a que termine de subir la foto.'); return; }
  const nombre = $('eNombre').value.trim(), precio = $('ePrecio').value.trim().replace(/[$,\s]/g, '');
  if (!nombre) { aviso('Falta el nombre del producto.'); $('eNombre').focus(); return; }
  if (!precio || !isFinite(Number(precio))) { aviso('Ponga el precio solo con números. Ejemplo: 499'); $('ePrecio').focus(); return; }
  const antes = $('eAntes').value.trim().replace(/[$,\s]/g, '');
  const datos = { nombre, precio, antes: isFinite(Number(antes)) ? antes : '', etiqueta, nota: $('eNota').value.trim(), foto: fotoUrl, mostrar: $('eMostrar').checked ? 'SI' : 'NO' };
  $('eGuardar').disabled = true; $('eGuardar').textContent = 'Guardando…';
  try {
    await api({ accion: 'guardar', fila: editando?.fila || 0, nombreAntes: editando?.nombre, datos });
    $('editor').hidden = true; aviso('✅ Guardado. Sale en la TV en unos segundos.');
    canal.postMessage({ cmd: 'recargar' }); cargar();
  } catch (err) { aviso(err.message === 'cambio' ? 'Alguien cambió la lista. Vuelva a intentarlo.' : 'No se pudo guardar. Revise el internet.'); cargar(); }
  $('eGuardar').disabled = false; $('eGuardar').textContent = '💾 Guardar';
};

$('plist').onclick = async e => {
  const b = e.target.closest('[data-a]'); if (!b) return;
  const p = lista[b.dataset.i]; if (!p || !(await pedirPin())) return;
  if (b.dataset.a === 'editar') return abrir(p);
  if (b.dataset.a === 'borrar') {
    $('bTexto').textContent = `¿Borrar "${p.nombre}"? Ya no saldrá en la TV.`;
    $('borrarBox').hidden = false;
    $('bSi').onclick = async () => {
      $('borrarBox').hidden = true;
      try { await api({ accion: 'borrar', fila: p.fila, nombreAntes: p.nombre }); aviso('Borrado.'); canal.postMessage({ cmd: 'recargar' }); }
      catch (err) { aviso('No se pudo borrar. Vuelva a intentarlo.'); }
      cargar();
    };
    $('bNo').onclick = () => { $('borrarBox').hidden = true; };
    return;
  }
  if (b.dataset.a === 'ver') {
    const mostrar = /^no$/i.test(p.mostrar) ? 'SI' : 'NO';
    b.disabled = true;
    try { await api({ accion: 'guardar', fila: p.fila, nombreAntes: p.nombre, datos: { ...p, mostrar } }); aviso(mostrar === 'SI' ? 'Ya se ve en la TV.' : 'Escondido de la TV.'); canal.postMessage({ cmd: 'recargar' }); }
    catch (err) { aviso('No se pudo cambiar. Vuelva a intentarlo.'); }
    cargar();
  }
};
$('padd').onclick = async () => { if (await pedirPin()) abrir(null); };
$('precargar').onclick = () => { cargar(); canal.postMessage({ cmd: 'recargar' }); aviso('Actualizando…'); };
cargar();
}
