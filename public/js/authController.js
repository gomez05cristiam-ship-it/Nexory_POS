// Importa desde tu archivo de configuración, no directamente de firebase-auth
import { auth, db } from "../firebase/firebase.js"; // Asegúrate de que la ruta sea correcta
import { 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword 
} from "https://www.gstatic.com/firebasejs/10.11.0/firebase-auth.js";
import { collection, addDoc } from "https://www.gstatic.com/firebasejs/10.11.0/firebase-firestore.js";

import { signOut } from "https://www.gstatic.com/firebasejs/10.11.0/firebase-auth.js";

export const logout = async () => {
  try {
    await signOut(auth);
    return { success: true };
  } catch (error) {
    console.error("Error al cerrar sesión:", error);
    return { success: false, error: error.message };
  }
};



async function login(email, password) {
  try {
    const userCredential = await signInWithEmailAndPassword(auth, email, password);
    return userCredential.user;
  } catch (error) {
    throw error;
  }
}

async function register(email, password, companyName) {
  try {
    // 1. Registrar usuario en Authentication
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    const user = userCredential.user;

    // 2. Guardar empresa en Firestore
    await addDoc(collection(db, "empresas"), {
      nombreEmpresa: companyName,
      correoAdmin: email,
      uidAdmin: user.uid,
      fechaCreacion: new Date()
    });

    return user;
  } catch (error) {
    throw error;
  }
}

export { login, register };