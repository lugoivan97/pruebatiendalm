// LECTOR AUTOMÁTICO DE ARCHIVO ppp.csv (GBK POS ENCODING)
function cargarCSVDirecto(event) {
    const file = event.target.files[0];
    const statusEl = document.getElementById('status-message');
    if (!file) return;

    const reader = new FileReader();

    // Leer con la codificación GBK del software de caja
    reader.readAsText(file, 'gbk');

    reader.onload = function (e) {
        const text = e.target.result;
        const lines = text.split(/\r\n|\n/);

        if (lines.length < 2) {
            alert('El archivo CSV está vacío o sin registros.');
            return;
        }

        const headers = lines[0].split(',').map(h => h.replace(/"/g, '').trim());

        const idxBarcode = headers.indexOf('商品条码');
        const idxTitle = headers.indexOf('商品名称');
        const idxCategory = headers.indexOf('分类');
        const idxPrice = headers.indexOf('零售价');
        const idxUnit = headers.indexOf('单位');

        const nuevosProductos = [];

        for (let i = 1; i < lines.length; i++) {
            if (!lines[i].trim()) continue;

            const cols = lines[i].split(',').map(c => c.replace(/"/g, '').trim());

            const barcode = cols[idxBarcode] || `PROD-${i}`;
            const rawTitle = cols[idxTitle] || 'Producto';
            const category = cols[idxCategory] || 'GENERAL';
            const price = parseFloat(cols[idxPrice]) || 0;
            const unit = (cols[idxUnit] && cols[idxUnit] !== 'nan') ? `(${cols[idxUnit]})` : '';

            const fullTitle = `${rawTitle} ${unit}`.trim();

            nuevosProductos.push({
                id: barcode,
                title: fullTitle,
                category: category.toUpperCase(),
                price: price,
                img: 'https://images.unsplash.com/photo-1588964895597-cfccd6e2dbf9?auto=format&fit=crop&w=400&q=80'
            });
        }

        if (nuevosProductos.length > 0) {
            localStorage.setItem('autoservicio_productos', JSON.stringify(nuevosProductos));
            if (statusEl) {
                statusEl.style.color = 'green';
                statusEl.innerText = `✅ ¡Éxito! Se actualizaron ${nuevosProductos.length} productos en la tienda.`;
            }
            alert(`¡Éxito! Se importaron ${nuevosProductos.length} productos correctamente.`);
        } else {
            alert('No se encontraron productos válidos.');
        }
    };
}

function restablecerPredeterminados() {
    if (confirm('¿Deseas borrar los datos importados y volver a la lista inicial de prueba?')) {
        localStorage.removeItem('autoservicio_productos');
        const statusEl = document.getElementById('status-message');
        if (statusEl) {
            statusEl.style.color = '#333';
            statusEl.innerText = '🔄 Se han restablecido los datos predeterminados.';
        }
        alert('Se restablecieron los productos por defecto.');
    }
}
// INICIALIZAR BASE DE DATOS DE IMÁGENES (IndexedDB)
let db;
const request = indexedDB.open("AutoservicioDB", 1);

request.onupgradeneeded = (e) => {
    db = e.target.result;
    if (!db.objectStoreNames.contains('imagenes')) {
        db.createObjectStore('imagenes', { keyPath: 'id' });
    }
};
request.onsuccess = (e) => { db = e.target.result; };

// FUNCIÓN PARA GUARDAR LA FOTO VINCULADA AL CÓDIGO
function guardarFotoDB() {
    const barcode = document.getElementById('img-barcode').value.trim();
    const fileInput = document.getElementById('img-file');
    const statusEl = document.getElementById('img-status');

    if (!barcode || !fileInput.files[0]) {
        alert('Por favor, ingresá el código de barras y seleccioná una imagen.');
        return;
    }

    const reader = new FileReader();
    reader.onload = function(e) {
        const base64Image = e.target.result;
        
        const transaction = db.transaction(['imagenes'], 'readwrite');
        const store = transaction.objectStore('imagenes');
        
        // Guardar en la DB vinculando código e imagen
        store.put({ id: barcode, data: base64Image });

        transaction.oncomplete = () => {
            statusEl.style.color = 'green';
            statusEl.innerText = `✅ ¡Foto vinculada con éxito al producto ${barcode}!`;
            document.getElementById('img-barcode').value = '';
            fileInput.value = '';
            setTimeout(() => statusEl.innerText = '', 4000);
        };
        
        transaction.onerror = () => {
            statusEl.style.color = 'red';
            statusEl.innerText = '❌ Error al guardar la imagen.';
        };
    };
    reader.readAsDataURL(fileInput.files[0]); // Convierte imagen a texto seguro
}
function mostrarNombreArchivo(event) {
    const file = event.target.files[0];
    const nameSpan = document.getElementById('file-name');
    if (nameSpan) {
        nameSpan.innerText = file ? `📎 ${file.name}` : 'Ningún archivo seleccionado';
    }
}