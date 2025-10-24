console.log('✅ loginController.js cargado');

import { login, register } from '@/auth/authService.js';
import { getFirestore, addDoc, collection } from "https://www.gstatic.com/firebasejs/10.11.0/firebase-firestore.js";
import { doc, setDoc } from "https://www.gstatic.com/firebasejs/10.11.0/firebase-firestore.js";



// Asegúrate de que `initializeApp()` ya fue ejecutado antes de esto
import { app } from '@/firebase/firebase.js'; // Ajusta la ruta según donde esté tu firebase.js

const db = getFirestore(app);


export const setupAuthForms = () => {
  const loginForm = document.getElementById('loginForm');
  const registerForm = document.getElementById('formRegistroEmpresa');
  
  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      console.log('➡️ Submit interceptado correctamente');
      const email = e.target.email.value;
      const password = e.target.password.value;
      console.log('🧪 Email y password:', email, password);
      const button = e.target.querySelector('button[type="submit"]');
      
      try {
        button.disabled = true;
        button.innerHTML = '<span class="spinner">Cargando...</span>';
        
        const result = await login(email, password);
        console.log('🔐 Resultado del login:', result);
        
        if (result.success) {
          window.location.href = '/admin.html';
        } else {
          showAlert(result.error, 'error');
        }
      } catch (error) {
        showAlert('Error inesperado', 'error');
        console.error('❌ Error en login:', error);
      } finally {
        button.disabled = false;
        button.textContent = 'Iniciar Sesión';
        console.log('🧪 Resultado login:', result);

      }
    });
  }

  if (registerForm) {
    registerForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = e.target.emailRegister.value;
      const password = e.target.passwordRegister.value;
      const companyName = e.target.nombreEmpresaRegister.value;
      const button = e.target.registerBtn;
      
      try {
        button.disabled = true;
        button.innerHTML = '<span class="spinner">Registrando...</span>';
        
        // 1. Registrar usuario
        const authResult = await register(email, password, companyName);
        
        if (!authResult.success) throw new Error(authResult.error);
        
        // 2. Crear empresa en Firestore
        await setDoc(doc(db, 'empresas', authResult.user.uid), {
          nombre: companyName,
          correoAdmin: email,
          fechaCreacion: new Date()
      });
        
        showAlert('Registro exitoso! Redirigiendo...', 'success');
        setTimeout(() => { window.location.href = 'index.html'}, 2000);
      } catch (error) {
        showAlert(error.message, 'error');
        console.error(error);
      } finally {
        button.disabled = false;
        button.textContent = 'Registrar';
      }
    });
  }
};

function showAlert(message, type) {
  const alertDiv = document.createElement('div');
  alertDiv.className = `alert ${type}`;
  alertDiv.textContent = message;
  
  const container = document.getElementById('mensajes') || document.body;
  container.innerHTML = '';
  container.appendChild(alertDiv);
  
  setTimeout(() => alertDiv.remove(), 5000);
}

// Inicialización cuando el DOM esté listo
document.addEventListener('DOMContentLoaded', setupAuthForms);