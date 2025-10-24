import { 
  auth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword
} from '../firebase/firebase.js';



export const login = async (email, password) => {
  try {
    const userCredential = await signInWithEmailAndPassword(auth, email, password);
    
    // Guarda estado mínimo en localStorage
    localStorage.setItem('userEmail', userCredential.user.email);
    
    return {
      success: true,
      user: {
        uid: userCredential.user.uid,
        email: userCredential.user.email
      }
    };
  } catch (error) {
    return {
      success: false,
      error: getAuthErrorMessage(error.code),
      code: error.code
    };
  }
};

export const register = async (email, password, companyName) => {
  try {
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    const user = userCredential.user;
    
    return {
      success: true,
      user: {
        uid: user.uid,
        email: user.email
      }
    };
  } catch (error) {
    return {
      success: false,
      error: getAuthErrorMessage(error.code),
      code: error.code
    };
  }
};

function getAuthErrorMessage(code) {
  const errors = {
    'auth/email-already-in-use': 'El correo ya está registrado',
    'auth/invalid-email': 'Correo electrónico inválido',
    'auth/operation-not-allowed': 'Operación no permitida',
    'auth/weak-password': 'La contraseña debe tener al menos 6 caracteres',
    'auth/user-disabled': 'Cuenta deshabilitada',
    'auth/user-not-found': 'Usuario no encontrado',
    'auth/wrong-password': 'Contraseña incorrecta'
  };
  return errors[code] || 'Error desconocido';
}

export const logout = async () => {
  try {
    await auth.signOut();
    localStorage.removeItem('userEmail'); // Limpieza opcional
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
};
