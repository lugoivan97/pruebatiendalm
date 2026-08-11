// PRODUCTOS BASE PREDETERMINADOS (FALLBACK)
const defaultProducts = [
    { id: '1', title: 'Aceite Girasol 1.5L', category: 'ALMACEN', price: 2450, img: 'https://images.unsplash.com/photo-1588964895597-cfccd6e2dbf9?auto=format&fit=crop&w=400&q=80' },
    { id: '2', title: 'Leche Entera 1L', category: 'LACTEOS', price: 1100, img: 'https://images.unsplash.com/photo-1528740561666-dc2479dc08ab?auto=format&fit=crop&w=400&q=80' },
    { id: '3', title: 'Gaseosa Cola 2.25L', category: 'BEBIDAS', price: 2800, img: 'https://images.unsplash.com/photo-1622483767028-3f66f32aef97?auto=format&fit=crop&w=400&q=80' },
    { id: '4', title: 'Jugo de Naranja 1L', category: 'BEBIDAS', price: 1650, img: 'https://images.unsplash.com/photo-1551024709-8f23befc6f87?auto=format&fit=crop&w=400&q=80' },
    { id: '5', title: 'Detergente Lavavajillas 500ml', category: 'LIMPIEZA', price: 1350, img: 'https://images.unsplash.com/photo-1584820927498-cfe5211fd8bf?auto=format&fit=crop&w=400&q=80' },
    { id: '6', title: 'Arroz Largo Fino 1kg', category: 'ALMACEN', price: 1200, img: 'https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=400&q=80' }
];

// ESTADOS DE LA APLICACIÓN
let productImages = {}; // Guardará las fotos de la base de datos
let productsData = [];
let cart = {};
let productQuantities = {};
let currentCategory = 'Todos';

// INICIALIZACIÓN
function init() {
    const savedProducts = localStorage.getItem('autoservicio_productos');
    if (savedProducts) {
        productsData = JSON.parse(savedProducts);
    } else {
        productsData = [...defaultProducts];
    }
    productsData.forEach(p => productQuantities[p.id] = 1);
    
    cargarImagenesDB(); // Llamamos a la DB antes de renderizar
}

function cargarImagenesDB() {
    const request = indexedDB.open("AutoservicioDB", 1);
    
    request.onupgradeneeded = (e) => {
        let tempDb = e.target.result;
        if (!tempDb.objectStoreNames.contains('imagenes')) {
            tempDb.createObjectStore('imagenes', { keyPath: 'id' });
        }
    };

    request.onsuccess = (e) => {
        let tempDb = e.target.result;
        if (!tempDb.objectStoreNames.contains('imagenes')) {
            finalizarCarga(); return;
        }
        
        const transaction = tempDb.transaction(['imagenes'], 'readonly');
        const store = transaction.objectStore('imagenes');
        const getAll = store.getAll();

        getAll.onsuccess = () => {
            // Guardamos las imágenes vinculadas en memoria
            getAll.result.forEach(imgObj => {
                productImages[imgObj.id] = imgObj.data; 
            });
            finalizarCarga();
        };
    };
    request.onerror = () => finalizarCarga();
}

function finalizarCarga() {
    renderCategories();
    renderProducts();
    updateCart();
}

// RENDERIZAR BOTONES DE CATEGORÍAS
function renderCategories() {
    const container = document.getElementById('categories-bar');
    if (!container) return;

    const categoriesSet = new Set(productsData.map(p => p.category));
    const categories = ['Todos', ...Array.from(categoriesSet)];

    container.innerHTML = categories.map(cat => `
        <button class="cat-btn ${cat === currentCategory ? 'active' : ''}" 
                onclick="selectCategory('${cat}', this)" type="button">
            ${cat}
        </button>
    `).join('');
}

// RENDERIZAR GRILLA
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

    grid.innerHTML = filtered.map(p => `
        <div class="product-card">
            <div>
                <img src="${productImages[p.id] || p.img}" class="product-img" alt="${p.title}">                <div class="product-title">${p.title}</div>
                <div class="product-price">$${p.price.toLocaleString('es-AR')}</div>
            </div>
            <div>
                <div class="qty-controls">
                    <button class="qty-btn" type="button" onclick="changeQty('${p.id}', -1)">-</button>
                    <span class="qty-val" id="qty-${p.id}">${productQuantities[p.id] || 1}</span>
                    <button class="qty-btn" type="button" onclick="changeQty('${p.id}', 1)">+</button>
                </div>
                <button class="add-btn" type="button" onclick="addToCart('${p.id}')">Agregar</button>
            </div>
        </div>
    `).join('');
}

function changeQty(id, delta) {
    let current = productQuantities[id] || 1;
    current += delta;
    if (current < 1) current = 1;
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

function filterProducts() {
    renderProducts();
}

function addToCart(id) {
    const qtyToAdd = productQuantities[id] || 1;
    if (cart[id]) {
        cart[id] += qtyToAdd;
    } else {
        cart[id] = qtyToAdd;
    }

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
        const product = productsData.find(p => p.id == id);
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
                    <button type="button" onclick="removeFromCart('${id}')" style="background:none; border:none; color:red; cursor:pointer; font-size:16px;">✕</button>
                </div>
            </div>
        `;
    });

    cartContainer.innerHTML = html;
    cartCountEl.innerText = totalItems;
    cartTotalEl.innerText = '$' + totalPrice.toLocaleString('es-AR');
}

function updateCartQty(id, delta) {
    if (cart[id]) {
        cart[id] += delta;
        if (cart[id] <= 0) {
            delete cart[id];
        }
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

function checkoutWhatsApp() {
    const itemIds = Object.keys(cart);
    if (itemIds.length === 0) {
        alert('El carrito está vacío');
        return;
    }

    const phone = "5491112345678";
    let message = "¡Hola! Quisiera realizar el siguiente pedido para el Autoservicio:\n\n";
    let total = 0;

    itemIds.forEach(id => {
        const p = productsData.find(item => item.id == id);
        if (p) {
            const qty = cart[id];
            const sub = p.price * qty;
            total += sub;
            message += `• ${qty}x ${p.title} ($${sub.toLocaleString('es-AR')})\n`;
        }
    });

    message += `\n*TOTAL: $${total.toLocaleString('es-AR')}*`;
    message += `\n\n¿Tienen disponibilidad para envío/retiro?`;

    const url = `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
    window.open(url, '_blank');
}

function checkoutOnline() {
    const itemIds = Object.keys(cart);
    if (itemIds.length === 0) {
        alert('El carrito está vacío');
        return;
    }
    alert('¡Redirigiendo a la pasarela de pagos segura!');
}

window.addEventListener('DOMContentLoaded', init);