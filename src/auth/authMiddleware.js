// src/auth/authMiddleware.js

import {
  setPersistence,
  browserLocalPersistence,
  onAuthStateChanged
} from 'https://www.gstatic.com/firebasejs/10.11.0/firebase-auth.js';
import { auth } from '../firebase/firebase.js';
import { getEmpleadoByCorreo } from '../firestore/db.js';
import { getEmpresaByAdmin } from '../firestore/empresaService.js';

// ==================== CONFIGURACIÓN INICIAL (ya existía) ====================
setPersistence(auth, browserLocalPersistence)
  .then(() => {
    console.log("Persistencia configurada correctamente");
  })
  .catch((error) => {
    console.error("Error al configurar persistencia:", error);
  });

/**
 * Configura la persistencia del usuario autenticado.
 * Esto asegura que la sesión persista entre recargas del navegador.
 */
export async function configurarPersistencia() {
  try {
    await setPersistence(auth, browserLocalPersistence);
    console.log("Persistencia configurada correctamente.");
  } catch (error) {
    console.error("Error al configurar persistencia:", error);
  }
}

/**
 * Escucha cambios en el estado de autenticación.
 * Útil para proteger rutas o vistas que requieren login.
 * MEJORADA: Ahora también retorna información del rol
 */
export function checkAuth() {
  return new Promise((resolve) => {
    onAuthStateChanged(auth, async (user) => {
      if (user) {
        // Obtener información adicional del usuario
        const userInfo = await getUserInfo(user);
        
        resolve({ 
          isAuthenticated: true, 
          user,
          userInfo // Nueva: información del rol y permisos
        });
      } else {
        resolve({ 
          isAuthenticated: false, 
          user: null,
          userInfo: null
        });
      }
    });
  });
}

// ==================== NUEVA: Obtener información del usuario ====================
async function getUserInfo(user) {
  try {
    // Primero verificar si es administrador (dueño de empresa)
    const empresaResult = await getEmpresaByAdmin(user.email);
    
    if (empresaResult?.success) {
      return {
        tipo: 'admin',
        rol: 'admin',
        empresaId: empresaResult.data.id || empresaResult.data.empresaId,
        empresaNombre: empresaResult.data.nombre || empresaResult.data.nombreEmpresa,
        esAdmin: true
      };
    }

    // Si no es admin, buscar en empleados
    const empleadoData = await getEmpleadoByCorreo(user.email);
    
    if (empleadoData) {
      return {
        tipo: 'empleado',
        rol: empleadoData.rol,
        empresaId: empleadoData.empresaId,
        empleadoId: empleadoData.id,
        nombre: empleadoData.nombre,
        esAdmin: false
      };
    }

    // Si no se encuentra ni como admin ni como empleado
    return {
      tipo: 'desconocido',
      rol: null,
      esAdmin: false
    };

  } catch (error) {
    console.error('Error obteniendo info de usuario:', error);
    return {
      tipo: 'error',
      rol: null,
      esAdmin: false
    };
  }
}

// ==================== FUNCIÓN ORIGINAL (mantenida) ====================
/**
 * Redirige al usuario según su rol
 * ORIGINAL: Se mantiene exactamente como estaba
 */
export async function redirectPorRol(userEmail) {
  const empleadoData = await getEmpleadoByCorreo(userEmail);
  if (!empleadoData) return;

  switch (empleadoData.rol) {
    case 'cajero':
      location.href = '/src/views/pos.html';
      break;
    case 'mesero':
      location.href = '/src/views/mesas.html';
      break;
    case 'inventario':
      location.href = '/src/views/inventario.html';
      break;
    default:
      alert('Rol no reconocido');
  }
}

// ==================== NUEVA: Verificar si es administrador ====================
/**
 * Verifica si el usuario actual es administrador
 * @param {Object} user - Usuario de Firebase Auth
 * @returns {Promise<boolean>}
 */
export async function isAdmin(user) {
  try {
    if (!user) return false;
    
    const empresaResult = await getEmpresaByAdmin(user.email);
    return empresaResult?.success || false;
  } catch (error) {
    console.error('Error verificando admin:', error);
    return false;
  }
}

// ==================== NUEVA: Proteger páginas de administrador ====================
/**
 * Protege páginas que solo pueden acceder administradores
 * @param {string} redirectUrl - URL a donde redirigir si no es admin
 * @returns {Promise<Object|null>} - Información de autenticación o null
 */
export async function requireAdmin() {
  return new Promise((resolve, reject) => {
    const user = JSON.parse(localStorage.getItem('user'));
    const userInfo = JSON.parse(localStorage.getItem('userInfo'));

    if (!user || !userInfo) {
      console.warn('⚠️ No hay usuario logueado, redirigiendo...');
      window.location.href = 'index.html';
      return reject(new Error('Usuario no autenticado'));
    }

    if (userInfo.rol !== 'admin') {
      console.warn('⛔ Acceso denegado: no eres administrador');
      window.location.href = 'pos.html';
      return reject(new Error('Acceso denegado'));
    }

    resolve({ user, userInfo });
  });
}


// ==================== NUEVA: Proteger cualquier página con autenticación ====================
/**
 * Protege cualquier página requiriendo autenticación
 * @param {string} redirectUrl - URL a donde redirigir si no está autenticado
 * @returns {Promise<Object|null>}
 */
export async function requireAuth(redirectUrl = '/index.html') {
  const authResult = await checkAuth();
  
  if (!authResult.isAuthenticated) {
    alert('Debes iniciar sesión para acceder');
    window.location.href = redirectUrl;
    return null;
  }
  
  return authResult;
}

// ==================== NUEVA: Redirigir al dashboard según rol (mejorada) ====================
/**
 * Redirige al usuario a su dashboard correspondiente según rol
 */
export async function redirectToDashboard() {
  const authResult = await checkAuth();
  
  if (!authResult.isAuthenticated) {
    window.location.href = '/index.html';
    return;
  }

  const userInfo = authResult.userInfo;
  
  // Si es admin, va al admin
  if (userInfo.esAdmin) {
    window.location.href = '/admin.html';
    return;
  }
  
  // Si es empleado, usar la función original
  if (userInfo.tipo === 'empleado') {
    await redirectPorRol(authResult.user.email);
    return;
  }
  
  // Si no tiene rol definido
  alert('No se pudo determinar tu rol en el sistema');
  window.location.href = '/index.html';
}

// ==================== COMPATIBILIDAD: protectPage (alias de requireAuth) ====================
export async function protectPage(pageName = 'página protegida') {
  console.log(`🛡️ Verificando acceso a ${pageName}...`);
  return await requireAuth('/index.html');
}
