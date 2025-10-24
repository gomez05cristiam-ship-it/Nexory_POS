// views/registroEmpleadoController.js
import { checkAuth } from '../auth/authMiddleware.js';
import { getEmpresaByAdmin } from '../firestore/empresaService.js';
import { addEmpleado } from '../firestore/empleadoService.js';

let empresaId = null;
let empresaNombre = 'Nexory POS';
let currentUser = null;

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
async function inicializarRegistro() {
  try {
    console.log('🔐 Verificando autenticación...');
    
    // USAR LA NUEVA FUNCIÓN requireAdmin
    const authResult = await requireAdmin();
    if (!authResult) {
      return; // Ya redirigió automáticamente
    }

    currentUser = authResult.user;
    console.log('✅ Usuario autenticado como admin:', currentUser.email);

    // Cargar empresa
    await verificarYCargarEmpresa(currentUser);
    
    if (!empresaId) {
      throw new Error('No se pudo cargar la empresa');
    }

    configurarFormulario();

  } catch (error) {
    console.error('❌ Error inicializando registro:', error);
    mostrarMensaje('Error al iniciar: ' + error.message, 'error');
    
    setTimeout(() => {
      window.location.href = 'admin.html';
    }, 2000);
  }
}

document.addEventListener('DOMContentLoaded', inicializarRegistro);

// ================== EMPRESA ==================
async function verificarYCargarEmpresa(user) {
  try {
    console.log('🏢 Cargando empresa...');
    
    let empresaResult = await getEmpresaByAdmin(user.email);
    
    if (!empresaResult?.success && user.uid) {
      empresaResult = await getEmpresaByAdmin(user.uid);
    }
    
    if (!empresaResult?.success || !empresaResult.data) {
      throw new Error('No se encontró empresa asociada a este usuario');
    }
    
    empresaId = empresaResult.data.id || empresaResult.data.empresaId;
    empresaNombre = empresaResult.data.nombre || empresaResult.data.nombreEmpresa || 'Mi Empresa';
    
    console.log('✅ Empresa cargada:', { empresaId, empresaNombre });
    
    const nombreEmpresaElement = document.getElementById('nombreEmpresa');
    if (nombreEmpresaElement) {
      nombreEmpresaElement.textContent = empresaNombre;
    }
    
  } catch (error) {
    console.error('❌ Error cargando empresa:', error);
    throw error;
  }
}

// ================== FORMULARIO ==================
function configurarFormulario() {
  const form = document.getElementById('formEmpleado');
  
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    await registrarEmpleado();
  });
}

async function registrarEmpleado() {
  const btnRegistrar = document.getElementById('btnRegistrar');
  btnRegistrar.disabled = true;
  const textoOriginal = btnRegistrar.textContent;
  btnRegistrar.textContent = 'Registrando...';

  try {
    // Obtener datos del formulario
    const empleadoData = {
      nombre: document.getElementById('nombre').value.trim(),
      correo: document.getElementById('correo').value.trim(),
      rol: document.getElementById('rol').value,
      telefono: document.getElementById('telefono').value.trim(),
      direccion: document.getElementById('direccion').value.trim()
    };

    // Validaciones
    if (!empleadoData.nombre) {
      throw new Error('El nombre es obligatorio');
    }

    if (!empleadoData.correo) {
      throw new Error('El correo es obligatorio');
    }

    if (!empleadoData.rol) {
      throw new Error('El rol es obligatorio');
    }

    // Validar formato de correo
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(empleadoData.correo)) {
      throw new Error('El correo no tiene un formato válido');
    }

    console.log('📝 Registrando empleado:', empleadoData);

    // Registrar en Firebase
    const result = await addEmpleado(empresaId, empleadoData);

    if (!result.success) {
      throw new Error(result.error);
    }

    console.log('✅ Empleado registrado exitosamente');

    // Mostrar información de contraseña temporal
    const mensaje = `
      ✅ Empleado registrado correctamente
      
      📧 Se ha enviado un correo a ${empleadoData.correo} 
      para que establezca su contraseña.
      
      Contraseña temporal (opcional): ${result.passwordTemporal}
    `;
    
    alert(mensaje);
    mostrarMensaje('Empleado registrado exitosamente', 'success');

    // Limpiar formulario
    document.getElementById('formEmpleado').reset();

    // Opcional: Redirigir a la lista de personal
    setTimeout(() => {
      const irAPersonal = confirm('¿Deseas ir a la lista de personal?');
      if (irAPersonal) {
        window.location.href = 'personal.html';
      }
    }, 1000);

  } catch (error) {
    console.error('❌ Error registrando empleado:', error);
    mostrarMensaje('Error: ' + error.message, 'error');
  } finally {
    btnRegistrar.disabled = false;
    btnRegistrar.textContent = textoOriginal;
  }
}