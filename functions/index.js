const functions = require("firebase-functions");
const admin = require("firebase-admin");

// Inicialización robusta de Firebase Admin
try {
  admin.initializeApp({
    credential: admin.credential.applicationDefault(),
    databaseURL: `https://${process.env.GCLOUD_PROJECT}.firebaseio.com`
  });
} catch (error) {
  console.error('Error inicializando Firebase Admin:', error);
  // Si ya está inicializado, ignorar el error
  if (!/already exists/.test(error.message)) {
    throw error;
  }
}

// Configuración de logging profesional
const logger = require("firebase-functions/logger");
logger.info('Functions initialized', {timestamp: new Date().toISOString()});

exports.registrarEmpleado = functions
  .region('us-central1') // Especifica región
  .runWith({
    timeoutSeconds: 30,
    memory: '256MB',
    minInstances: 0,
    maxInstances: 3
  })
  .https.onCall(async (data, context) => {
    // Log de inicio
    logger.info('Iniciando registro de empleado', {
      auth: context.auth,
      data: { ...data, password: '***' } // No loguear contraseñas
    });

    try {
      // Validación de autenticación mejorada
      if (!context.auth) {
        logger.warn('Intento de acceso no autenticado');
        throw new functions.https.HttpsError(
          'unauthenticated',
          'Solo administradores pueden registrar empleados',
          { code: 'UNAUTHENTICATED' }
        );
      }

      // Validación exhaustiva de datos
      const requiredFields = ['nombre', 'correo', 'password', 'rol'];
      const missingFields = requiredFields.filter(field => !data[field]);
      
      if (missingFields.length > 0) {
        throw new functions.https.HttpsError(
          'invalid-argument',
          `Campos requeridos faltantes: ${missingFields.join(', ')}`,
          { missingFields }
        );
      }

      // Verificar formato de email
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.correo)) {
        throw new functions.https.HttpsError(
          'invalid-argument',
          'Formato de correo electrónico inválido',
          { field: 'correo' }
        );
      }

      // Verificar fortaleza de contraseña
      if (data.password.length < 6) {
        throw new functions.https.HttpsError(
          'invalid-argument',
          'La contraseña debe tener al menos 6 caracteres',
          { field: 'password', minLength: 6 }
        );
      }

      // Verificar empresa del administrador
      const empresaRef = admin.firestore().collection("empresas").doc(context.auth.uid);
      const empresaSnap = await empresaRef.get();

      if (!empresaSnap.exists) {
        logger.error('Administrador sin empresa registrada', { uid: context.auth.uid });
        throw new functions.https.HttpsError(
          'failed-precondition',
          'Primero debes registrar una empresa como administrador',
          { code: 'NO_COMPANY' }
        );
      }

      // Registrar usuario en Authentication con manejo de errores específico
      let userRecord;
      try {
        userRecord = await admin.auth().createUser({
          email: data.correo,
          emailVerified: false,
          password: data.password,
          displayName: data.nombre,
          disabled: false,
        });
        logger.info('Usuario creado en Auth', { uid: userRecord.uid });
      } catch (authError) {
        logger.error('Error en Firebase Auth:', authError);
        
        if (authError.code === 'auth/email-already-exists') {
          throw new functions.https.HttpsError(
            'already-exists',
            'El correo electrónico ya está registrado',
            { code: 'EMAIL_EXISTS' }
          );
        }
        
        throw new functions.https.HttpsError(
          'internal',
          'Error al crear usuario en Authentication',
          { authError: authError.message }
        );
      }

      // Crear documento en Firestore con transacción
      const batch = admin.firestore().batch();
      
      // Documento principal en colección empleados
      const empleadoRef = admin.firestore().collection("empleados").doc(userRecord.uid);
      batch.set(empleadoRef, {
        nombre: data.nombre,
        correo: data.correo,
        rol: data.rol,
        uid: userRecord.uid,
        empresaId: context.auth.uid,
        empresaNombre: empresaSnap.data().nombreEmpresa,
        fechaRegistro: admin.firestore.FieldValue.serverTimestamp(),
        activo: true,
        creadoPor: context.auth.token.email,
        ultimaActualizacion: admin.firestore.FieldValue.serverTimestamp()
      });

      // Documento en subcolección de la empresa
      const empresaEmpleadoRef = empresaRef.collection("empleados").doc(userRecord.uid);
      batch.set(empresaEmpleadoRef, {
        nombre: data.nombre,
        correo: data.correo,
        rol: data.rol,
        fechaRegistro: admin.firestore.FieldValue.serverTimestamp(),
        estado: 'activo'
      });

      await batch.commit();
      logger.info('Empleado registrado exitosamente', { uid: userRecord.uid });

      return {
        success: true,
        message: "Empleado registrado exitosamente",
        uid: userRecord.uid,
        timestamp: admin.firestore.FieldValue.serverTimestamp()
      };

    } catch (error) {
      logger.error('Error en registrarEmpleado:', {
        error: error.message,
        stack: error.stack,
        context: context.auth,
        data: { ...data, password: '***' }
      });

      // Si ya es un HttpsError, lo relanzamos
      if (error instanceof functions.https.HttpsError) {
        throw error;
      }

      // Para otros errores, generamos uno controlado
      throw new functions.https.HttpsError(
        'internal',
        'Ocurrió un error inesperado al registrar el empleado',
        { debug: 'INTERNAL_SERVER_ERROR' }
      );
    }
  });