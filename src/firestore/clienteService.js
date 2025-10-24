// firestore/clienteService.js
import {
  collection,
  addDoc,
  getDocs,
  getDoc,
  doc,
  updateDoc,
  deleteDoc,
  query,
  where,
  Timestamp
} from "https://www.gstatic.com/firebasejs/10.11.0/firebase-firestore.js";

import { db } from '../firestore/db.js';

// ==================== CREAR CLIENTE ====================
export async function addCliente(clienteData) {
  try {
    if (!clienteData.empresaId) {
      throw new Error('empresaId es requerido');
    }

    const nuevoCliente = {
      empresaId: clienteData.empresaId,
      tipoDocumento: clienteData.tipoDocumento || 'CC',
      numeroDocumento: clienteData.numeroDocumento,
      nombre: clienteData.nombre,
      telefono: clienteData.telefono || '',
      email: clienteData.email || '',
      direccion: clienteData.direccion || '',
      fechaCreacion: Timestamp.now(),
      activo: true
    };

    const docRef = await addDoc(collection(db, "clientes"), nuevoCliente);
    
    return {
      success: true,
      id: docRef.id,
      message: 'Cliente creado exitosamente'
    };
  } catch (error) {
    console.error('Error añadiendo cliente:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

// ==================== OBTENER TODOS LOS CLIENTES ====================
export async function getClientes(empresaId) {
  try {
    if (!empresaId) {
      throw new Error('empresaId es requerido');
    }

    const q = query(
      collection(db, "clientes"),
      where("empresaId", "==", empresaId),
      where("activo", "==", true)
    );
    
    const snapshot = await getDocs(q);
    const clientes = [];

    snapshot.forEach(doc => {
      clientes.push({
        id: doc.id,
        ...doc.data()
      });
    });

    return {
      success: true,
      data: clientes
    };
  } catch (error) {
    console.error('Error obteniendo clientes:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

// ==================== OBTENER CLIENTE POR ID ====================
export async function getCliente(clienteId) {
  try {
    const docRef = doc(db, "clientes", clienteId);
    const docSnap = await getDoc(docRef);

    if (!docSnap.exists()) {
      throw new Error('Cliente no encontrado');
    }

    return {
      success: true,
      data: {
        id: docSnap.id,
        ...docSnap.data()
      }
    };
  } catch (error) {
    console.error('Error obteniendo cliente:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

// ==================== BUSCAR CLIENTE POR DOCUMENTO ====================
export async function getClienteByDocumento(empresaId, numeroDocumento) {
  try {
    if (!empresaId || !numeroDocumento) {
      throw new Error('empresaId y numeroDocumento son requeridos');
    }

    const q = query(
      collection(db, "clientes"),
      where("empresaId", "==", empresaId),
      where("numeroDocumento", "==", numeroDocumento),
      where("activo", "==", true)
    );
    
    const snapshot = await getDocs(q);

    if (snapshot.empty) {
      return {
        success: false,
        error: 'Cliente no encontrado'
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
    console.error('Error buscando cliente:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

// ==================== ACTUALIZAR CLIENTE ====================
export async function updateCliente(clienteId, clienteData) {
  try {
    const docRef = doc(db, "clientes", clienteId);
    
    const datosActualizados = {
      tipoDocumento: clienteData.tipoDocumento,
      numeroDocumento: clienteData.numeroDocumento,
      nombre: clienteData.nombre,
      telefono: clienteData.telefono || '',
      email: clienteData.email || '',
      direccion: clienteData.direccion || '',
      fechaActualizacion: Timestamp.now()
    };

    await updateDoc(docRef, datosActualizados);

    return {
      success: true,
      message: 'Cliente actualizado exitosamente'
    };
  } catch (error) {
    console.error('Error actualizando cliente:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

// ==================== ELIMINAR CLIENTE (SOFT DELETE) ====================
export async function deleteCliente(clienteId) {
  try {
    const docRef = doc(db, "clientes", clienteId);
    
    await updateDoc(docRef, {
      activo: false,
      fechaEliminacion: Timestamp.now()
    });

    return {
      success: true,
      message: 'Cliente eliminado exitosamente'
    };
  } catch (error) {
    console.error('Error eliminando cliente:', error);
    return {
      success: false,
      error: error.message
    };
  }
}