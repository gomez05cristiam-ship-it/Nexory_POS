import { checkAuth } from '../auth/authMiddleware.js';
import { getProductos, getProducto, addVenta, updateProductoStock } from '../firestore/db.js';
import { getEmpresaByAdmin } from '../firestore/empresaService.js';
import { addCliente, getClienteByDocumento } from '../firestore/clienteService.js';

let cuenta = [];
let empresaId = null;
let empresaNombre = 'Nexory POS';
let currentUser = null;
let clienteSeleccionado = null;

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
async function inicializarPOS() {
  try {
    const authResult = await checkAuth();
    if (!authResult.isAuthenticated) {
      window.location.href = 'index.html';
      return;
    }
    
    currentUser = authResult.user;
    
    const empresaIdElement = document.getElementById('empresaId');
    const nombreEmpresaElement = document.getElementById('nombreEmpresa');
    
    if (!empresaIdElement || !nombreEmpresaElement) {
      throw new Error('Elementos del DOM no encontrados');
    }
    
    empresaIdElement.textContent = currentUser.displayName || currentUser.email;
    
    await verificarYCargarEmpresa(currentUser);
    
    if (empresaId) {
      await cargarProductos();
    } else {
      await cargarProductosDemo();
    }
    
    configurarEventListeners();
    configurarEventosCliente();
    
  } catch (error) {
    console.error('Error inicializando POS:', error);
    mostrarMensaje('Error al iniciar: ' + error.message, 'error');
    
    try {
      await cargarProductosDemo();
    } catch (demoError) {
      console.error('Error cargando demo:', demoError);
    }
  }
}

document.addEventListener('DOMContentLoaded', inicializarPOS);

// ================== EMPRESA ==================
async function verificarYCargarEmpresa(user) {
  try {
    console.log('🔍 Buscando empresa para usuario:', user.email);
    
    let empresaResult = await getEmpresaByAdmin(user.email);
    
    // Si no encontró por email, intentar por UID
    if (!empresaResult?.success && user.uid) {
      console.log('⚠️ No encontrado por email, intentando con UID...');
      empresaResult = await getEmpresaByAdmin(user.uid);
    }
    
    console.log('📊 Resultado de empresa:', empresaResult);
    
    if (!empresaResult?.success || !empresaResult.data) {
      throw new Error('No se encontró empresa asociada a este usuario');
    }
    
    // Obtener el ID de la empresa
    empresaId = empresaResult.data.id || empresaResult.data.empresaId;
    
    if (!empresaId) {
      console.error('❌ Estructura de datos recibida:', empresaResult.data);
      throw new Error('La empresa no tiene ID válido');
    }
    
    // Obtener el nombre de la empresa
    empresaNombre = empresaResult.data.nombre || 
                   empresaResult.data.nombreEmpresa || 
                   'Mi Empresa';
    
    console.log('✅ Empresa cargada exitosamente:', { 
      empresaId, 
      empresaNombre,
      datosCompletos: empresaResult.data 
    });
    
    const nombreEmpresaElement = document.getElementById('nombreEmpresa');
    if (nombreEmpresaElement) {
      nombreEmpresaElement.textContent = empresaNombre;
      console.log('✅ Nombre de empresa actualizado en DOM');
    } else {
      console.warn('⚠️ Elemento #nombreEmpresa no encontrado en el DOM');
    }
    
  } catch (error) {
    console.error('❌ Error cargando empresa:', error);
    empresaNombre = 'Empresa no configurada';
    
    const nombreEmpresaElement = document.getElementById('nombreEmpresa');
    if (nombreEmpresaElement) {
      nombreEmpresaElement.textContent = empresaNombre;
    }
    
    alert(`Error: ${error.message}\n\nPor favor, verifica que tu empresa esté correctamente configurada.`);
  }
}


// ================== CLIENTES ==================
function configurarEventosCliente() {
  const buscarClienteBtn = document.getElementById('buscarClienteBtn');
  const nuevoClienteBtn = document.getElementById('nuevoClienteBtn');
  const limpiarClienteBtn = document.getElementById('limpiarClienteBtn');
  const closeModalCliente = document.getElementById('closeModalCliente');
  const cancelarClienteBtn = document.getElementById('cancelarClienteBtn');
  const formCliente = document.getElementById('formCliente');
  
  buscarClienteBtn.addEventListener('click', buscarCliente);
  nuevoClienteBtn.addEventListener('click', abrirModalCliente);
  limpiarClienteBtn.addEventListener('click', limpiarCliente);
  closeModalCliente.addEventListener('click', cerrarModalCliente);
  cancelarClienteBtn.addEventListener('click', cerrarModalCliente);
  formCliente.addEventListener('submit', guardarCliente);
  
  // Enter en búsqueda de cliente
  document.getElementById('numeroDocumentoCliente').addEventListener('keypress', (e) => {
    if (e.key === 'Enter') buscarCliente();
  });
}

async function buscarCliente() {
  const tipoDoc = document.getElementById('tipoDocumentoCliente').value;
  const numeroDoc = document.getElementById('numeroDocumentoCliente').value.trim();
  
  if (!numeroDoc) {
    mostrarMensaje('Ingresa un número de documento', 'error');
    return;
  }
  
  if (!empresaId) {
    mostrarMensaje('No hay empresa configurada', 'error');
    return;
  }
  
  try {
    const result = await getClienteByDocumento(empresaId, numeroDoc);
    
    if (result.success) {
      clienteSeleccionado = result.data;
      mostrarClienteSeleccionado();
      mostrarMensaje('Cliente encontrado');
    } else {
      const crear = confirm('Cliente no encontrado. ¿Deseas crear uno nuevo?');
      if (crear) {
        abrirModalCliente();
        document.getElementById('modalTipoDocumento').value = tipoDoc;
        document.getElementById('modalNumeroDocumento').value = numeroDoc;
      }
    }
  } catch (error) {
    console.error('Error buscando cliente:', error);
    mostrarMensaje('Error al buscar cliente', 'error');
  }
}

function mostrarClienteSeleccionado() {
  if (!clienteSeleccionado) return;
  
  document.getElementById('clienteSeleccionado').style.display = 'block';
  document.getElementById('clienteNombre').textContent = clienteSeleccionado.nombre;
  document.getElementById('clienteDocumento').textContent = 
    `${clienteSeleccionado.tipoDocumento} ${clienteSeleccionado.numeroDocumento}`;
  document.getElementById('clienteTelefono').textContent = clienteSeleccionado.telefono || 'No registrado';
  document.getElementById('clienteEmail').textContent = clienteSeleccionado.email || 'No registrado';
}

function limpiarCliente() {
  clienteSeleccionado = null;
  document.getElementById('clienteSeleccionado').style.display = 'none';
  document.getElementById('tipoDocumentoCliente').value = 'CC';
  document.getElementById('numeroDocumentoCliente').value = '';
  mostrarMensaje('Cliente removido', 'info');
}

function abrirModalCliente() {
  document.getElementById('modalCliente').classList.add('active');
  document.getElementById('formCliente').reset();
}

function cerrarModalCliente() {
  document.getElementById('modalCliente').classList.remove('active');
  document.getElementById('formCliente').reset();
}

async function guardarCliente(e) {
  e.preventDefault();
  
  if (!empresaId) {
    mostrarMensaje('No hay empresa configurada', 'error');
    return;
  }
  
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
    const result = await addCliente(clienteData);
    
    if (result.success) {
      mostrarMensaje('Cliente creado exitosamente');
      
      // Cargar el cliente recién creado
      const clienteResult = await getClienteByDocumento(empresaId, clienteData.numeroDocumento);
      if (clienteResult.success) {
        clienteSeleccionado = clienteResult.data;
        mostrarClienteSeleccionado();
        
        // Actualizar campos de búsqueda
        document.getElementById('tipoDocumentoCliente').value = clienteData.tipoDocumento;
        document.getElementById('numeroDocumentoCliente').value = clienteData.numeroDocumento;
      }
      
      cerrarModalCliente();
    } else {
      mostrarMensaje('Error al crear cliente: ' + result.error, 'error');
    }
  } catch (error) {
    console.error('Error guardando cliente:', error);
    mostrarMensaje('Error al guardar cliente', 'error');
  }
}

// ================== PRODUCTOS ==================
async function cargarProductos() {
  const productosBody = document.getElementById('productosBody');
  const productosGrid = document.getElementById('productosGrid');
  const busqueda = document.getElementById('busquedaProducto').value.toLowerCase();

  productosBody.innerHTML = '<tr><td colspan="6">Cargando productos...</td></tr>';
  productosGrid.innerHTML = '<p>Cargando productos...</p>';

  try {
    const result = await getProductos(empresaId);

    if (!result.success) throw new Error(result.error);

    const productosFiltrados = result.data.filter(producto => 
      producto.nombre.toLowerCase().includes(busqueda) || 
      (producto.codigo && producto.codigo.toLowerCase().includes(busqueda))
    );

    renderizarCardsProductos(productosGrid, productosFiltrados);
    configurarBotonesAgregar();

  } catch (error) {
    console.error('Error cargando productos:', error);
    productosBody.innerHTML = '<tr><td colspan="6">Error al cargar productos</td></tr>';
    productosGrid.innerHTML = '<p>Error al cargar productos</p>';
    mostrarMensaje('Error cargando productos: ' + error.message, 'error');
  }
}

function renderizarCardsProductos(container, productos) {
  container.innerHTML = '';
  
  if (productos.length === 0) {
    container.innerHTML = '<p>No se encontraron productos</p>';
    return;
  }

  productos.forEach(producto => {
    const card = document.createElement('div');
    card.className = 'producto-card';
    card.innerHTML = `
      <h4>${producto.nombre}</h4>
      <p class="precio">$${producto.precio.toFixed(2)}</p>
      <p class="stock">Stock: ${producto.stock}</p>
      <button class="btn-add" data-id="${producto.id}" 
              data-nombre="${producto.nombre}" 
              data-precio="${producto.precio}" 
              data-stock="${producto.stock}">
        Agregar
      </button>
    `;
    container.appendChild(card);
  });
}

function configurarBotonesAgregar() {
  document.querySelectorAll('.btn-add').forEach(btn => {
    btn.addEventListener('click', () => {
      const producto = {
        id: btn.dataset.id,
        nombre: btn.dataset.nombre,
        precio: parseFloat(btn.dataset.precio),
        stock: parseInt(btn.dataset.stock)
      };
      agregarProducto(producto);
    });
  });
}

async function cargarProductosDemo() {
  const productosGrid = document.getElementById('productosGrid');
  productosGrid.innerHTML = `
    <div class="producto-card">
      <h4>Producto Demo 1</h4>
      <p class="precio">$10.00</p>
      <p class="stock">Stock: 15</p>
      <button class="btn-add" data-id="demo1" data-nombre="Producto Demo 1" data-precio="10" data-stock="15">
        Agregar
      </button>
    </div>
    <div class="producto-card">
      <h4>Producto Demo 2</h4>
      <p class="precio">$15.50</p>
      <p class="stock">Stock: 8</p>
      <button class="btn-add" data-id="demo2" data-nombre="Producto Demo 2" data-precio="15.5" data-stock="8">
        Agregar
      </button>
    </div>
  `;
  configurarBotonesAgregar();
}

// ================== CUENTA ==================
function agregarProducto(producto) {
  const productoExistente = cuenta.find(p => p.id === producto.id);
  
  if (productoExistente) {
    if (productoExistente.cantidad < producto.stock) {
      productoExistente.cantidad += 1;
    } else {
      mostrarMensaje('No hay más stock disponible para este producto', 'error');
      return;
    }
  } else {
    if (producto.stock < 1) {
      mostrarMensaje('Producto sin stock disponible', 'error');
      return;
    }
    producto.cantidad = 1;
    cuenta.push(producto);
  }
  
  actualizarCuenta();
}

function actualizarCuenta() {
  const cuentaBody = document.getElementById('cuentaBody');
  cuentaBody.innerHTML = '';
  let total = 0;

  const productosAgrupados = {};
  cuenta.forEach(item => {
    if (!productosAgrupados[item.id]) {
      productosAgrupados[item.id] = {
        ...item,
        cantidadTotal: 0
      };
    }
    productosAgrupados[item.id].cantidadTotal += item.cantidad;
  });

  Object.values(productosAgrupados).forEach((producto) => {
    const subtotal = producto.precio * producto.cantidadTotal;
    total += subtotal;

    const fila = document.createElement('tr');
    fila.innerHTML = `
      <td>${producto.nombre}</td>
      <td>${producto.precio.toFixed(2)}</td>
      <td>
        <input type="number" 
               min="1" 
               max="${producto.stock}" 
               value="${producto.cantidadTotal}" 
               class="cantidad-input" 
               data-id="${producto.id}">
      </td>
      <td>${subtotal.toFixed(2)}</td>
      <td><button class="btn-danger btn-eliminar" data-id="${producto.id}">Eliminar</button></td>
    `;
    cuentaBody.appendChild(fila);
  });

  document.getElementById('totalVenta').textContent = total.toFixed(2);
  configurarEventosCantidad();
  configurarEventosEliminar();
}

function configurarEventosCantidad() {
  document.querySelectorAll('.cantidad-input').forEach(input => {
    input.addEventListener('change', (e) => {
      const productId = e.target.dataset.id;
      const nuevaCantidad = parseInt(e.target.value);
      
      if (nuevaCantidad >= 1) {
        const producto = cuenta.find(p => p.id === productId);
        if (producto && nuevaCantidad <= producto.stock) {
          producto.cantidad = nuevaCantidad;
          actualizarCuenta();
        } else {
          mostrarMensaje('Cantidad excede el stock disponible', 'error');
          e.target.value = producto.cantidad;
        }
      } else {
        mostrarMensaje('La cantidad debe ser al menos 1', 'error');
        e.target.value = 1;
      }
    });
  });
}

function configurarEventosEliminar() {
  document.querySelectorAll('.btn-eliminar').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const productId = e.target.dataset.id;
      cuenta = cuenta.filter(p => p.id !== productId);
      actualizarCuenta();
    });
  });
}

// ================== VENTA ==================
async function finalizarVenta() {
  const tipoVenta = document.getElementById('tipoVenta').value;
  if (!tipoVenta) {
    mostrarMensaje('Selecciona el tipo de venta', 'error');
    return;
  }
  
  if (cuenta.length === 0) {
    mostrarMensaje('Agrega productos a la cuenta', 'error');
    return;
  }

  const btnFinalizar = document.getElementById('finalizarVentaBtn');
  btnFinalizar.disabled = true;
  const textoOriginal = btnFinalizar.textContent;
  btnFinalizar.textContent = 'Procesando...';

  try {
    const productosVenta = cuenta.map(item => ({
      id: item.id,
      nombre: item.nombre,
      precio: item.precio,
      cantidad: item.cantidad
    }));

    const total = cuenta.reduce((sum, p) => sum + (p.precio * p.cantidad), 0);

    for (const item of cuenta) {
      const resultado = await getProducto(item.id);
      if (!resultado.success) {
        throw new Error(`Error verificando ${item.nombre}: ${resultado.error}`);
      }
      if (resultado.data.stock < item.cantidad) {
        throw new Error(`${item.nombre} - Stock insuficiente (${resultado.data.stock} disponibles)`);
      }
    }

    // Preparar datos de venta con cliente si existe
    const ventaData = {
      empresaId,
      tipoVenta,
      productos: productosVenta,
      total,
      usuarioId: currentUser?.uid,
      usuarioNombre: currentUser?.displayName || currentUser?.email
    };

    // Agregar datos del cliente si está seleccionado
    if (clienteSeleccionado) {
      ventaData.cliente = {
        id: clienteSeleccionado.id,
        tipoDocumento: clienteSeleccionado.tipoDocumento,
        numeroDocumento: clienteSeleccionado.numeroDocumento,
        nombre: clienteSeleccionado.nombre,
        telefono: clienteSeleccionado.telefono || '',
        email: clienteSeleccionado.email || '',
        direccion: clienteSeleccionado.direccion || ''
      };
    }

    const ventaResult = await addVenta(ventaData);

    if (!ventaResult.success) {
      throw new Error(ventaResult.error);
    }

    mostrarMensaje(`Venta completada por ${total.toFixed(2)}`);

    await generarFactura(ventaResult.id, {
      numeroVenta: ventaResult.id,
      fecha: new Date().toISOString(),
      productos: productosVenta,
      total: total,
      cliente: clienteSeleccionado,
      tipoVenta: tipoVenta
    });

    cancelarVenta();
    await cargarProductos();

  } catch (error) {
    console.error('Error en finalizarVenta:', error);
    mostrarMensaje(error.message, 'error');
  } finally {
    btnFinalizar.disabled = false;
    btnFinalizar.textContent = textoOriginal;
  }
}

function cancelarVenta() {
  cuenta = [];
  actualizarCuenta();
  document.getElementById('tipoVenta').value = '';
  document.getElementById('busquedaProducto').value = '';
  limpiarCliente();
}

// ================== FACTURA ==================
async function generarFactura(ventaId, datosVenta) {
  try {
    // Información del cliente
    const clienteHTML = datosVenta.cliente ? `
      <div class="cliente-info">
        <h3>Información del Cliente</h3>
        <p><strong>Nombre:</strong> ${datosVenta.cliente.nombre}</p>
        <p><strong>Documento:</strong> ${datosVenta.cliente.tipoDocumento} ${datosVenta.cliente.numeroDocumento}</p>
        ${datosVenta.cliente.telefono ? `<p><strong>Teléfono:</strong> ${datosVenta.cliente.telefono}</p>` : ''}
        ${datosVenta.cliente.email ? `<p><strong>Email:</strong> ${datosVenta.cliente.email}</p>` : ''}
        ${datosVenta.cliente.direccion ? `<p><strong>Dirección:</strong> ${datosVenta.cliente.direccion}</p>` : ''}
      </div>
    ` : '<p><em>Cliente no registrado</em></p>';

    const facturaHTML = `
      <div class="factura">
        <div class="factura-header">
          <h1>${empresaNombre}</h1>
          <h2>Factura de Venta</h2>
        </div>
        
        <div class="factura-info">
          <p><strong>Número de Venta:</strong> ${datosVenta.numeroVenta.substring(0, 8)}</p>
          <p><strong>Fecha:</strong> ${new Date(datosVenta.fecha).toLocaleString('es-CO')}</p>
          <p><strong>Tipo de Venta:</strong> ${datosVenta.tipoVenta}</p>
        </div>
        
        ${clienteHTML}
        
        <table>
          <thead>
            <tr>
              <th>Producto</th>
              <th>Cantidad</th>
              <th>Precio Unit.</th>
              <th>Subtotal</th>
            </tr>
          </thead>
          <tbody>
            ${datosVenta.productos.map(p => `
              <tr>
                <td>${p.nombre}</td>
                <td>${p.cantidad}</td>
                <td>${p.precio.toLocaleString('es-CO', { minimumFractionDigits: 2 })}</td>
                <td>${(p.precio * p.cantidad).toLocaleString('es-CO', { minimumFractionDigits: 2 })}</td>
              </tr>
            `).join('')}
          </tbody>
          <tfoot>
            <tr>
              <td colspan="3"><strong>TOTAL</strong></td>
              <td><strong>${datosVenta.total.toLocaleString('es-CO', { minimumFractionDigits: 2 })}</strong></td>
            </tr>
          </tfoot>
        </table>
        
        <div class="factura-footer">
          <p>¡Gracias por su compra!</p>
          <p style="font-size: 12px; margin-top: 20px;">Powered by Nexory POS</p>
        </div>
      </div>
    `;

    const ventanaFactura = window.open('', '_blank');
    ventanaFactura.document.write(`
      <html>
        <head>
          <title>Factura ${datosVenta.numeroVenta.substring(0, 8)}</title>
          <meta charset="UTF-8">
          <style>
            * {
              margin: 0;
              padding: 0;
              box-sizing: border-box;
            }
            body { 
              font-family: 'Arial', sans-serif; 
              padding: 20px;
              max-width: 800px;
              margin: 0 auto;
            }
            .factura { 
              border: 2px solid #333;
              padding: 30px;
              background: white;
            }
            .factura-header {
              text-align: center;
              margin-bottom: 30px;
              border-bottom: 2px solid #333;
              padding-bottom: 20px;
            }
            .factura-header h1 {
              font-size: 28px;
              color: #2196F3;
              margin-bottom: 10px;
            }
            .factura-header h2 {
              font-size: 20px;
              color: #666;
            }
            .factura-info {
              margin-bottom: 25px;
              padding: 15px;
              background: #f5f5f5;
              border-radius: 5px;
            }
            .factura-info p {
              margin: 8px 0;
              font-size: 14px;
            }
            .cliente-info {
              margin-bottom: 25px;
              padding: 15px;
              background: #e3f2fd;
              border-left: 4px solid #2196F3;
              border-radius: 5px;
            }
            .cliente-info h3 {
              margin-bottom: 10px;
              color: #1976D2;
              font-size: 16px;
            }
            .cliente-info p {
              margin: 5px 0;
              font-size: 14px;
            }
            table { 
              width: 100%; 
              border-collapse: collapse; 
              margin: 25px 0;
            }
            th, td { 
              border: 1px solid #ddd; 
              padding: 12px; 
              text-align: left; 
            }
            th { 
              background-color: #2196F3;
              color: white;
              font-weight: bold;
            }
            tbody tr:nth-child(even) {
              background-color: #f9f9f9;
            }
            tfoot td {
              background-color: #f0f0f0;
              font-size: 18px;
            }
            .factura-footer {
              margin-top: 30px;
              text-align: center;
              padding-top: 20px;
              border-top: 1px solid #ddd;
            }
            .factura-footer p {
              margin: 10px 0;
            }
            .btn-print {
              background: #4CAF50;
              color: white;
              border: none;
              padding: 12px 30px;
              font-size: 16px;
              cursor: pointer;
              border-radius: 5px;
              margin-top: 20px;
            }
            .btn-print:hover {
              background: #45a049;
            }
            @media print {
              .btn-print {
                display: none;
              }
              body {
                padding: 0;
              }
              .factura {
                border: none;
              }
            }
          </style>
        </head>
        <body>
          ${facturaHTML}
          <div style="text-align: center;">
            <button class="btn-print" onclick="window.print()">Imprimir Factura</button>
          </div>
        </body>
      </html>
    `);
    ventanaFactura.document.close();

  } catch (error) {
    console.error('Error generando factura:', error);
    mostrarMensaje('Error al generar factura, pero la venta se completó', 'error');
  }
}

// ================== EVENTOS ==================
function configurarEventListeners() {
  document.getElementById('buscarBtn').addEventListener('click', cargarProductos);
  document.getElementById('finalizarVentaBtn').addEventListener('click', finalizarVenta);
  document.getElementById('cancelarVentaBtn').addEventListener('click', cancelarVenta);
  
  document.getElementById('busquedaProducto').addEventListener('keypress', (e) => {
    if (e.key === 'Enter') cargarProductos();
  });
}