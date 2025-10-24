// views/personalController.js
import { protectPage, requireAdmin } from '../auth/authMiddleware.js';
import { getEmpresaByAdmin } from '../firestore/empresaService.js';
import { getEmpleados, deleteEmpleado } from '../firestore/empleadoService.js';

let empresaId = null;
let empresaNombre = 'Nexory POS';
let empleados = [];

// ================== MENSAJES ==================
function mostrarMensaje(mensaje, tipo = 'success') {
  const toast = document.createElement('div');
  toast.className = `toast ${tipo}`;
  toast.innerHTML = `
    <span>${mensaje}</span>
    <button class="toast-close">&times;</button>
  `;
  
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), 5000);
  toast.querySelector('.toast-close').addEventListener('click', () => toast.remove());
}

// ================== INICIALIZACIÓN ==================
async function inicializarPersonal() {
  try {
    console.log('🔐 Protegiendo página de personal...');
    
    // Proteger página - solo admins pueden acceder
    const authResult = await protectPage('personal');
    
    if (!authResult) {
      return; // Ya redirigió
    }

    const user = authResult.user;
    const userInfo = authResult.userInfo;

    console.log('✅ Usuario autorizado:', userInfo);

    // Cargar empresa
    await verificarYCargarEmpresa(user);
    
    if (empresaId) {
      await cargarEmpleados();
    }
    
    configurarEventListeners();
    
  } catch (error) {
    console.error('❌ Error inicializando gestión de personal:', error);
    mostrarMensaje('Error al iniciar: ' + error.message, 'error');
  }
}

document.addEventListener('DOMContentLoaded', inicializarPersonal);

// ================== EMPRESA ==================
async function verificarYCargarEmpresa(user) {
  try {
    let empresaResult = await getEmpresaByAdmin(user.email);
    
    if (!empresaResult?.success && user.uid) {
      empresaResult = await getEmpresaByAdmin(user.uid);
    }
    
    if (!empresaResult?.success || !empresaResult.data) {
      throw new Error('No se encontró empresa asociada');
    }
    
    empresaId = empresaResult.data.id || empresaResult.data.empresaId;
    empresaNombre = empresaResult.data.nombre || empresaResult.data.nombreEmpresa || 'Mi Empresa';
    
    const nombreEmpresaElement = document.getElementById('nombreEmpresa');
    if (nombreEmpresaElement) {
      nombreEmpresaElement.textContent = empresaNombre;
    }
    
  } catch (error) {
    console.error('Error cargando empresa:', error);
    mostrarMensaje('Error: ' + error.message, 'error');
    
    setTimeout(() => {
      window.location.href = 'admin.html';
    }, 2000);
  }
}

// ================== CARGAR EMPLEADOS ==================
async function cargarEmpleados() {
  const empleadosGrid = document.getElementById('empleadosGrid');
  empleadosGrid.innerHTML = '<p style="text-align: center; padding: 40px;">Cargando empleados...</p>';
  
  try {
    const result = await getEmpleados(empresaId);
    
    if (!result.success) {
      throw new Error(result.error);
    }
    
    empleados = result.data;
    console.log('✅ Empleados cargados:', empleados.length);
    
    actualizarEstadisticas();
    mostrarEmpleados(empleados);
    
  } catch (error) {
    console.error('Error cargando empleados:', error);
    empleadosGrid.innerHTML = '<p style="text-align: center; color: red;">Error al cargar empleados</p>';
    mostrarMensaje('Error al cargar empleados: ' + error.message, 'error');
  }
}

// ================== ESTADÍSTICAS ==================
function actualizarEstadisticas() {
  const totalEmpleados = empleados.length;
  const totalCajeros = empleados.filter(e => e.rol === 'cajero').length;
  const totalMeseros = empleados.filter(e => e.rol === 'mesero').length;
  const totalInventario = empleados.filter(e => e.rol === 'inventario').length;
  
  document.getElementById('totalEmpleados').textContent = totalEmpleados;
  document.getElementById('totalCajeros').textContent = totalCajeros;
  document.getElementById('totalMeseros').textContent = totalMeseros;
  document.getElementById('totalInventario').textContent = totalInventario;
}

// ================== MOSTRAR EMPLEADOS ==================
function mostrarEmpleados(listaEmpleados) {
  const empleadosGrid = document.getElementById('empleadosGrid');
  empleadosGrid.innerHTML = '';
  
  if (listaEmpleados.length === 0) {
    empleadosGrid.innerHTML = `
      <div class="empty-state">
        <h3>No hay empleados registrados</h3>
        <p>Comienza agregando tu primer empleado</p>
        <button onclick="location.href='registroEmpleado.html'" class="btn-success" style="margin-top: 20px;">
          + Agregar Empleado
        </button>
      </div>
    `;
    return;
  }
  
  listaEmpleados.forEach(empleado => {
    const card = document.createElement('div');
    card.className = 'empleado-card';
    
    const rolTexto = {
      cajero: 'Cajero',
      mesero: 'Mesero',
      inventario: 'Inventario',
      admin: 'Administrador'
    };
    
    const fechaContratacion = empleado.fechaContratacion 
      ? new Date(empleado.fechaContratacion.seconds * 1000).toLocaleDateString('es-CO')
      : 'No registrada';
    
    card.innerHTML = `
      <h3>${empleado.nombre}</h3>
      <span class="rol-badge rol-${empleado.rol}">${rolTexto[empleado.rol] || empleado.rol}</span>
      <p><span class="info-label">Correo:</span> ${empleado.correo}</p>
      ${empleado.telefono ? `<p><span class="info-label">Teléfono:</span> ${empleado.telefono}</p>` : ''}
      <p><span class="info-label">Fecha de contratación:</span> ${fechaContratacion}</p>
      ${empleado.primerAcceso ? '<p style="color: orange;">⚠️ Pendiente primer acceso</p>' : ''}
      <div class="empleado-actions">
        <button class="btn-edit" onclick="window.editarEmpleado('${empleado.id}')">Editar</button>
        <button class="btn-delete" onclick="window.eliminarEmpleado('${empleado.id}', '${empleado.nombre}')">Eliminar</button>
      </div>
    `;
    empleadosGrid.appendChild(card);
  });
}

// ================== BUSCAR EMPLEADOS ==================
function buscarEmpleados() {
  const busqueda = document.getElementById('busquedaEmpleado').value.toLowerCase().trim();
  
  if (!busqueda) {
    mostrarEmpleados(empleados);
    return;
  }
  
  const empleadosFiltrados = empleados.filter(empleado => 
    empleado.nombre.toLowerCase().includes(busqueda) ||
    empleado.correo.toLowerCase().includes(busqueda) ||
    empleado.rol.toLowerCase().includes(busqueda) ||
    (empleado.telefono && empleado.telefono.includes(busqueda))
  );
  
  mostrarEmpleados(empleadosFiltrados);
  
  if (empleadosFiltrados.length === 0) {
    mostrarMensaje('No se encontraron empleados con esos criterios', 'info');
  }
}

// ================== EDITAR EMPLEADO ==================
window.editarEmpleado = function(empleadoId) {
  // Redirigir a página de edición con el ID
  window.location.href = `editarEmpleado.html?id=${empleadoId}`;
}

// ================== ELIMINAR EMPLEADO ==================
window.eliminarEmpleado = async function(empleadoId, nombreEmpleado) {
  const confirmar = confirm(
    `¿Estás seguro de eliminar al empleado "${nombreEmpleado}"?\n\n` +
    `Esta acción desactivará su cuenta y no podrá acceder al sistema.\n` +
    `Esta acción no se puede deshacer.`
  );
  
  if (!confirmar) return;
  
  try {
    const result = await deleteEmpleado(empleadoId);
    
    if (result.success) {
      mostrarMensaje('Empleado eliminado exitosamente');
      await cargarEmpleados();
    } else {
      throw new Error(result.error);
    }
    
  } catch (error) {
    console.error('Error eliminando empleado:', error);
    mostrarMensaje('Error al eliminar empleado: ' + error.message, 'error');
  }
}

// ================== EVENTOS ==================
function configurarEventListeners() {
  document.getElementById('buscarEmpleadoBtn').addEventListener('click', buscarEmpleados);
  
  document.getElementById('busquedaEmpleado').addEventListener('keypress', (e) => {
    if (e.key === 'Enter') buscarEmpleados();
  });
  
  // Limpiar búsqueda al borrar el input
  document.getElementById('busquedaEmpleado').addEventListener('input', (e) => {
    if (e.target.value === '') {
      mostrarEmpleados(empleados);
    }
  });
}