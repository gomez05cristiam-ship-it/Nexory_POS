// Usa solo CDN o solo npm, no ambos
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.11.0/firebase-app.js";
import { 
  getAuth, 
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  setPersistence,
  browserLocalPersistence
} from "https://www.gstatic.com/firebasejs/10.11.0/firebase-auth.js";
import { getFirestore, addDoc, collection } from "https://www.gstatic.com/firebasejs/10.11.0/firebase-firestore.js";


// firebase.js

const firebaseConfig = {
  apiKey: "AIzaSyDTyra-tKcaTcyOix0S2AYsadcX9seT0iE",
  authDomain: "nexorypos.firebaseapp.com",
  projectId: "nexorypos",
  storageBucket: "nexorypos.appspot.com",
  messagingSenderId: "481053263538",
  appId: "1:481053263538:web:296595471f371174f6ebab"
};


const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// Configura persistencia inmediatamente
setPersistence(auth, browserLocalPersistence)
  .catch((error) => {
    console.error("Error configurando persistencia:", error);
  });

export {
  app,
  auth,
  db,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged
};