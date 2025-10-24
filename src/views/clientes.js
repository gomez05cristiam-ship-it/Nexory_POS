// views/clientes.js
import { checkAuth } from '../auth/authMiddleware.js';
import { getEmpresaByAdmin } from '../firestore/empresaService.js';
import { 
  getClientes, 
  addCliente, 
  updateCliente, 
  deleteCliente 
} from '../firestore/clienteService.js';

let empresaId = null;
let empresaNombre = 'Nexory POS';
let currentUser = null;
let clientes = [];
let clienteEditando = null;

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
async function inicializarClientes() {
  try {
    const authResult = await checkAuth();
    if (!authResult.isAuthenticated) {
      window.location.href = 'index.html';
      return;
    }
    
    currentUser = authResult.user;
    
    await verificarYCargarEmpresa(currentUser);
    
    if (empresaId) {
      await cargarClientes();
    }
    
    configurarEventListeners();
    
  } catch (error) {
    console.error('Error inicializando gestión de clientes:', error);
    mostrarMensaje('Error al iniciar: ' + error.message, 'error');
  }
}

document.addEventListener('DOMContentLoaded', inicializarClientes);

// ================== EMPRESA ==================
async function verificarYCargarEmpresa(user) {
  try {
    let empresaResult = await getEmpresaByAdmin(user.uid);
    
    if (!empresaResult?.success) {
      empresaResult = await getEmpresaByAdmin(user.email);
    }
    
    if (!empresaResult?.success || !empresaResult.data) {
      throw new Error('No se encontró empresa asociada');
    }
    
    if (!empresaResult.data.id) {
      throw new Error('La empresa no tiene ID válido');
    }
    
    empresaId = empresaResult.data.id;
    empresaNombre = empresaResult.data.nombre || 'Mi Empresa';
    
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

// ================== CARGAR CLIENTES ==================
async function cargarClientes() {
  const clientesGrid = document.getElementById('clientesGrid');
  clientesGrid.innerHTML = '<p style="text-align: center; padding: 40px;">Cargando clientes...</p>';
  
  try {
    const result = await getClientes(empresaId);
    
    if (!result.success) {
      throw new Error(result.error);
    }
    
    clientes = result.data;
    mostrarClientes(clientes);
    
  } catch (error) {
    console.error('Error cargando clientes:', error);
    clientesGrid.innerHTML = '<p style="text-align: center; color: red;">Error al cargar clientes</p>';
    mostrarMensaje('Error al cargar clientes: ' + error.message, 'error');
  }
}

// ================== MOSTRAR CLIENTES ==================
function mostrarClientes(listaClientes) {
  const clientesGrid = document.getElementById('clientesGrid');
  clientesGrid.innerHTML = '';
  
  if (listaClientes.length === 0) {
    clientesGrid.innerHTML = `
      <div class="empty-state" style="grid-column: 1/-1;">
        <h3>No hay clientes registrados</h3>
        <p>Comienza agregando tu primer cliente</p>
      </div>
    `;
    return;
  }
  
  listaClientes.forEach(cliente => {
    const card = document.createElement('div');
    card.className = 'cliente-card';
    card.innerHTML = `
      <h3>${cliente.nombre}</h3>
      <p><span class="info-label">Documento:</span> ${cliente.tipoDocumento} ${cliente.numeroDocumento}</p>
      <p><span class="info-label">Teléfono:</span> ${cliente.telefono || 'No registrado'}</p>
      <p><span class="info-label">Email:</span> ${cliente.email || 'No registrado'}</p>
      ${cliente.direccion ? `<p><span class="info-label">Dirección:</span> ${cliente.direccion}</p>` : ''}
      <div class="cliente-actions">
        <button class="btn-edit" onclick="window.editarCliente('${cliente.id}')">Editar</button>
        <button class="btn-delete" onclick="window.eliminarCliente('${cliente.id}', '${cliente.nombre}')">Eliminar</button>
      </div>
    `;
    clientesGrid.appendChild(card);
  });
}

// ================== BUSCAR CLIENTES ==================
function buscarClientes() {
  const busqueda = document.getElementById('busquedaCliente').value.toLowerCase().trim();
  
  if (!busqueda) {
    mostrarClientes(clientes);
    return;
  }
  
  const clientesFiltrados = clientes.filter(cliente => 
    cliente.nombre.toLowerCase().includes(busqueda) ||
    cliente.numeroDocumento.includes(busqueda) ||
    (cliente.telefono && cliente.telefono.includes(busqueda)) ||
    (cliente.email && cliente.email.toLowerCase().includes(busqueda))
  );
  
  mostrarClientes(clientesFiltrados);
  
  if (clientesFiltrados.length === 0) {
    mostrarMensaje('No se encontraron clientes con esos criterios', 'info');
  }
}

// ================== MODAL ==================
function abrirModal(titulo = 'Nuevo Cliente') {
  document.getElementById('modalTitulo').textContent = titulo;
  document.getElementById('modalCliente').classList.add('active');
}

function cerrarModal() {
  document.getElementById('modalCliente').classList.remove('active');
  document.getElementById('formCliente').reset();
  document.getElementById('clienteId').value = '';
  clienteEditando = null;
}

// ================== CREAR/EDITAR CLIENTE ==================
async function guardarCliente(e) {
  e.preventDefault();
  
  const btnGuardar = document.getElementById('guardarClienteBtn');
  btnGuardar.disabled = true;
  const textoOriginal = btnGuardar.textContent;
  btnGuardar.textContent = 'Guardando...';
  
  const clienteData = {
    empresaId: empresaId,
    tipoDocumento: document.getElementById('modalTipoDocumento').value,
    numeroDocumento: document.getElementById('modalNumeroDocumento').value.trim(),
    nombre: document.getElementById('modalNombre').value.trim(),
    telefono: document.getElementById('modalTelefono').value.trim(),
    email: document.getElementById('modalEmail').value.trim(),
    direccion: document.getElementById('modalDireccion').value.trim()
  };
  
  try {
    let result;
    
    if (clienteEditando) {
      // Actualizar cliente existente
      result = await updateCliente(clienteEditando, clienteData);
      if (result.success) {
        mostrarMensaje('Cliente actualizado exitosamente');
      }
    } else {
      // Crear nuevo cliente
      result = await addCliente(clienteData);
      if (result.success) {
        mostrarMensaje('Cliente creado exitosamente');
      }
    }
    
    if (!result.success) {
      throw new Error(result.error);
    }
    
    await cargarClientes();
    cerrarModal();
    
  } catch (error) {
    console.error('Error guardando cliente:', error);
    mostrarMensaje('Error: ' + error.message, 'error');
  } finally {
    btnGuardar.disabled = false;
    btnGuardar.textContent = textoOriginal;
  }
}

// ================== EDITAR CLIENTE ==================
window.editarCliente = function(clienteId) {
  const cliente = clientes.find(c => c.id === clienteId);
  
  if (!cliente) {
    mostrarMensaje('Cliente no encontrado', 'error');
    return;
  }
  
  clienteEditando = clienteId;
  
  document.getElementById('clienteId').value = cliente.id;
  document.getElementById('modalTipoDocumento').value = cliente.tipoDocumento;
  document.getElementById('modalNumeroDocumento').value = cliente.numeroDocumento;
  document.getElementById('modalNombre').value = cliente.nombre;
  document.getElementById('modalTelefono').value = cliente.telefono || '';
  document.getElementById('modalEmail').value = cliente.email || '';
  document.getElementById('modalDireccion').value = cliente.direccion || '';
  
  abrirModal('Editar Cliente');
}

// ================== ELIMINAR CLIENTE ==================
window.eliminarCliente = async function(clienteId, nombreCliente) {
  const confirmar = confirm(`¿Estás seguro de eliminar al cliente "${nombreCliente}"?\n\nEsta acción no se puede deshacer.`);
  
  if (!confirmar) return;
  
  try {
    const result = await deleteCliente(clienteId);
    
    if (result.success) {
      mostrarMensaje('Cliente eliminado exitosamente');
      await cargarClientes();
    } else {
      throw new Error(result.error);
    }
    
  } catch (error) {
    console.error('Error eliminando cliente:', error);
    mostrarMensaje('Error al eliminar cliente: ' + error.message, 'error');
  }
}

// ================== EVENTOS ==================
function configurarEventListeners() {
  document.getElementById('nuevoClienteBtn').addEventListener('click', () => {
    clienteEditando = null;
    abrirModal('Nuevo Cliente');
  });
  
  document.getElementById('buscarClienteBtn').addEventListener('click', buscarClientes);
  
  document.getElementById('busquedaCliente').addEventListener('keypress', (e) => {
    if (e.key === 'Enter') buscarClientes();
  });
  
  // Limpiar búsqueda al borrar el input
  document.getElementById('busquedaCliente').addEventListener('input', (e) => {
    if (e.target.value === '') {
      mostrarClientes(clientes);
    }
  });
  
  document.getElementById('closeModalCliente').addEventListener('click', cerrarModal);
  document.getElementById('cancelarClienteBtn').addEventListener('click', cerrarModal);
  document.getElementById('formCliente').addEventListener('submit', guardarCliente);
  
  // Cerrar modal al hacer clic fuera
  document.getElementById('modalCliente').addEventListener('click', (e) => {
    if (e.target.id === 'modalCliente') {
      cerrarModal();
    }
  });
}