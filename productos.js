// Editor fácil de productos (guarda en la hoja de Google por medio del programita de Emilio, con PIN)
{
const $ = i => document.getElementById(i);
let lista = [], editando = null, etiqueta = '', fotoUrl = '', subiendo = false, subida = 0;
const ETIQUETAS = ['', 'Oferta', 'Nuevo', 'Más vendido', 'Últimos'];

function aviso(t) { const e = $('toast'); e.textContent = t; e.hidden = false; clearTimeout(aviso.t); aviso.t = setTimeout(() => e.hidden = true, 3500); }

async function api(datos, pin = leer('pin', '')) {
  const r = await fetch(API, { method: 'POST', body: JSON.stringify({ pin, ...datos }) });
  const j = await r.json();
  if (!j.ok && j.error === 'pin') { guardar('pin', ''); throw new Error('pin'); }
  if (!j.ok && j.error === 'cambio') throw new Error('cambio');
  if (!j.ok) throw new Error('falla');
  return j;
}

async function cargar() {
  try {
    const r = await fetch(API + '?t=' + Date.now()); const j = await r.json();
    // Si el programita contesta con un error, NO es que no haya productos: se dice claro y se deja la lista de antes
    if (!Array.isArray(j.productos)) throw new Error('falla');
    lista = j.productos;
    pintar();
  } catch (e) { if (!lista.length) $('plist').innerHTML = '<p class="hint">⚠️ No pude cargar los productos (no es que se hayan borrado). Revise el internet y toque 🔄 Poner los cambios en la TV ya.</p>'; else aviso('No pude actualizar la lista. Revise el internet.'); }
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

// Precio escrito por la persona -> número limpio. "499,99" es 499.99; "1,299" es 1299.
function numero(v) {
  v = String(v ?? '').replace(/[$\s]/g, '');
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(v)) v = v.replace(/\./g, '').replace(',', '.'); // 1.299 o 1.299,99
  else if (/^\d{1,3}(,\d{3})+(\.\d{1,2})?$/.test(v)) v = v.replace(/,/g, '');            // 1,299 o 1,299.99
  else if (/^\d+,\d{1,2}$/.test(v)) v = v.replace(',', '.');                                // 499,99
  else v = v.replace(/,/g, '');
  return v;
}
// Avisa a la TV que lea los productos otra vez (en modo directo va por la línea en vivo)
const avisarTV = () => { if (window.tvRecargar) window.tvRecargar(); else canal.postMessage({ cmd: 'recargar' }); };
// Si la clave guardada ya no sirve (la cambiaron), la pide otra vez y repite lo que se estaba haciendo
async function conPin(fn) {
  try { return await fn(); }
  catch (e) {
    if (e.message !== 'pin') throw e;
    aviso('La clave cambió. Escríbala otra vez.');
    if (!(await pedirPin())) throw new Error('sinpin');
    return await fn();
  }
}

// PIN: se pide una vez en cada computadora o celular
function pedirPin() {
  return new Promise(res => {
    if (leer('pin', '')) return res(true);
    $('pinIn').value = ''; $('pinErr').hidden = true; $('pinBox').hidden = false; $('pinIn').focus();
    $('pinForm').onsubmit = async e => {
      e.preventDefault();
      const pin = $('pinIn').value.trim();
      if (!pin) { $('pinIn').focus(); return; }
      $('pinOk').disabled = true; $('pinOk').textContent = 'Revisando…';
      try { await api({ accion: 'probar' }, pin); guardar('pin', pin); $('pinBox').hidden = true; res(true); }
      catch (er) {
        $('pinErr').textContent = er.message === 'pin' ? 'Esa clave no es. Pruebe otra vez.' : 'No hay conexión. Revise el internet y toque Entrar otra vez.';
        $('pinErr').hidden = false; $('pinIn').select();
      }
      $('pinOk').disabled = false; $('pinOk').textContent = 'Entrar';
    };
    $('pinNo').onclick = () => { $('pinBox').hidden = true; res(false); };
  });
}

function abrir(p) {
  editando = p;
  $('eTitulo').textContent = p ? 'Cambiar producto' : 'Producto nuevo';
  $('eNombre').value = String(p?.nombre ?? ''); $('ePrecio').value = numero(p?.precio);
  $('eAntes').value = numero(p?.antes); $('eNota').value = String(p?.nota ?? '');
  subiendo = false; subida++; vistaPrecio();
  $('eMostrar').checked = !p || !/^no$/i.test(p.mostrar);
  etiqueta = String(p?.etiqueta ?? ''); fotoUrl = String(p?.foto ?? ''); $('eFotoUrl').value = '';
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
  const mia = ++subida; // si cierran o cambian de producto mientras sube, esta foto ya no se usa
  subiendo = true; $('eFoto').innerHTML = '<span>Subiendo foto…</span>';
  try {
    const j = await conPin(async () => api({ accion: 'foto', imagen: await achicar(f) }));
    if (mia !== subida || $('editor').hidden) return;
    fotoUrl = j.url; pintarFoto();
  } catch (err) {
    if (mia !== subida) return;
    if (err.message !== 'sinpin') aviso('No se pudo subir la foto. Pruebe otra vez, o use una foto más chica.');
    pintarFoto();
  } finally { if (mia === subida) subiendo = false; }
};
// Si escogen otra cosa mientras sube una foto, esa foto que subía ya no se usa
$('eFotoUrl').oninput = e => { const v = e.target.value.trim(); if (/^https:\/\//.test(v)) { subida++; subiendo = false; fotoUrl = v; pintarFoto(); } };
$('eQuitarFoto').onclick = () => { subida++; subiendo = false; fotoUrl = ''; pintarFoto(); };
$('eEtiq').onclick = e => { const b = e.target.closest('[data-t]'); if (b) { etiqueta = b.dataset.t; pintarEtiquetas(); } };
$('eCancelar').onclick = () => { $('editor').hidden = true; subida++; subiendo = false; };
// Muestra cómo se va a ver el precio en la TV mientras lo escriben
function vistaPrecio() {
  const v = numero($('ePrecio').value), a = numero($('eAntes').value), ok = v && isFinite(Number(v));
  $('eVista').textContent = ok ? 'En la TV se verá: ' + dinero(v) + (a && isFinite(Number(a)) ? ' (antes ' + dinero(a) + ')' : '') : (v ? '⚠️ Ponga solo números. Ejemplo: 499 o 499.99' : '');
  $('eVista').classList.toggle('mal', !!v && !ok);
}
$('ePrecio').oninput = $('eAntes').oninput = vistaPrecio;

$('eForm').onsubmit = async e => {
  e.preventDefault();
  if (subiendo) { aviso('Espere a que termine de subir la foto.'); return; }
  const nombre = $('eNombre').value.trim(), precio = numero($('ePrecio').value);
  if (!nombre) { aviso('Falta el nombre del producto.'); $('eNombre').focus(); return; }
  if (!precio || !isFinite(Number(precio))) { aviso('Ponga el precio solo con números. Ejemplo: 499'); $('ePrecio').focus(); return; }
  const antes = numero($('eAntes').value);
  const datos = { nombre, precio, antes: isFinite(Number(antes)) ? antes : '', etiqueta, nota: $('eNota').value.trim(), foto: fotoUrl, mostrar: $('eMostrar').checked ? 'SI' : 'NO' };
  $('eGuardar').disabled = true; $('eGuardar').textContent = 'Guardando…';
  try {
    await conPin(() => api({ accion: 'guardar', fila: editando?.fila || 0, nombreAntes: editando?.nombre, datos }));
    $('editor').hidden = true; aviso('✅ Guardado. Sale en la TV en menos de 1 minuto.');
    avisarTV(); cargar();
  } catch (err) {
    // El editor se queda abierto para no perder lo escrito
    await cargar();
    if (err.message === 'cambio' && editando) {
      // Alguien movió la lista mientras tanto: se busca el producto otra vez para que el próximo Guardar sí funcione
      const nuevo = lista.find(x => String(x.nombre) === String(editando.nombre));
      if (nuevo) { editando = nuevo; aviso('Alguien cambió la lista mientras tanto. Ya está al día: toque Guardar otra vez.'); }
      else { editando = null; $('eTitulo').textContent = 'Producto nuevo'; aviso('Ese producto ya no está en la lista (lo borraron). Toque Guardar para agregarlo como nuevo.'); }
    } else if (err.message !== 'sinpin') aviso(err.message === 'cambio' ? 'Alguien cambió la lista. Toque Guardar otra vez.' : 'No se pudo guardar. Revise el internet y toque Guardar otra vez.');
  }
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
      try { await conPin(() => api({ accion: 'borrar', fila: p.fila, nombreAntes: p.nombre })); aviso('Borrado.'); avisarTV(); }
      catch (err) { if (err.message !== 'sinpin') aviso('No se pudo borrar. Vuelva a intentarlo.'); }
      cargar();
    };
    $('bNo').onclick = () => { $('borrarBox').hidden = true; };
    return;
  }
  if (b.dataset.a === 'ver') {
    const mostrar = /^no$/i.test(p.mostrar) ? 'SI' : 'NO';
    b.disabled = true;
    try { await conPin(() => api({ accion: 'guardar', fila: p.fila, nombreAntes: p.nombre, datos: { ...p, mostrar } })); aviso(mostrar === 'SI' ? 'Ya se ve en la TV (en menos de 1 minuto).' : 'Escondido de la TV.'); avisarTV(); }
    catch (err) { if (err.message !== 'sinpin') aviso('No se pudo cambiar. Vuelva a intentarlo.'); }
    cargar();
  }
};
$('padd').onclick = async () => { if (await pedirPin()) abrir(null); };
$('precargar').onclick = () => { cargar(); avisarTV(); aviso('Listo. La TV lee los productos otra vez (menos de 1 minuto).'); };
cargar();
}
