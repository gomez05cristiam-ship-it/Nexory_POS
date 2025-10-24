// Importar Firebase
import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js";
import { getAnalytics } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-analytics.js";
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";
import { getFirestore, doc, setDoc } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";

// Configuración Firebase
const firebaseConfig = {
  apiKey: "AIzaSyDTyra-tKcaTcyOix0S2AYsadcX9seT0iE",
  authDomain: "nexorypos.firebaseapp.com",
  projectId: "nexorypos",
  storageBucket: "nexorypos.appspot.com",
  messagingSenderId: "481053263538",
  appId: "1:481053263538:web:296595471f371174f6ebab",
  measurementId: "G-16PZHH38KC"
};

// Inicializar Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);
const auth = getAuth(app);
const db = getFirestore(app);

// Mostrar modal login
function mostrarLogin() {
  document.getElementById("loginModal").style.display = "flex";
}

// Mostrar modal registro
function mostrarRegistro() {
  document.getElementById("registroModal").style.display = "flex";
}

// Cerrar modales
function cerrarModal() {
  document.getElementById("loginModal").style.display = "none";
  document.getElementById("registroModal").style.display = "none";
}

// Registrar nuevo usuario
function registrar() {
  const usuario = document.getElementById("userRegister").value;
  const email = document.getElementById("emailRegister").value;
  const password = document.getElementById("passRegister").value;
  const empresa = document.getElementById("nomEmpresa").value;

  if (usuario && email && password && empresa) {
    createUserWithEmailAndPassword(auth, email, password)
      .then(async (userCredential) => {
        const user = userCredential.user;

        // Guardar datos adicionales en Firestore
        await setDoc(doc(db, "usuarios", user.uid), {
          usuario: usuario,
          email: email,
          empresa: empresa,
          tipo: "Administrador",
          creado: new Date()
        });

        // Guardar en localStorage
        localStorage.setItem("usuarioLogueado", usuario);
        localStorage.setItem("empresa", empresa);

        alert("Registro exitoso");
        window.location.href = "admin.html"; 
      })
      .catch((error) => {
        alert("Error: " + error.message);
      });
  } else {
    alert("Por favor, completa todos los campos");
  }
}

// Iniciar sesión
function login() {
  const email = document.getElementById("emailLogin").value;
  const password = document.getElementById("passLogin").value;

  if (email && password) {
    signInWithEmailAndPassword(auth, email, password)
      .then((userCredential) => {
        const user = userCredential.user;

        // Guardar en localStorage
        localStorage.setItem("usuarioLogueado", user.email);
        alert("Bienvenido");
        window.location.href = "admin.html";
      })
      .catch((error) => {
        alert("Error: " + error.message);
      });
  } else {
    alert("Por favor, completa todos los campos");
  }
}

// Exportar funciones al navegador
window.mostrarLogin = mostrarLogin;
window.mostrarRegistro = mostrarRegistro;
window.cerrarModal = cerrarModal;
window.registrar = registrar;
window.login = login;
