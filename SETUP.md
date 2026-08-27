# Las Marias — Guía de puesta en marcha

## 1. Dónde va cada archivo en tu repo

```
tu-repo/
├── css/
│   └── styles.css          → REEMPLAZA el actual
├── js/
│   ├── app.js               → REEMPLAZA el actual
│   ├── admin.js              → REEMPLAZA el actual
│   └── firebase-config.js    → ARCHIVO NUEVO
├── index.html                → REEMPLAZA el actual
└── admin.html                 → REEMPLAZA el actual
```

## 2. Activar el login de administrador (Firebase Authentication)

1. Andá a https://console.firebase.google.com/project/las-marias-escobar/authentication
2. Click en "Comenzar" (Get started).
3. En la lista de proveedores, elegí **Correo electrónico/contraseña** → activalo (el primer switch, "Habilitar") → Guardar.
4. Andá a la pestaña **Users** → **Add user** → cargá el email y contraseña con la que vas a entrar vos a `admin.html`. Guardala en un lugar seguro (es tu usuario y contraseña del panel).

## 3. Pegar las reglas de seguridad de Firestore

1. Andá a https://console.firebase.google.com/project/las-marias-escobar/firestore/rules
2. Borrá lo que hay y pegá el contenido del archivo `firestore.rules` que te adjunto.
3. Click en **Publicar**.

Esto es lo que hace que solo vos (logueado) puedas editar precios, stock y pedidos, mientras que cualquier cliente puede ver el catálogo y hacer un pedido, pero no tocar nada ajeno.

## 4. Cargar tu catálogo inicial

1. Subí los archivos a GitHub (reemplazando los viejos) y esperá que se publique la página.
2. Entrá a `tudominio.github.io/admin.html`, logueate con el usuario que creaste en el paso 2.
3. En la pestaña **Precios y Stock**, subí tu `ppp.csv` de la caja para cargar todo el catálogo de una.
4. **Importante:** los productos nuevos entran con stock en 0. Andá completando el stock real desde la tabla de abajo (o cargalo directamente en el CSV si tu caja exporta esa columna — avisame y lo sumo al lector).
5. En la pestaña **Fotos**, vinculá imágenes por código de barras a los productos que quieras.

## 5. Configurar tu número de WhatsApp

Abrí `js/firebase-config.js` y cambiá esta línea por tu número real (con código de país, sin `+` ni espacios):

```js
const WHATSAPP_PHONE = "5491112345678";
```

## 6. Qué mejoras quedaron ya armadas

- **Catálogo en tiempo real**: cambiás un precio en el panel y se actualiza solo en la tienda de todos tus clientes, sin que nadie tenga que refrescar.
- **Stock con reserva**: cuando alguien arma un pedido, el stock se "reserva" (no se lo pueden llevar dos personas a la vez); recién se descuenta del físico cuando vos marcás el pedido como Entregado. Si cancelás un pedido, el stock reservado se libera solo.
- **Indicadores de stock** en cada producto: "Sin stock" (no se puede comprar) y "¡Últimas X!" cuando queda poco.
- **Aumentos masivos de precio** por porcentaje, general o por categoría, con opción de redondear a $10.
- **Ticket de WhatsApp**: el mensaje que le llega al negocio ahora tiene formato de ticket (número de pedido, fecha, detalle y total prolijos). Ese mismo número de pedido queda guardado en la base, listo para cuando quieras sumarle cobro dentro de la app.
- **Panel de pedidos tipo tablero** con 4 columnas (Pendiente → Confirmado → Entregado / Cancelado) e historial completo (no se borra nada, solo cambia de estado).
- **Resumen** con cantidad de productos, productos sin stock y valor total del inventario.
- **Login de administrador** para que nadie que encuentre la URL de `admin.html` pueda tocar precios, stock o pedidos.

## 7. Ideas para más adelante (no incluidas todavía)

- Botón "Pagar con Mercado Pago" ya deja el pedido guardado y reservado; falta conectar la API real de cobro (Mercado Pago Checkout Pro es la más simple de sumar cuando quieras dar ese paso).
- Notificación automática (sonido / notificación push) en el panel cuando entra un pedido nuevo.
- Reporte de ventas por día/semana usando el historial de pedidos entregados.
- Multi-usuario en el panel (por ahora es un solo login; se puede sumar más de un email admin sin mucho esfuerzo).

Cualquiera de estas las armamos cuando quieras — avisame y seguimos.
