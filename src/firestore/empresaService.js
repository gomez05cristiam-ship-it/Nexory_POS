
import { db } from '../firebase/firebase.js'; // Asegúrate de que la ruta sea correcta
import {
  doc,
  setDoc,
  getDoc,
  collection,
  query,
  where,
  getDocs
} from "https://www.gstatic.com/firebasejs/10.11.0/firebase-firestore.js"; // ✅ importante

export const createEmpresa = async (userId, empresaData) => {
  try {
    await setDoc(doc(db, "empresas", userId), {
      ...empresaData,
      createdAt: new Date()
    });
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message }; 
  }
};

export const getEmpresaByUser = async (userId) => {
  try {
    const docRef = doc(db, "empresas", userId);
    const docSnap = await getDoc(docRef);
    
    if (docSnap.exists()) {
      return { success: true, data: docSnap.data() };
    } else {
      return { success: false, error: "No existe la empresa" };
    }
  } catch (error) {
    return { success: false, error: error.message };
  }
};

// ... otras funciones ...

export async function getEmpresaByAdmin(adminIdentifier) {
  try {
    // Normalizar el identificador (email o UID)
    const identifier = typeof adminIdentifier === 'string' 
      ? adminIdentifier.toLowerCase().trim()
      : adminIdentifier;
    
    console.log('🔍 Consultando Firestore con:', identifier);
    
    const q = query(
      collection(db, "empresas"), 
      where("correoAdmin", "==", identifier)
    );
    
    const querySnapshot = await getDocs(q);
    
    if (querySnapshot.empty) {
      console.log('❌ No se encontró empresa con correoAdmin:', identifier);
      return { success: false, error: "Empresa no encontrada" };
    }
    
    const doc = querySnapshot.docs[0];
    const data = doc.data();
    
    // Log para ver qué datos vienen de Firebase
    console.log('📦 Datos completos de la empresa:', data);
    
    // CORREGIDO: Intentar múltiples nombres de campo
    const nombreEmpresa = data.nombreEmpresa || 
                         data.nombre || 
                         data.razonSocial || 
                         data.nombreComercial || 
                         'Sin nombre';
    
    const empresaData = {
      id: doc.id,
      empresaId: doc.id, // Agregamos ambos por compatibilidad
      nombre: nombreEmpresa,
      nombreEmpresa: nombreEmpresa, // También ambos
      correoAdmin: data.correoAdmin,
      // Incluir todos los demás campos que puedan existir
      ...data
    };
    
    console.log('✅ Empresa encontrada:', empresaData);
    
    return {
      success: true,
      data: empresaData
    };
  } catch (error) {
    console.error("❌ Error en getEmpresaByAdmin:", error);
    return { success: false, error: error.message };
  }
}


export async function getEmpresaById(empresaId) {
  try {
    const docRef = doc(db, 'empresas', empresaId); // ✅ sintaxis modular
    const docSnap = await getDoc(docRef);          // ✅ sintaxis modular

    if (!docSnap.exists()) {
      return { success: false, error: 'Empresa no encontrada' };
    }

    return {
      success: true,
      data: {
        id: docSnap.id,
        ...docSnap.data()
      }
    };
  } catch (error) {
    console.error('Error obteniendo empresa por ID:', error);
    return { success: false, error: error.message };
  }
}
