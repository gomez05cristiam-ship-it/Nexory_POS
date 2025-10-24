import { checkAuth } from '../auth/authMiddleware.js';
import { configurarPersistencia } from '../auth/authMiddleware.js';

import { 
  getProductos, 
  addProducto, 
  deleteProducto, 
  updateProductoStock,
  updateProducto,
  importarProductosDesdeExcel,
  exportarProductosAExcel,
  exportarProductosAXML
} from '../firestore/db.js';



let currentEmpresaId = null;

document.addEventListener('DOMContentLoaded', async () => {
  try {
    // Configurar persistencia primero
    await configurarPersistencia();
    
    // Verificar autenticación
    const authResult = await checkAuth();
      console.log("Resultado de autenticación:", authResult);

    if (!authResult.isAuthenticated) {
      window.location.href = 'index.html';
      return;
    }

    currentEmpresaId = authResult.user.uid;

    console.log("ID de empresa establecido:", currentEmpresaId);
    
    await cargarProductos();
    
    // Event listeners
    document.getElementById('agregarProductoBtn').addEventListener('click', agregarProducto);
    document.getElementById('importarExcelBtn').addEventListener('click', () => document.getElementById('fileInput').click());
    document.getElementById('fileInput').addEventListener('change', importarDesdeExcel);
    document.getElementById('exportarExcelBtn').addEventListener('click', exportarAExcel);
    document.getElementById('exportarXmlBtn').addEventListener('click', exportarAXML);
    
    // Configurar etiquetas para tabla responsiva
    const headers = Array.from(document.querySelectorAll('#tablaProductos th')).map(th => th.textContent);
    document.querySelectorAll('#tablaProductos td').forEach((td, index) => {
      td.setAttribute('data-label', headers[index % headers.length]);
    });
  } catch (error) {
    console.error("Error en inicialización:", error);
    window.location.href = 'index.html';
  }
});

async function cargarProductos() {
  try {
    const productosBody = document.getElementById('productosBody');
    productosBody.innerHTML = '<tr><td colspan="6">Cargando productos...</td></tr>';
    
    const result = await getProductos(currentEmpresaId);
    console.log("Resultado de getProductos:", result);
    
    if (!result.success) throw new Error(result.error);
    
    productosBody.innerHTML = '';
    
    if (result.data.length === 0) {
      productosBody.innerHTML = '<tr><td colspan="6">No hay productos registrados</td></tr>';
      return;
    }
    
    result.data.forEach(producto => {
      const fila = document.createElement('tr');
      fila.innerHTML = `
        <td data-label="Nombre">${producto.nombre}</td>
        <td data-label="Código">${producto.codigo || '-'}</td>
        <td data-label="Categoría">${producto.categoria || '-'}</td>
        <td data-label="Precio">$${producto.precio.toFixed(2)}</td>
        <td data-label="Stock">${producto.stock || 0}</td>
        <td data-label="Acciones">
          <button class="btn-edit" data-id="${producto.id}">Editar</button>
          <button class="btn-danger btn-eliminar" data-id="${producto.id}">Eliminar</button>
        </td>
      `;
      productosBody.appendChild(fila);
    });
    
    document.querySelectorAll('.btn-eliminar').forEach(btn => {
      btn.addEventListener('click', eliminarProducto);
    });
    
    document.querySelectorAll('.btn-edit').forEach(btn => {
      btn.addEventListener('click', editarProducto);
    });
  } catch (error) {
    console.error("Error en cargarProductos:", error);
    mostrarMensaje('Error al cargar productos: ' + error.message, 'error');
  }
}

async function agregarProducto() {
  const btn = document.getElementById('agregarProductoBtn');
  try {
    const nombre = document.getElementById('nombreProducto').value.trim();
    const precio = parseFloat(document.getElementById('precioProducto').value);
    const codigo = document.getElementById('codigoProducto').value.trim();
    const categoria = document.getElementById('categoriaProducto').value.trim();
    const stock = parseInt(document.getElementById('stockProducto').value) || 0;
    
    if (!nombre || isNaN(precio) || precio <= 0) {
      mostrarMensaje('Ingresa un nombre y precio válido', 'error');
      return;
    }
    
    btn.disabled = true;
    btn.textContent = 'Agregando...';
    
    console.log("Datos del producto:", { nombre, precio, codigo, categoria, stock });
    
    const result = await addProducto({
      nombre,
      precio,
      codigo,
      categoria,
      stock
    }, currentEmpresaId);
    
    if (!result.success) throw new Error(result.error);
    
    // Limpiar formulario
    ['nombreProducto', 'precioProducto', 'codigoProducto', 'categoriaProducto', 'stockProducto'].forEach(id => {
      document.getElementById(id).value = '';
    });
    
    await cargarProductos();
    aplicarEtiquetasResponsivas();

    mostrarMensaje('Producto agregado correctamente', 'success');
  } catch (error) {
    console.error("Error en agregarProducto:", error);
    mostrarMensaje('Error al agregar producto: ' + error.message, 'error');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Agregar';
  }
}

async function eliminarProducto(e) {
  if (confirm('¿Estás seguro de eliminar este producto?')) {
    const btn = e.target;
    try {
      btn.disabled = true;
      btn.textContent = 'Eliminando...';
      
      const id = btn.dataset.id;
      const result = await deleteProducto(id);
      
      if (!result.success) throw new Error(result.error);
      
      await cargarProductos();
      aplicarEtiquetasResponsivas();

      mostrarMensaje('Producto eliminado correctamente', 'success');
    } catch (error) {
      console.error("Error en eliminarProducto:", error);
      mostrarMensaje('Error al eliminar producto: ' + error.message, 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Eliminar';
    }
  }
}

async function editarProducto(e) {
  const id = e.target.dataset.id;
  const fila = e.target.closest('tr');
  
  // Extraer datos de la fila
  const nombre = fila.querySelector('[data-label="Nombre"]').textContent.trim();
  const precioTexto = fila.querySelector('[data-label="Precio"]').textContent.replace('$', '').trim();
  const precio = parseFloat(precioTexto.replace(/,/g, ''));
  const codigo = fila.querySelector('[data-label="Código"]').textContent.trim();
  const categoria = fila.querySelector('[data-label="Categoría"]').textContent.trim();
  const stock = parseInt(fila.querySelector('[data-label="Stock"]').textContent.trim());

  console.log('📝 Editando producto:', { id, nombre, precio, codigo, categoria, stock });

  // Rellenar el formulario
  document.getElementById('nombreProducto').value = nombre;
  document.getElementById('precioProducto').value = precio;
  document.getElementById('codigoProducto').value = codigo !== '-' ? codigo : '';
  document.getElementById('categoriaProducto').value = categoria !== '-' ? categoria : '';
  document.getElementById('stockProducto').value = stock;

  const btn = document.getElementById('agregarProductoBtn');
  const btnOriginalText = 'Agregar';
  btn.textContent = 'Actualizar Producto';
  btn.dataset.editandoId = id;
  
  // Remover listener de agregar
  btn.removeEventListener('click', agregarProducto);
  
  // Crear función de actualización
  const actualizarHandler = async (event) => {
    event.preventDefault();
    
    try {
      btn.disabled = true;
      btn.textContent = 'Actualizando...';
      
      // Obtener y validar valores
      const nombreInput = document.getElementById('nombreProducto').value.trim();
      const precioInput = document.getElementById('precioProducto').value;
      const codigoInput = document.getElementById('codigoProducto').value.trim();
      const categoriaInput = document.getElementById('categoriaProducto').value.trim();
      const stockInput = document.getElementById('stockProducto').value;
      
      // Validaciones
      if (!nombreInput) {
        throw new Error('El nombre es obligatorio');
      }
      if (!precioInput || isNaN(parseFloat(precioInput)) || parseFloat(precioInput) <= 0) {
        throw new Error('El precio debe ser un número mayor a 0');
      }
      if (!stockInput || isNaN(parseInt(stockInput)) || parseInt(stockInput) < 0) {
        throw new Error('El stock debe ser un número mayor o igual a 0');
      }
      
      const updates = {
        nombre: nombreInput,
        precio: parseFloat(precioInput),
        codigo: codigoInput || '',
        categoria: categoriaInput || '',
        stock: parseInt(stockInput)
      };
      
      console.log('💾 Guardando cambios:', updates);
      
      const result = await updateProducto(id, updates);
      
      if (!result.success) {
        throw new Error(result.error);
      }

      mostrarMensaje('✅ Producto actualizado correctamente', 'success');
      await cargarProductos();
      
      if (typeof aplicarEtiquetasResponsivas === 'function') {
        aplicarEtiquetasResponsivas();
      }

    } catch (error) {
      console.error("❌ Error al actualizar:", error);
      mostrarMensaje('Error: ' + error.message, 'error');
    } finally {
      // Restaurar estado del botón
      btn.textContent = btnOriginalText;
      btn.disabled = false;
      delete btn.dataset.editandoId;
      
      // Remover este listener y restaurar el original
      btn.removeEventListener('click', actualizarHandler);
      btn.addEventListener('click', agregarProducto);

      // Limpiar formulario
      limpiarFormularioProducto();
    }
  };
  
  // Agregar el listener una sola vez
  btn.addEventListener('click', actualizarHandler, { once: true });
}

// Función auxiliar para limpiar el formulario
function limpiarFormularioProducto() {
  document.getElementById('nombreProducto').value = '';
  document.getElementById('precioProducto').value = '';
  document.getElementById('codigoProducto').value = '';
  document.getElementById('categoriaProducto').value = '';
  document.getElementById('stockProducto').value = '';
}

// Función auxiliar para limpiar el formulario
function limpiarFormulario() {
  document.getElementById('nombreProducto').value = '';
  document.getElementById('precioProducto').value = '';
  document.getElementById('codigoProducto').value = '';
  document.getElementById('categoriaProducto').value = '';
  document.getElementById('stockProducto').value = '';
}


async function importarDesdeExcel(e) {
  const file = e.target.files[0];
  if (!file) return;
  
  const btn = document.getElementById('importarExcelBtn');
  try {
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner"></span> Importando...';
    
    const result = await importarProductosDesdeExcel(file, currentEmpresaId);
    
    if (!result.success) throw new Error(result.error);
    
    mostrarMensaje(
      `Importación completada: ${result.importados} productos importados, ${result.errores} errores`,
      result.errores > 0 ? 'warning' : 'success'
    );
    await cargarProductos();
    aplicarEtiquetasResponsivas();

  } catch (error) {
    console.error("Error en importarDesdeExcel:", error);
    mostrarMensaje('Error al importar: ' + error.message, 'error');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Importar Excel';
    e.target.value = '';
  }
}

async function exportarAExcel() {
  const btn = document.getElementById('exportarExcelBtn');
  try {
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner"></span> Exportando...';
    
    // Opción 1: Si tienes la función exportarProductosAExcel en db.js
    const result = await exportarProductosAExcel(currentEmpresaId);
    
    if (!result.success) throw new Error(result.error);
    
    mostrarMensaje('Exportación a Excel completada', 'success');
  } catch (error) {
    console.error("Error en exportarAExcel:", error);
    mostrarMensaje('Error al exportar: ' + error.message, 'error');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Exportar Excel';
  }
}

async function exportarAXML() {
  const btn = document.getElementById('exportarXmlBtn');
  try {
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner"></span> Exportando...';
    
    const result = await exportarProductosAXML(currentEmpresaId);
    
    if (!result.success) throw new Error(result.error);
    
    mostrarMensaje('Exportación a XML completada', 'success');
  } catch (error) {
    console.error("Error en exportarAXML:", error);
    mostrarMensaje('Error al exportar: ' + error.message, 'error');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Exportar XML';
  }
}

function mostrarMensaje(mensaje, tipo = 'success') {
  const contenedor = document.getElementById('mensajes');
  const mensajeElement = document.createElement('div');
  mensajeElement.className = `mensaje ${tipo}`;
  mensajeElement.textContent = mensaje;
  
  // Limpiar mensajes anteriores
  const mensajeAnterior = document.querySelector('.mensaje');
  if (mensajeAnterior) {
    mensajeAnterior.remove();
  }
  
  contenedor.prepend(mensajeElement);
  
  setTimeout(() => {
    mensajeElement.remove();
  }, 5000);
}

function aplicarEtiquetasResponsivas() {
  const headers = Array.from(document.querySelectorAll('#tablaProductos th')).map(th => th.textContent);
  document.querySelectorAll('#tablaProductos td').forEach((td, index) => {
    td.setAttribute('data-label', headers[index % headers.length]);
  });
}
