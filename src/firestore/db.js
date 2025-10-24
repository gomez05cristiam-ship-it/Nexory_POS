// db.js

// ========== IMPORTACIONES ==========
import {
  collection, increment, addDoc, getDocs, query, where,
  doc, deleteDoc, updateDoc, getDoc, getFirestore, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.11.0/firebase-firestore.js";

import { app } from '../firebase/firebase.js'; // Inicialización de Firebase App
import * as XLSX from 'https://cdn.sheetjs.com/xlsx-0.19.3/package/xlsx.mjs';

// ========== FIRESTORE ==========
export const db = getFirestore(app);

// ========== FUNCIONES AUXILIARES ==========
const escapeXml = (str) => {
  return str.replace(/[<>&'"]/g, function (c) {
    switch (c) {
      case '<': return '&lt;';
      case '>': return '&gt;';
      case '&': return '&amp;';
      case '\'': return '&apos;';
      case '"': return '&quot;';
      default: return c;
    }
  });
};

// ========== CRUD INVENTARIO ==========

export async function getProducto(productoId) {
  try {
    if (!productoId || typeof productoId !== 'string') {
      throw new Error('ID de producto inválido');
    }

    const productoRef = doc(db, 'inventario', productoId);
    const productoSnap = await getDoc(productoRef);

    if (!productoSnap.exists()) {
      return { success: false, error: 'Producto no encontrado' };
    }

    return { 
      success: true, 
      data: { 
        id: productoSnap.id,
        ...productoSnap.data()
      }
    };
  } catch (error) {
    console.error("Error en getProducto:", error);
    return { success: false, error: error.message };
  }
}



export async function getProductos(empresaId) {
  try {
    const productosRef = collection(db, 'inventario'); // ✅ usamos 'inventario' en todo el proyecto
    const q = query(productosRef, where('empresaId', '==', empresaId));
    const querySnapshot = await getDocs(q);

    const productos = querySnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));

    return { success: true, data: productos };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

export async function addProducto(producto, empresaId) {
  try {
    const docRef = await addDoc(collection(db, "inventario"), {
      nombre: producto.nombre.trim(),
      precio: parseFloat(producto.precio),
      codigo: producto.codigo || '',
      categoria: producto.categoria || '',
      stock: !isNaN(producto.stock) ? parseInt(producto.stock) : 0,
      empresaId,
      fechaCreacion: new Date()
    });
    return { success: true, id: docRef.id };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

export async function deleteProducto(id) {
  try {
    await deleteDoc(doc(db, "inventario", id));
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

export async function updateProductoStock(productoId, cantidadDelta) {
  try {
    const productoRef = doc(db, 'inventario', productoId);
    await updateDoc(productoRef, {
      stock: increment(cantidadDelta)
    });
    return { success: true };
  } catch (error) {
    console.error('Error actualizando stock:', error);
    return { success: false, error: error.message };
  }
}

// NUEVA FUNCIÓN: Para actualizar todos los campos del producto
export async function updateProducto(productoId, updates) {
  try {
    const productoRef = doc(db, 'inventario', productoId);
    
    // Preparar datos asegurando tipos correctos
    const datosActualizados = {};
    
    if (updates.nombre !== undefined) {
      datosActualizados.nombre = updates.nombre;
    }
    if (updates.precio !== undefined) {
      datosActualizados.precio = parseFloat(updates.precio);
    }
    if (updates.codigo !== undefined) {
      datosActualizados.codigo = updates.codigo;
    }
    if (updates.categoria !== undefined) {
      datosActualizados.categoria = updates.categoria;
    }
    if (updates.stock !== undefined) {
      datosActualizados.stock = parseInt(updates.stock);
    }
    
    await updateDoc(productoRef, datosActualizados);
    
    return {
      success: true,
      message: 'Producto actualizado correctamente'
    };
  } catch (error) {
    console.error('Error actualizando producto:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

// ========== IMPORTACIÓN / EXPORTACIÓN ==========
export async function importarProductosDesdeExcel(file, empresaId) {
  try {
    const data = await file.arrayBuffer();
    const workbook = XLSX.read(data);
    const worksheet = workbook.Sheets[workbook.SheetNames[0]];
    const jsonData = XLSX.utils.sheet_to_json(worksheet);

    const productosValidos = jsonData.filter(item => item.nombre && !isNaN(item.precio));

    await Promise.all(productosValidos.map(producto =>
      addProducto({
        nombre: producto.nombre,
        precio: producto.precio,
        codigo: producto.codigo || '',
        categoria: producto.categoria || '',
        stock: !isNaN(producto.stock) ? parseInt(producto.stock) : 0
      }, empresaId)
    ));

    return {
      success: true,
      total: jsonData.length,
      importados: productosValidos.length,
      errores: jsonData.length - productosValidos.length
    };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

export async function exportarProductosAExcel(empresaId) {
  try {
    const result = await getProductos(empresaId);
    if (!result.success) throw new Error(result.error);

    const productos = result.data.map(p => ({
      nombre: p.nombre,
      precio: p.precio,
      codigo: p.codigo || '',
      categoria: p.categoria || '',
      stock: p.stock || 0,
      // ✅ CORREGIDO: Convertir Timestamp de Firebase a Date
      fechaCreacion: p.fechaCreacion?.seconds 
        ? new Date(p.fechaCreacion.seconds * 1000).toLocaleDateString('es-CO')
        : ''
    }));

    const worksheet = XLSX.utils.json_to_sheet(productos);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Productos");

    XLSX.writeFile(workbook, `inventario_${empresaId}_${new Date().toISOString().split('T')[0]}.xlsx`);
    return { success: true };
  } catch (error) {
    console.error('Error en exportarProductosAExcel:', error);
    return { success: false, error: error.message };
  }
}

export async function exportarProductosAXML(empresaId) {
  try {
    const result = await getProductos(empresaId);
    if (!result.success) throw new Error(result.error);

    let xml = '<?xml version="1.0" encoding="UTF-8"?>\n<inventario>\n';
    result.data.forEach(producto => {
      xml += `  <producto>\n`;
      xml += `    <nombre>${escapeXml(producto.nombre)}</nombre>\n`;
      xml += `    <precio>${producto.precio}</precio>\n`;
      xml += `    <codigo>${escapeXml(producto.codigo || '')}</codigo>\n`;
      xml += `    <categoria>${escapeXml(producto.categoria || '')}</categoria>\n`;
      xml += `    <stock>${producto.stock || 0}</stock>\n`;
      xml += `  </producto>\n`;
    });
    xml += '</inventario>';

    const blob = new Blob([xml], { type: 'application/xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `inventario_${empresaId}_${new Date().toISOString().split('T')[0]}.xml`;
    a.click();
    URL.revokeObjectURL(url);

    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// ========== CRUD EMPRESAS ==========
export async function addEmpresa(uid, nombreEmpresa, correoAdmin) {
  try {
    await addDoc(collection(db, "empresas"), {
      uid,
      nombreEmpresa,
      correoAdmin,
      fechaCreacion: new Date()
    });
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

export async function getEmpresaByAdmin(adminEmail) {
  try {
    const q = query(collection(db, "empresas"), where("correoAdmin", "==", adminEmail));
    const querySnapshot = await getDocs(q);

    if (querySnapshot.empty) {
      return { success: false, error: "Empresa no encontrada" };
    }

    return {
      success: true,
      data: {
        id: querySnapshot.docs[0].id,
        ...querySnapshot.docs[0].data()
      }
    };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// ========== CRUD VENTAS ==========
export async function addVenta(ventaData) {
  try {
    // Validación básica
    if (!ventaData.empresaId || !ventaData.productos || ventaData.productos.length === 0) {
      return { success: false, error: 'Datos de venta incompletos' };
    }

    // Registrar venta
    const ventaRef = await addDoc(collection(db, "ventas"), {
      ...ventaData,
      fecha: new Date(),
      estado: 'completada'
    });

    // Actualizar stocks (en paralelo)
    await Promise.all(
      ventaData.productos.map(p => 
        updateProductoStock(p.id, -p.cantidad)
      )
    );
    
    console.log('Venta registrada con ID:', ventaRef.id);
    return { success: true, id: ventaRef.id };
  } catch (error) {
    console.error("Error en addVenta:", error);
    return { success: false, error: error.message };
  }
}


// -------- registro de empleados --------

export async function addEmpleado(empresaId, empleadoData) {
  try {
    const ref = collection(db, `empresas/${empresaId}/empleados`);
    await addDoc(ref, {
      ...empleadoData,
      activo: true,
      fechaRegistro: serverTimestamp()
    });
    return { success: true };
  } catch (error) {
    console.error('Error al registrar empleado:', error);
    return { success: false, error };
  }
}

// -------- obtener empleados por empresa --------
export async function getEmpleadosByEmpresa(empresaId) {
  try {
    const empleadosRef = collection(db, `empresas/${empresaId}/empleados`);
    const snapshot = await getDocs(empleadosRef);

    const empleados = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));

    return { success: true, data: empleados };
  } catch (error) {
    console.error("Error en getEmpleadosByEmpresa:", error);
    return { success: false, error: error.message };
  }
}

// -------- obtener empleado por correo --------
export async function getEmpleadoByCorreo(correo) {
  try {
    // Buscamos en todas las empresas (opcionalmente podrías limitarlo)
    const empresasSnapshot = await getDocs(collection(db, "empresas"));
    
    for (const empresaDoc of empresasSnapshot.docs) {
      const empleadosRef = collection(db, `empresas/${empresaDoc.id}/empleados`);
      const q = query(empleadosRef, where("correo", "==", correo));
      const empleadosSnapshot = await getDocs(q);
      
      if (!empleadosSnapshot.empty) {
        const empleadoDoc = empleadosSnapshot.docs[0];
        return { 
          success: true, 
          data: { 
            empresaId: empresaDoc.id,
            id: empleadoDoc.id,
            ...empleadoDoc.data()
          } 
        };
      }
    }

    return { success: false, error: "Empleado no encontrado" };
  } catch (error) {
    console.error("Error en getEmpleadoByCorreo:", error);
    return { success: false, error: error.message };
  }
}

