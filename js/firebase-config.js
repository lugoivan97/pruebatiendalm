// ==========================================================
// CONFIGURACIÓN DE FIREBASE
// ==========================================================
// Reemplazá estos valores por los que te dio la consola de
// Firebase al crear tu app web (Paso 1 de la guía).
// Este archivo se puede subir al repo sin problema: estos
// datos NO son secretos, la seguridad real la dan las
// Reglas de Firestore (firestore.rules) y el login de admin.
// ==========================================================

const firebaseConfig = {
    apiKey: "AIzaSyAj1peULcE7sbc4K-IES51FxlHiNvyYyUg",
    authDomain: "las-marias-escobar.firebaseapp.com",
    projectId: "las-marias-escobar",
    storageBucket: "las-marias-escobar.firebasestorage.app",
    messagingSenderId: "210041491432",
    appId: "1:210041491432:web:dfad011cbe6f9a1dbf9e5d"
};

firebase.initializeApp(firebaseConfig);
const db = firebase.firestore();
const auth = firebase.auth();

// Número de WhatsApp del negocio (con código de país, sin + ni espacios)
const WHATSAPP_PHONE = "5491112345678";

// Nombre de la tienda, usado en el ticket
const NOMBRE_TIENDA = "LAS MARIAS";
