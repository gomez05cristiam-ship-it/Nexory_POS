// src/views/adminController.js
import { logout } from '../auth/authService.js';
import { getEmpresaByAdmin } from '../firestore/empresaService.js';
import { auth, onAuthStateChanged } from '../firebase/firebase.js';
import { getDoc, doc } from 'https://www.gstatic.com/firebasejs/10.11.0/firebase-firestore.js';
import { db } from '../firebase/firebase.js';

// Función para mostrar el nombre de la empresa
async function cargarNombreEmpresa(uid) {
  try {
    const docRef = doc(db, 'empresas', uid);
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
      const data = docSnap.data();
      const nombre = mostrarNombreEmpresa(data.nombre);
      document.getElementById('empresaId').textContent = nombre;
    } else {
      console.warn("No se encontró la empresa con UID:", uid);
      document.getElementById('empresaId').textContent = 'Empresa no encontrada';
    }
  } catch (error) {
    console.error("Error al obtener la empresa:", error);
    document.getElementById('empresaId').textContent = 'Error al cargar empresa';
  }
}

const mostrarNombreEmpresa = (nombreEmpresa) => {
  if (!nombreEmpresa) return 'Nexory POS';
  return nombreEmpresa.charAt(0).toUpperCase() + nombreEmpresa.slice(1);
};

const formatAdminName = (email) => {
  if (!email) return 'Administrador';
  const username = email.split('@')[0];
  return username.charAt(0).toUpperCase() + username.slice(1);
};

const handleLogout = async () => {
  const logoutButton = document.getElementById('logoutBtn');
  try {
    logoutButton.disabled = true;
    logoutButton.innerHTML = '<span class="spinner"></span> Cerrando sesión...';

    const result = await logout();

    if (result.success) {
      window.location.href = '/index.html';
    } else {
      mostrarMensaje('Error al cerrar sesión. Intente nuevamente.', 'error');
    }
  } catch (error) {
    console.error('Error inesperado en logout:', error);
    mostrarMensaje('Ocurrió un error inesperado', 'error');
  } finally {
    logoutButton.disabled = false;
    logoutButton.textContent = 'Cerrar Sesión';
  }
};

const mostrarMensaje = (mensaje, tipo = 'error') => {
  const mensajeElement = document.createElement('div');
  mensajeElement.className = `mensaje-${tipo}`;
  mensajeElement.textContent = mensaje;

  const mensajeAnterior = document.querySelector(`.mensaje-${tipo}`);
  if (mensajeAnterior) {
    mensajeAnterior.remove();
  }

  document.body.appendChild(mensajeElement);

  setTimeout(() => {
    mensajeElement.remove();
  }, 5000);
};

const initializeAdminPanel = () => {
  onAuthStateChanged(auth, async (user) => {
    if (!user) {
      window.location.href = '/index.html';
      return;
    }

    document.getElementById('logoutBtn').addEventListener('click', handleLogout);
    document.getElementById('adminEmail').textContent = user.email;

    await cargarNombreEmpresa(user.uid); // Aquí usamos user.uid correctamente

    try {
      const empresaResult = await getEmpresaByAdmin(user.email);
      if (empresaResult.success) {
        document.getElementById('nombreEmpresa').textContent = empresaResult.data.nombreEmpresa || 'Nexory POS';
        document.getElementById('empresaId').textContent = `ID, ${mostrarNombreEmpresa(empresaResult.data.nombreEmpresa)}`;
        document.getElementById('bienvenidaAdmin').textContent =
          `Bienvenido, ${formatAdminName(user.email)}`;
      } else {
        mostrarMensaje('No se pudo obtener la información de la empresa', 'error');
      }
    } catch (error) {
      console.error('Error obteniendo datos de empresa:', error);
      mostrarMensaje('Error al cargar los datos', 'error');
    }
  });
};

document.addEventListener('DOMContentLoaded', initializeAdminPanel);
