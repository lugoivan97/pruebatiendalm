// ==========================================================
// PANEL ADMIN — LAS MARIAS
// Requiere: firebase-config.js cargado antes que este archivo
// ==========================================================

let productsCache = [];
let ordersUnsub = null;
let productsUnsub = null;

// ---------------------------------------------------------
// LOGIN
// ---------------------------------------------------------
auth.onAuthStateChanged(user => {
    const loginScreen = document.getElementById('login-screen');
    const panelScreen = document.getElementById('panel-screen');
    if (user) {
        loginScreen.style.display = 'none';
        panelScreen.style.display = 'block';
        iniciarPanel();
    } else {
        loginScreen.style.display = 'flex';
        panelScreen.style.display = 'none';
        if (productsUnsub) productsUnsub();
        if (ordersUnsub) ordersUnsub();
    }
});

function loginAdmin(event) {
    event.preventDefault();
    const email = document.getElementById('login-email').value.trim();
    const pass = document.getElementById('login-pass').value;
    const errorEl = document.getElementById('login-error');
    errorEl.style.display = 'none';

    auth.signInWithEmailAndPassword(email, pass).catch(err => {
        errorEl.innerText = 'Usuario o contraseña incorrectos.';
        errorEl.style.display = 'block';
    });
}

function logoutAdmin() {
    auth.signOut();
}

function iniciarPanel() {
    escucharProductos();
    escucharPedidos();
}

// ---------------------------------------------------------
// NAVEGACIÓN POR TABS
// ---------------------------------------------------------
function cambiarTab(tabName, btn) {
    document.querySelectorAll('.admin-tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.admin-section').forEach(s => s.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById('tab-' + tabName).classList.add('active');
}

function mostrarStatus(elId, texto, tipo) {
    const el = document.getElementById(elId);
    el.innerText = texto;
    el.className = 'status-msg show ' + tipo;
}

// ---------------------------------------------------------
// 1) CARGA MASIVA POR CSV DE CAJA (GBK)
// ---------------------------------------------------------
function cargarCSVDirecto(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.readAsText(file, 'gbk');

    reader.onload = async function (e) {
        const text = e.target.result;
        const lines = text.split(/\r\n|\n/);

        if (lines.length < 2) {
            mostrarStatus('status-csv', 'El archivo CSV está vacío o sin registros.', 'err');
            return;
        }

        const headers = lines[0].split(',').map(h => h.replace(/"/g, '').trim());
        const idxBarcode = headers.indexOf('商品条码');
        const idxTitle = headers.indexOf('商品名称');
        const idxCategory = headers.indexOf('分类');
        const idxPrice = headers.indexOf('零售价');
        const idxUnit = headers.indexOf('单位');

        const filas = [];
        for (let i = 1; i < lines.length; i++) {
            if (!lines[i].trim()) continue;
            const cols = lines[i].split(',').map(c => c.replace(/"/g, '').trim());
            const barcode = cols[idxBarcode] || `PROD-${i}`;
            const rawTitle = cols[idxTitle] || 'Producto';
            const category = (cols[idxCategory] || 'GENERAL').toUpperCase();
            const price = parseFloat(cols[idxPrice]) || 0;
            const unit = (cols[idxUnit] && cols[idxUnit] !== 'nan') ? `(${cols[idxUnit]})` : '';
            filas.push({ id: barcode, title: `${rawTitle} ${unit}`.trim(), category, price });
        }

        if (filas.length === 0) {
            mostrarStatus('status-csv', 'No se encontraron productos válidos en el archivo.', 'err');
            return;
        }

        mostrarStatus('status-csv', `Subiendo ${filas.length} productos...`, 'info');

        try {
            // Se sube en lotes (Firestore permite hasta 500 operaciones por batch)
            const chunks = [];
            for (let i = 0; i < filas.length; i += 400) chunks.push(filas.slice(i, i + 400));

            for (const chunk of chunks) {
                const batch = db.batch();
                for (const p of chunk) {
                    const ref = db.collection('products').doc(p.id);
                    const existing = productsCache.find(x => x.id === p.id);
                    batch.set(ref, {
                        title: p.title,
                        category: p.category,
                        price: p.price,
                        // Si el producto ya existía, se respeta el stock cargado;
                        // si es nuevo, arranca en 0 para que vos lo completes.
                        stock: existing ? existing.stock || 0 : 0,
                        reserved: existing ? existing.reserved || 0 : 0,
                        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
                    }, { merge: true });
                }
                await batch.commit();
            }
            mostrarStatus('status-csv', `✅ Se actualizaron ${filas.length} productos. Recordá cargar el stock de los nuevos en "Editar productos".`, 'ok');
        } catch (err) {
            console.error(err);
            mostrarStatus('status-csv', '❌ Error al subir los productos: ' + err.message, 'err');
        }
    };
}

// ---------------------------------------------------------
// 2) EDICIÓN MANUAL PRODUCTO POR PRODUCTO (tabla)
// ---------------------------------------------------------
function escucharProductos() {
    productsUnsub = db.collection('products').orderBy('title').onSnapshot(snapshot => {
        productsCache = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        renderTablaProductos();
        renderStatsInventario();
        renderSelectCategorias();
    });
}

function renderTablaProductos(filtro = '') {
    const tbody = document.getElementById('products-table-body');
    if (!tbody) return;
    const texto = filtro.toLowerCase();
    const filtrados = productsCache.filter(p => p.title.toLowerCase().includes(texto) || p.id.includes(texto));

    tbody.innerHTML = filtrados.map(p => `
        <tr data-id="${p.id}">
            <td><img class="thumb" src="${p.img || 'https://images.unsplash.com/photo-1588964895597-cfccd6e2dbf9?auto=format&fit=crop&w=100&q=60'}" alt=""></td>
            <td style="font-family:var(--font-mono); font-size:12px;">${p.id}</td>
            <td><input type="text" value="${p.title}" data-field="title"></td>
            <td><input type="text" value="${p.category}" data-field="category" style="width:110px;"></td>
            <td><input type="number" value="${p.price}" data-field="price" style="width:90px;"></td>
            <td><input type="number" value="${p.stock || 0}" data-field="stock" style="width:75px;"></td>
            <td style="font-size:11.5px; color:var(--ink-muted);">${p.reserved || 0} reservado</td>
            <td>
                <button class="row-save" onclick="guardarFilaProducto('${p.id}')">💾 Guardar</button>
                <button class="row-del" onclick="borrarProducto('${p.id}')">🗑️</button>
            </td>
        </tr>
    `).join('');
}

function filtrarTablaProductos() {
    const val = document.getElementById('product-search-admin').value;
    renderTablaProductos(val);
}

async function guardarFilaProducto(id) {
    const row = document.querySelector(`tr[data-id="${id}"]`);
    const title = row.querySelector('[data-field="title"]').value.trim();
    const category = row.querySelector('[data-field="category"]').value.trim().toUpperCase();
    const price = parseFloat(row.querySelector('[data-field="price"]').value) || 0;
    const stock = parseInt(row.querySelector('[data-field="stock"]').value) || 0;

    try {
        await db.collection('products').doc(id).update({
            title, category, price, stock,
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        });
        mostrarStatus('status-tabla', `✅ "${title}" actualizado.`, 'ok');
    } catch (err) {
        mostrarStatus('status-tabla', '❌ Error al guardar: ' + err.message, 'err');
    }
}

async function borrarProducto(id) {
    if (!confirm('¿Eliminar este producto de la tienda? Esta acción no se puede deshacer.')) return;
    await db.collection('products').doc(id).delete();
    await db.collection('productImages').doc(id).delete().catch(() => {});
}

function abrirModalNuevoProducto() {
    document.getElementById('new-prod-id').value = '';
    document.getElementById('new-prod-title').value = '';
    document.getElementById('new-prod-category').value = '';
    document.getElementById('new-prod-price').value = '';
    document.getElementById('new-prod-stock').value = '';
    document.getElementById('new-product-form').style.display = 'grid';
}

async function crearProductoManual() {
    const id = document.getElementById('new-prod-id').value.trim();
    const title = document.getElementById('new-prod-title').value.trim();
    const category = document.getElementById('new-prod-category').value.trim().toUpperCase();
    const price = parseFloat(document.getElementById('new-prod-price').value) || 0;
    const stock = parseInt(document.getElementById('new-prod-stock').value) || 0;

    if (!id || !title || !category) {
        mostrarStatus('status-tabla', 'Completá al menos código, nombre y categoría.', 'err');
        return;
    }

    await db.collection('products').doc(id).set({
        title, category, price, stock, reserved: 0,
        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
    }, { merge: true });

    document.getElementById('new-product-form').style.display = 'none';
    mostrarStatus('status-tabla', `✅ Producto "${title}" creado.`, 'ok');
}

// ---------------------------------------------------------
// 3) AUMENTOS MASIVOS DE PRECIO
// ---------------------------------------------------------
function renderSelectCategorias() {
    const select = document.getElementById('bulk-category');
    if (!select) return;
    const cats = Array.from(new Set(productsCache.map(p => p.category))).sort();
    const actual = select.value;
    select.innerHTML = '<option value="__ALL__">Todas las categorías</option>' +
        cats.map(c => `<option value="${c}">${c}</option>`).join('');
    if (cats.includes(actual)) select.value = actual;
}

async function aplicarAumentoMasivo() {
    const porcentaje = parseFloat(document.getElementById('bulk-percent').value);
    const categoria = document.getElementById('bulk-category').value;
    const redondear = document.getElementById('bulk-round').checked;

    if (isNaN(porcentaje) || porcentaje === 0) {
        mostrarStatus('status-bulk', 'Ingresá un porcentaje válido (puede ser negativo para descuentos).', 'err');
        return;
    }

    const afectados = categoria === '__ALL__'
        ? productsCache
        : productsCache.filter(p => p.category === categoria);

    if (afectados.length === 0) {
        mostrarStatus('status-bulk', 'No hay productos en esa categoría.', 'err');
        return;
    }

    if (!confirm(`Se va a aplicar un ${porcentaje}% a ${afectados.length} producto(s). ¿Confirmás?`)) return;

    mostrarStatus('status-bulk', 'Aplicando aumento...', 'info');

    const chunks = [];
    for (let i = 0; i < afectados.length; i += 400) chunks.push(afectados.slice(i, i + 400));

    for (const chunk of chunks) {
        const batch = db.batch();
        chunk.forEach(p => {
            let nuevoPrecio = p.price * (1 + porcentaje / 100);
            if (redondear) nuevoPrecio = Math.round(nuevoPrecio / 10) * 10;
            batch.update(db.collection('products').doc(p.id), {
                price: Math.max(0, Math.round(nuevoPrecio)),
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            });
        });
        await batch.commit();
    }

    mostrarStatus('status-bulk', `✅ Aumento del ${porcentaje}% aplicado a ${afectados.length} producto(s).`, 'ok');
}

// ---------------------------------------------------------
// 4) CARGA DE FOTOS (comprimidas, guardadas en Firestore)
// ---------------------------------------------------------
function mostrarNombreArchivo(event) {
    const file = event.target.files[0];
    const nameSpan = document.getElementById('file-name');
    if (nameSpan) nameSpan.innerText = file ? `📎 ${file.name}` : 'Ningún archivo seleccionado';
}

function comprimirImagen(file, maxAncho = 500, calidad = 0.72) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            const img = new Image();
            img.onload = () => {
                const canvas = document.createElement('canvas');
                const escala = Math.min(1, maxAncho / img.width);
                canvas.width = img.width * escala;
                canvas.height = img.height * escala;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                resolve(canvas.toDataURL('image/jpeg', calidad));
            };
            img.onerror = reject;
            img.src = e.target.result;
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
}

async function guardarFotoDB() {
    const barcode = document.getElementById('img-barcode').value.trim();
    const fileInput = document.getElementById('img-file');
    const statusEl = document.getElementById('img-status');

    if (!barcode || !fileInput.files[0]) {
        alert('Por favor, ingresá el código de barras y seleccioná una imagen.');
        return;
    }

    statusEl.innerText = 'Comprimiendo y subiendo...';
    statusEl.style.color = '#A87B0C';

    try {
        const dataUrl = await comprimirImagen(fileInput.files[0]);
        await db.collection('productImages').doc(barcode).set({ data: dataUrl });

        statusEl.style.color = 'green';
        statusEl.innerText = `✅ ¡Foto vinculada con éxito al producto ${barcode}!`;
        document.getElementById('img-barcode').value = '';
        fileInput.value = '';
        document.getElementById('file-name').innerText = 'Ningún archivo seleccionado';
        setTimeout(() => statusEl.innerText = '', 4000);
    } catch (err) {
        statusEl.style.color = 'red';
        statusEl.innerText = '❌ Error al guardar la imagen: ' + err.message;
    }
}

// ---------------------------------------------------------
// 5) TABLERO DE PEDIDOS (Pendiente → Confirmado → Entregado / Cancelado)
// ---------------------------------------------------------
const ESTADOS = ['pendiente', 'confirmado', 'entregado', 'cancelado'];
const SIGUIENTE_ESTADO = { pendiente: 'confirmado', confirmado: 'entregado' };
const LABEL_ESTADO = { pendiente: 'Pendiente', confirmado: 'Confirmado', entregado: 'Entregado', cancelado: 'Cancelado' };
const LABEL_SIGUIENTE = { pendiente: '✅ Confirmar', confirmado: '📦 Marcar entregado' };

let ordersCache = [];

function escucharPedidos() {
    ordersUnsub = db.collection('orders').orderBy('createdAt', 'desc').limit(200).onSnapshot(snapshot => {
        ordersCache = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        renderTableroPedidos();
    });
}

function renderTableroPedidos() {
    ESTADOS.forEach(estado => {
        const col = document.getElementById('col-' + estado);
        const count = document.getElementById('count-' + estado);
        if (!col) return;
        const pedidos = ordersCache.filter(o => o.status === estado);
        count.innerText = pedidos.length;

        col.innerHTML = pedidos.map(o => {
            const itemsTxt = o.items.map(it => `${it.qty}x ${it.title}`).join('<br>');
            const fecha = o.createdAt && o.createdAt.toDate ? o.createdAt.toDate().toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' }) : '...';

            let acciones = '';
            if (SIGUIENTE_ESTADO[estado]) {
                acciones += `<button class="btn-advance" onclick="avanzarPedido('${o.id}', '${estado}')">${LABEL_SIGUIENTE[estado]}</button>`;
            }
            if (estado === 'pendiente' || estado === 'confirmado') {
                acciones += `<button class="btn-cancel" onclick="cancelarPedido('${o.id}')">✕ Cancelar</button>`;
            }

            return `
                <div class="order-card ${estado}">
                    <div class="order-card-top">
                        <span>#${o.ticketNumber || o.id.slice(0, 6)}</span>
                        <span class="order-card-total">$${Number(o.total || 0).toLocaleString('es-AR')}</span>
                    </div>
                    <div style="font-size:11px; color:var(--ink-muted);">${fecha} · ${o.metodoEntrega || ''}</div>
                    <div class="order-card-items">${itemsTxt}</div>
                    <div class="order-card-actions">${acciones}</div>
                </div>
            `;
        }).join('') || '<p style="font-size:12px; color:var(--ink-muted); padding:8px 4px;">Sin pedidos</p>';
    });
}

async function avanzarPedido(orderId, estadoActual) {
    const nuevoEstado = SIGUIENTE_ESTADO[estadoActual];
    if (!nuevoEstado) return;

    const order = ordersCache.find(o => o.id === orderId);
    if (!order) return;

    try {
        if (nuevoEstado === 'entregado') {
            // Acá se hace el descuento real de stock (lo reservado pasa a
            // descontado del stock físico) dentro de una transacción.
            await db.runTransaction(async (tx) => {
                const refs = order.items.map(it => db.collection('products').doc(it.id));
                const snaps = await Promise.all(refs.map(ref => tx.get(ref)));

                snaps.forEach((snap, i) => {
                    if (!snap.exists) return;
                    const data = snap.data();
                    const nuevoStock = Math.max(0, Number(data.stock || 0) - order.items[i].qty);
                    const nuevoReservado = Math.max(0, Number(data.reserved || 0) - order.items[i].qty);
                    tx.update(refs[i], { stock: nuevoStock, reserved: nuevoReservado });
                });

                tx.update(db.collection('orders').doc(orderId), {
                    status: 'entregado',
                    updatedAt: firebase.firestore.FieldValue.serverTimestamp()
                });
            });
        } else {
            await db.collection('orders').doc(orderId).update({
                status: nuevoEstado,
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            });
        }
    } catch (err) {
        alert('Error al actualizar el pedido: ' + err.message);
    }
}

async function cancelarPedido(orderId) {
    if (!confirm('¿Cancelar este pedido? Se liberará el stock reservado.')) return;
    const order = ordersCache.find(o => o.id === orderId);
    if (!order) return;

    try {
        await db.runTransaction(async (tx) => {
            const refs = order.items.map(it => db.collection('products').doc(it.id));
            const snaps = await Promise.all(refs.map(ref => tx.get(ref)));

            snaps.forEach((snap, i) => {
                if (!snap.exists) return;
                const data = snap.data();
                const nuevoReservado = Math.max(0, Number(data.reserved || 0) - order.items[i].qty);
                tx.update(refs[i], { reserved: nuevoReservado });
            });

            tx.update(db.collection('orders').doc(orderId), {
                status: 'cancelado',
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            });
        });
    } catch (err) {
        alert('Error al cancelar el pedido: ' + err.message);
    }
}

// ---------------------------------------------------------
// 6) RESUMEN / ESTADÍSTICAS
// ---------------------------------------------------------
function renderStatsInventario() {
    const totalProductos = productsCache.length;
    const sinStock = productsCache.filter(p => (Number(p.stock || 0) - Number(p.reserved || 0)) <= 0).length;
    const valorInventario = productsCache.reduce((acc, p) => acc + (Number(p.price || 0) * Number(p.stock || 0)), 0);

    const elTotal = document.getElementById('stat-total-productos');
    const elSinStock = document.getElementById('stat-sin-stock');
    const elValor = document.getElementById('stat-valor-inventario');
    if (elTotal) elTotal.innerText = totalProductos;
    if (elSinStock) { elSinStock.innerText = sinStock; elSinStock.className = 'stat-value' + (sinStock > 0 ? ' badge-low' : ''); }
    if (elValor) elValor.innerText = '$' + valorInventario.toLocaleString('es-AR');
}
