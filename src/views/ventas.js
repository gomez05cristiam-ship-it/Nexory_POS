// 🔐 Importar Firebase Auth
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.11.0/firebase-auth.js";

// 🔥 Importar Firestore y funciones
import {
  collection,
  getDocs,
  query,
  where
} from "https://www.gstatic.com/firebasejs/10.11.0/firebase-firestore.js";

// 🔧 Conexión a la base de datos
import { db } from "../firebase/firebase.js";

// 🌐 Obtener empresa por correoAdmin
async function getEmpresaByAdmin(correo) {
  console.log("Consultando Firestore con:", correo);
  try {
    const q = query(collection(db, "empresas"), where("correoAdmin", "==", correo));
    const snapshot = await getDocs(q);

    if (!snapshot.empty) {
      const doc = snapshot.docs[0];
      return { success: true, data: { empresaId: doc.id, ...doc.data() } };
    }

    return { success: false, error: "Empresa no encontrada" };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// 🎯 Elementos del DOM
const ventasBody = document.getElementById('ventasBody');
const filtroNombre = document.getElementById('filtroNombre');
const filtroFecha = document.getElementById('filtroFecha');
const filtroTipo = document.getElementById('filtroTipo');
const filtroValorMin = document.getElementById('filtroValorMin');
const filtroValorMax = document.getElementById('filtroValorMax');
const aplicarFiltros = document.getElementById('aplicarFiltros');
const limpiarFiltros = document.getElementById('limpiarFiltros');
const totalVentas = document.getElementById('totalVentas');

let ventas = [];     // Almacena todas las ventas cargadas
let empresaId = null; // ID de la empresa logueada

// 📦 Cargar ventas solo de la empresa actual
async function cargarVentas() {
  try {
    const ventasRef = collection(db, "ventas");
    const snapshot = await getDocs(ventasRef);
    ventas = [];

    snapshot.forEach(doc => {
      const data = doc.data();

      // Mostrar solo ventas de esta empresa
      if (data.empresaId === empresaId) {
        const fechaObj = new Date(data.fecha.seconds * 1000);
        
        // 🔍 Log para ver el tipo de venta guardado
        console.log("Tipo de venta en BD:", data.tipoVenta);
        
        ventas.push({
          fechaObj: fechaObj, // Guardamos el objeto Date para ordenar
          fecha: fechaObj.toLocaleDateString('es-CO'),
          hora: fechaObj.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' }),
          fechaCompleta: fechaObj.toLocaleString('es-CO'),
          // Formato para comparación (YYYY-MM-DD)
          fechaISO: fechaObj.toISOString().split('T')[0],
          tipoVenta: data.tipoVenta || "Sin tipo",
          total: data.total,
          productos: data.productos || [],
          detalles: data.productos?.map(p => `${p.nombre} (${p.cantidad})`) || []
        });
      }
    });

    // 📊 Ordenar por fecha y hora (más recientes primero)
    ventas.sort((a, b) => b.fechaObj - a.fechaObj);

    console.log("Ventas cargadas:", ventas.length);
    mostrarVentas(ventas);
  } catch (error) {
    console.error("Error al cargar ventas:", error);
    alert("Error al cargar las ventas. Por favor recarga la página.");
  }
}

// 🖥️ Mostrar ventas en la tabla
function mostrarVentas(lista) {
  ventasBody.innerHTML = '';
  let total = 0;

  if (lista.length === 0) {
    ventasBody.innerHTML = '<tr><td colspan="4" style="text-align: center; padding: 20px;">No se encontraron ventas con los filtros aplicados</td></tr>';
    totalVentas.textContent = 'Total Vendido: $0';
    return;
  }

  lista.forEach(v => {
    const fila = `
      <tr>
        <td>${v.fechaCompleta}</td>
        <td>${v.tipoVenta}</td>
        <td>$${v.total.toLocaleString('es-CO')}</td>
        <td>${v.detalles.join(', ')}</td>
      </tr>
    `;
    ventasBody.innerHTML += fila;
    total += v.total;
  });

  totalVentas.textContent = `Total Vendido: $${total.toLocaleString('es-CO')}`;
  console.log(`Mostrando ${lista.length} ventas con total: $${total}`);
}

// 🎛️ Aplicar filtros
aplicarFiltros.addEventListener('click', () => {
  const nombre = filtroNombre.value.toLowerCase().trim();
  const fecha = filtroFecha.value; // Formato YYYY-MM-DD del input date
  const tipo = filtroTipo.value;
  const valorMin = filtroValorMin.value ? parseFloat(filtroValorMin.value) : null;
  const valorMax = filtroValorMax.value ? parseFloat(filtroValorMax.value) : null;

  console.log("Aplicando filtros:", { nombre, fecha, tipo, valorMin, valorMax });
  console.log("Tipos de venta disponibles:", [...new Set(ventas.map(v => v.tipoVenta))]);

  const filtradas = ventas.filter(v => {
    // Filtro por nombre de producto
    let coincideNombre = true;
    if (nombre) {
      coincideNombre = v.productos.some(p => 
        p.nombre.toLowerCase().includes(nombre)
      );
    }

    // Filtro por fecha (comparar en formato ISO YYYY-MM-DD)
    const coincideFecha = fecha ? v.fechaISO === fecha : true;

    // Filtro por tipo de venta (más flexible)
    let coincideTipo = true;
    if (tipo) {
      // Comparación exacta o parcial (case insensitive)
      coincideTipo = v.tipoVenta && 
                     (v.tipoVenta === tipo || 
                      v.tipoVenta.toLowerCase().includes(tipo.toLowerCase()));
      console.log(`Comparando: "${v.tipoVenta}" con "${tipo}" = ${coincideTipo}`);
    }

    // Filtro por valor mínimo
    const coincideMin = valorMin !== null ? v.total >= valorMin : true;

    // Filtro por valor máximo
    const coincideMax = valorMax !== null ? v.total <= valorMax : true;

    return coincideNombre && coincideFecha && coincideTipo && coincideMin && coincideMax;
  });

  console.log(`Filtradas: ${filtradas.length} de ${ventas.length} ventas`);
  mostrarVentas(filtradas);
});

// 🧹 Limpiar filtros
limpiarFiltros.addEventListener('click', () => {
  filtroNombre.value = '';
  filtroFecha.value = '';
  filtroTipo.value = '';
  filtroValorMin.value = '';
  filtroValorMax.value = '';
  console.log("Filtros limpiados");
  mostrarVentas(ventas);
});

// 🔐 Detectar usuario logueado y cargar empresa
onAuthStateChanged(getAuth(), async (user) => {
  if (!user) {
    alert("Debes iniciar sesión para ver ventas.");
    window.location.href = 'login.html';
    return;
  }

  const empresaResult = await getEmpresaByAdmin(user.email);

  if (!empresaResult.success) {
    alert("No se pudo encontrar la empresa asociada.");
    return;
  }

  empresaId = empresaResult.data.empresaId;
  console.log("Empresa activa:", empresaId);
  cargarVentas();
});