import { checkAuth } from '@/auth/authMiddleware.js';
import { getEmpresaByAdmin, addEmpleado } from '../firestore/db.js';

document.addEventListener('DOMContentLoaded', async () => {
  const authResult = await checkAuth();
  if (!authResult.isAuthenticated) {
    alert('Debes iniciar sesión como administrador');
    location.href = '/';
    return;
  }

  const empresaResult = await getEmpresaByAdmin(authResult.user.email);
  if (!empresaResult.success) {
    alert('No se encontró la empresa del administrador');
    return;
  }

  const empresaId = empresaResult.data.id;
  const form = document.getElementById('formEmpleado');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const empleado = {
      nombre: document.getElementById('nombre').value.trim(),
      correo: document.getElementById('correo').value.trim(),
      rol: document.getElementById('rol').value,
    };

    const result = await addEmpleado(empresaId, empleado);

    if (result.success) {
      alert('Empleado registrado correctamente ✅');
      form.reset();
    } else {
      alert('Error al registrar empleado: ' + result.error);
    }
  });
});
