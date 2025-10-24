// firestore/empleadoService.js
import {
  collection,
  addDoc,
  getDocs,
  getDoc,
  doc,
  query,
  where,
  updateDoc,
  deleteDoc,
  Timestamp
} from "https://www.gstatic.com/firebasejs/10.11.0/firebase-firestore.js";

import { 
  createUserWithEmailAndPassword,
  sendPasswordResetEmail
} from "https://www.gstatic.com/firebasejs/10.11.0/firebase-auth.js";

import { db, auth } from '../firebase/firebase.js';

// ==================== ROLES DISPONIBLES ====================
export const ROLES = {
  ADMIN: 'admin',
  CAJERO: 'cajero',
  MESERO: 'mesero',
  INVENTARIO: 'inventario'
};

// ==================== PERMISOS POR ROL ====================
export const PERMISOS = {
  admin: ['pos', 'inventario', 'ventas', 'clientes', 'personal', 'reportes', 'configuracion'],
  cajero: ['pos', 'ventas', 'clientes'],
  mesero: ['pos', 'ventas'],
  inventario: ['inventario', 'productos']
};

// ==================== CREAR EMPLEADO ====================
export async function addEmpleado(empresaId, empleadoData) {
  try {
    if (!empresaId) {
      throw new Error('empresaId es requerido');
    }

    // Validaciones
    if (!empleadoData.nombre || !empleadoData.correo || !empleadoData.rol) {
      throw new Error('Todos los campos son obligatorios');
    }

    if (!Object.values(ROLES).includes(empleadoData.rol)) {
      throw new Error('Rol inválido');
    }

    // Verificar si el correo ya existe
    const empleadoExistente = await getEmpleadoByCorreo(empleadoData.correo);
    if (empleadoExistente.success) {
      throw new Error('Ya existe un empleado con este correo');
    }

    // Generar contraseña temporal
    const passwordTemporal = generarPasswordTemporal();

    // Crear usuario en Firebase Auth
    let userId;
    try {
      const userCredential = await createUserWithEmailAndPassword(
        auth,
        empleadoData.correo,
        passwordTemporal
      );
      userId = userCredential.user.uid;

      // Enviar email para restablecer contraseña
      await sendPasswordResetEmail(auth, empleadoData.correo);
    } catch (authError) {
      console.error('Error creando usuario en Auth:', authError);
      throw new Error('Error al crear cuenta de usuario: ' + authError.message);
    }

    // Crear documento del empleado
    const nuevoEmpleado = {
      empresaId: empresaId,
      userId: userId,
      nombre: empleadoData.nombre,
      correo: empleadoData.correo.toLowerCase(),
      rol: empleadoData.rol,
      telefono: empleadoData.telefono || '',
      direccion: empleadoData.direccion || '',
      fechaContratacion: Timestamp.now(),
      activo: true,
      primerAcceso: true // Para forzar cambio de contraseña
    };

    const docRef = await addDoc(collection(db, "empleados"), nuevoEmpleado);
    
    return {
      success: true,
      id: docRef.id,
      passwordTemporal: passwordTemporal,
      message: 'Empleado creado exitosamente. Se ha enviado un correo para establecer su contraseña.'
    };
  } catch (error) {
    console.error('Error añadiendo empleado:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

// ==================== GENERAR PASSWORD TEMPORAL ====================
function generarPasswordTemporal() {
  const caracteres = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  let password = '';
  for (let i = 0; i < 10; i++) {
    password += caracteres.charAt(Math.floor(Math.random() * caracteres.length));
  }
  return password;
}

// ==================== OBTENER EMPLEADOS POR EMPRESA ====================
export async function getEmpleados(empresaId) {
  try {
    if (!empresaId) {
      throw new Error('empresaId es requerido');
    }

    const q = query(
      collection(db, "empleados"),
      where("empresaId", "==", empresaId),
      where("activo", "==", true)
    );
    
    const snapshot = await getDocs(q);
    const empleados = [];

    snapshot.forEach(doc => {
      empleados.push({
        id: doc.id,
        ...doc.data()
      });
    });

    return {
      success: true,
      data: empleados
    };
  } catch (error) {
    console.error('Error obteniendo empleados:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

// ==================== OBTENER EMPLEADO POR ID ====================
export async function getEmpleado(empleadoId) {
  try {
    const docRef = doc(db, "empleados", empleadoId);
    const docSnap = await getDoc(docRef);

    if (!docSnap.exists()) {
      throw new Error('Empleado no encontrado');
    }

    return {
      success: true,
      data: {
        id: docSnap.id,
        ...docSnap.data()
      }
    };
  } catch (error) {
    console.error('Error obteniendo empleado:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

// ==================== OBTENER EMPLEADO POR CORREO ====================
export async function getEmpleadoByCorreo(correo) {
  try {
    const q = query(
      collection(db, "empleados"),
      where("correo", "==", correo.toLowerCase()),
      where("activo", "==", true)
    );
    
    const snapshot = await getDocs(q);

    if (snapshot.empty) {
      return {
        success: false,
        error: 'Empleado no encontrado'
      };
    }

    const doc = snapshot.docs[0];
    return {
      success: true,
      data: {
        id: doc.id,
        ...doc.data()
      }
    };
  } catch (error) {
    console.error('Error buscando empleado:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

// ==================== OBTENER EMPLEADO POR USER ID ====================
export async function getEmpleadoByUserId(userId) {
  try {
    const q = query(
      collection(db, "empleados"),
      where("userId", "==", userId),
      where("activo", "==", true)
    );
    
    const snapshot = await getDocs(q);

    if (snapshot.empty) {
      return {
        success: false,
        error: 'Empleado no encontrado'
      };
    }

    const doc = snapshot.docs[0];
    return {
      success: true,
      data: {
        id: doc.id,
        ...doc.data()
      }
    };
  } catch (error) {
    console.error('Error buscando empleado:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

// ==================== ACTUALIZAR EMPLEADO ====================
export async function updateEmpleado(empleadoId, empleadoData) {
  try {
    const docRef = doc(db, "empleados", empleadoId);
    
    const datosActualizados = {
      nombre: empleadoData.nombre,
      rol: empleadoData.rol,
      telefono: empleadoData.telefono || '',
      direccion: empleadoData.direccion || '',
      fechaActualizacion: Timestamp.now()
    };

    await updateDoc(docRef, datosActualizados);

    return {
      success: true,
      message: 'Empleado actualizado exitosamente'
    };
  } catch (error) {
    console.error('Error actualizando empleado:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

// ==================== ELIMINAR EMPLEADO (SOFT DELETE) ====================
export async function deleteEmpleado(empleadoId) {
  try {
    const docRef = doc(db, "empleados", empleadoId);
    
    await updateDoc(docRef, {
      activo: false,
      fechaEliminacion: Timestamp.now()
    });

    return {
      success: true,
      message: 'Empleado eliminado exitosamente'
    };
  } catch (error) {
    console.error('Error eliminando empleado:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

// ==================== VERIFICAR PERMISOS ====================
export function tienePermiso(rol, modulo) {
  if (!PERMISOS[rol]) {
    return false;
  }
  return PERMISOS[rol].includes(modulo);
}

// ==================== MARCAR PRIMER ACCESO COMPLETADO ====================
export async function completarPrimerAcceso(empleadoId) {
  try {
    const docRef = doc(db, "empleados", empleadoId);
    await updateDoc(docRef, {
      primerAcceso: false,
      fechaPrimerAcceso: Timestamp.now()
    });

    return { success: true };
  } catch (error) {
    console.error('Error actualizando primer acceso:', error);
    return {
      success: false,
      error: error.message
    };
  }
}