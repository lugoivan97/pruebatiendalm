// ==========================================================
// TIENDA — LAS MARIAS
// Requiere: firebase-config.js cargado antes que este archivo
// ==========================================================

let productsData = [];       // catálogo en memoria (espejo de Firestore)
let productImages = {};      // fotos por id de producto
let cart = {};                // { productId: cantidad }
let productQuantities = {};   // cantidad seleccionada en cada card antes de agregar
let currentCategory = 'Todos';
let unsubscribeProducts = null;

function init() {
    // Escucha en tiempo real: si vos cambiás un precio o el stock desde el
    // panel admin, todos los clientes con la tienda abierta lo ven al toque.
    unsubscribeProducts = db.collection('products').onSnapshot(snapshot => {
        productsData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        productsData.forEach(p => {
            if (!(p.id in productQuantities)) productQuantities[p.id] = 1;
        });
        renderCategories();
        renderProducts();
    }, err => {
        console.error('Error leyendo productos:', err);
        document.getElementById('products-grid').innerHTML =
            '<div class="no-results">No se pudo cargar el catálogo. Revisá tu conexión.</div>';
    });

    db.collection('productImages').onSnapshot(snapshot => {
        snapshot.docChanges().forEach(change => {
            if (change.type === 'removed') {
                delete productImages[change.doc.id];
            } else {
                productImages[change.doc.id] = change.doc.data().data;
            }
        });
        renderProducts();
    });

    updateCart();
}

function stockDisponible(p) {
    const stock = Number(p.stock || 0);
    const reservado = Number(p.reserved || 0);
    return Math.max(0, stock - reservado);
}

function renderCategories() {
    const container = document.getElementById('categories-bar');
    if (!container) return;
    const categoriesSet = new Set(productsData.map(p => p.category));
    const categories = ['Todos', ...Array.from(categoriesSet).sort()];

    container.innerHTML = categories.map(cat => `
        <button class="cat-btn ${cat === currentCategory ? 'active' : ''}"
                onclick="selectCategory('${cat.replace(/'/g, "\\'")}', this)" type="button">
            ${cat}
        </button>
    `).join('');
}

function renderProducts() {
    const grid = document.getElementById('products-grid');
    const searchInput = document.getElementById('search-input');
    const searchKeyword = searchInput ? searchInput.value.toLowerCase() : '';

    const filtered = productsData.filter(p => {
        const matchesCategory = (currentCategory === 'Todos' || p.category === currentCategory);
        const matchesSearch = p.title.toLowerCase().includes(searchKeyword);
        return matchesCategory && matchesSearch;
    });

    if (filtered.length === 0) {
        grid.innerHTML = '<div class="no-results">No se encontraron productos en esta categoría o búsqueda.</div>';
        return;
    }

    grid.innerHTML = filtered.map(p => {
        const disponible = stockDisponible(p);
        const sinStock = disponible <= 0;
        const pocoStock = !sinStock && disponible <= 3;
        const qty = productQuantities[p.id] || 1;

        let stockTagHtml = '';
        if (sinStock) stockTagHtml = '<span class="stock-tag out">Sin stock</span>';
        else if (pocoStock) stockTagHtml = `<span class="stock-tag low">¡Últimas ${disponible}!</span>`;

        return `
        <div class="product-card">
            <div>
                <div class="product-img-wrap">
                    <img src="${productImages[p.id] || p.img || 'https://images.unsplash.com/photo-1588964895597-cfccd6e2dbf9?auto=format&fit=crop&w=400&q=80'}" class="product-img" alt="${p.title}">
                    ${stockTagHtml}
                </div>
                <div class="product-title">${p.title}</div>
                <div class="product-price">$${Number(p.price || 0).toLocaleString('es-AR')}</div>
            </div>
            <div>
                <div class="qty-controls">
                    <button class="qty-btn" type="button" onclick="changeQty('${p.id}', -1)" ${sinStock ? 'disabled' : ''}>-</button>
                    <span class="qty-val" id="qty-${p.id}">${qty}</span>
                    <button class="qty-btn" type="button" onclick="changeQty('${p.id}', 1)" ${sinStock ? 'disabled' : ''}>+</button>
                </div>
                <button class="add-btn" type="button" onclick="addToCart('${p.id}')" ${sinStock ? 'disabled' : ''}>
                    ${sinStock ? 'Sin stock' : 'Agregar'}
                </button>
            </div>
        </div>
        `;
    }).join('');
}

function changeQty(id, delta) {
    const product = productsData.find(p => p.id === id);
    const disponible = product ? stockDisponible(product) : 999;
    let current = productQuantities[id] || 1;
    current += delta;
    if (current < 1) current = 1;
    if (current > disponible) current = disponible;
    productQuantities[id] = current;
    const el = document.getElementById(`qty-${id}`);
    if (el) el.innerText = current;
}

function selectCategory(cat, btn) {
    currentCategory = cat;
    document.querySelectorAll('.cat-btn').forEach(b => b.classList.remove('active'));
    if (btn) btn.classList.add('active');
    renderProducts();
}

function filterProducts() { renderProducts(); }

function addToCart(id) {
    const product = productsData.find(p => p.id === id);
    if (!product) return;
    const disponible = stockDisponible(product);
    const yaEnCarrito = cart[id] || 0;
    const qtyToAdd = productQuantities[id] || 1;

    if (yaEnCarrito + qtyToAdd > disponible) {
        alert(`Solo quedan ${disponible} unidades disponibles de "${product.title}".`);
        return;
    }

    cart[id] = yaEnCarrito + qtyToAdd;
    productQuantities[id] = 1;
    const el = document.getElementById(`qty-${id}`);
    if (el) el.innerText = 1;

    updateCart();
    toggleCart(true);
}

function updateCart() {
    const cartContainer = document.getElementById('cart-items');
    const cartCountEl = document.getElementById('cart-count');
    const cartTotalEl = document.getElementById('cart-total');

    const itemIds = Object.keys(cart);
    let totalItems = 0;
    let totalPrice = 0;

    if (itemIds.length === 0) {
        cartContainer.innerHTML = '<p style="color:#888; text-align:center; margin-top:20px;">El carrito está vacío</p>';
        cartCountEl.innerText = '0';
        cartTotalEl.innerText = '$0';
        return;
    }

    let html = '';
    itemIds.forEach(id => {
        const product = productsData.find(p => p.id === id);
        if (!product) return;
        const qty = cart[id];
        const subtotal = product.price * qty;
        totalItems += qty;
        totalPrice += subtotal;

        html += `
            <div class="cart-item">
                <div>
                    <div class="cart-item-title">${product.title}</div>
                    <div class="cart-item-sub">$${product.price.toLocaleString('es-AR')} x ${qty} = $${subtotal.toLocaleString('es-AR')}</div>
                </div>
                <div class="cart-item-actions">
                    <div class="cart-item-qty">
                        <button type="button" onclick="updateCartQty('${id}', -1)">-</button>
                        <span>${qty}</span>
                        <button type="button" onclick="updateCartQty('${id}', 1)">+</button>
                    </div>
                    <button type="button" onclick="removeFromCart('${id}')" style="background:none; border:none; color:#B3261E; cursor:pointer; font-size:16px;">✕</button>
                </div>
            </div>
        `;
    });

    cartContainer.innerHTML = html;
    cartCountEl.innerText = totalItems;
    cartTotalEl.innerText = '$' + totalPrice.toLocaleString('es-AR');
}

function updateCartQty(id, delta) {
    const product = productsData.find(p => p.id === id);
    const disponible = product ? stockDisponible(product) : 999;
    if (cart[id]) {
        cart[id] += delta;
        if (cart[id] > disponible) cart[id] = disponible;
        if (cart[id] <= 0) delete cart[id];
    }
    updateCart();
}

function removeFromCart(id) {
    delete cart[id];
    updateCart();
}

function toggleCart(forceOpen = false) {
    const drawer = document.getElementById('cart-drawer');
    const overlay = document.getElementById('cart-overlay');
    if (forceOpen) {
        drawer.classList.add('open');
        overlay.style.display = 'block';
    } else {
        drawer.classList.toggle('open');
        overlay.style.display = drawer.classList.contains('open') ? 'block' : 'none';
    }
}

// ---------- ARMADO DEL PEDIDO (reserva de stock + ticket) ----------

function generarNumeroTicket() {
    const fecha = new Date();
    const yymmdd = fecha.toISOString().slice(2, 10).replace(/-/g, '');
    const rand = Math.floor(Math.random() * 900 + 100);
    return `${yymmdd}-${rand}`;
}

async function confirmarPedido(metodoEntrega) {
    const itemIds = Object.keys(cart);
    if (itemIds.length === 0) {
        alert('El carrito está vacío');
        return null;
    }

    const items = itemIds.map(id => {
        const p = productsData.find(prod => prod.id === id);
        const qty = cart[id];
        return { id, title: p.title, price: p.price, qty, subtotal: p.price * qty };
    });
    const total = items.reduce((acc, it) => acc + it.subtotal, 0);
    const ticketNumber = generarNumeroTicket();

    try {
        // Transacción: reserva stock de todos los productos a la vez.
        // Si alguno se quedó sin stock justo antes de confirmar, se cancela
        // todo el pedido y avisamos, en vez de dejarlo a medias.
        await db.runTransaction(async (tx) => {
            const refs = items.map(it => db.collection('products').doc(it.id));
            const snaps = await Promise.all(refs.map(ref => tx.get(ref)));

            snaps.forEach((snap, i) => {
                const data = snap.data();
                const disponible = (Number(data.stock || 0)) - (Number(data.reserved || 0));
                if (disponible < items[i].qty) {
                    throw new Error(`Sin stock suficiente de "${items[i].title}". Actualizá el carrito.`);
                }
            });

            snaps.forEach((snap, i) => {
                const ref = refs[i];
                const nuevoReservado = (Number(snap.data().reserved || 0)) + items[i].qty;
                tx.update(ref, { reserved: nuevoReservado });
            });

            const orderRef = db.collection('orders').doc();
            tx.set(orderRef, {
                ticketNumber,
                items,
                total,
                metodoEntrega: metodoEntrega || 'No especificado',
                status: 'pendiente',
                createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            });
        });

        return { items, total, ticketNumber };
    } catch (err) {
        console.error(err);
        alert(err.message || 'No pudimos confirmar el pedido, intentá de nuevo.');
        return null;
    }
}

function armarTicketTexto(pedido) {
    const fecha = new Date().toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' });
    let msg = '';
    msg += `🧾 *${NOMBRE_TIENDA}*\n`;
    msg += `Pedido N° *${pedido.ticketNumber}*\n`;
    msg += `${fecha}\n`;
    msg += `- - - - - - - - - - - - - -\n`;
    pedido.items.forEach(it => {
        msg += `${it.qty}x ${it.title}\n`;
        msg += `   $${it.price.toLocaleString('es-AR')} c/u = $${it.subtotal.toLocaleString('es-AR')}\n`;
    });
    msg += `- - - - - - - - - - - - - -\n`;
    msg += `*TOTAL: $${pedido.total.toLocaleString('es-AR')}*\n\n`;
    msg += `¿Tienen disponibilidad para envío/retiro? 🙏`;
    return msg;
}

async function checkoutWhatsApp() {
    const pedido = await confirmarPedido('A coordinar por WhatsApp');
    if (!pedido) return;

    const mensaje = armarTicketTexto(pedido);
    const url = `https://wa.me/${WHATSAPP_PHONE}?text=${encodeURIComponent(mensaje)}`;

    cart = {};
    updateCart();
    toggleCart(false);
    window.open(url, '_blank');
}

async function checkoutOnline() {
    // Placeholder: acá se conecta más adelante Mercado Pago / pasarela.
    // Ya queda armada la reserva de stock y el pedido en Firestore,
    // así que integrar el pago después es solo agregar el cobro real.
    const pedido = await confirmarPedido('Pago online');
    if (!pedido) return;

    alert(`Pedido N° ${pedido.ticketNumber} registrado. La pasarela de pago se conecta próximamente — por ahora coordiná el pago por WhatsApp.`);
    cart = {};
    updateCart();
    toggleCart(false);
}

window.addEventListener('DOMContentLoaded', init);
