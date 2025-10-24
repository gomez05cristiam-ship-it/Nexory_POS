// src/auth/auth.js
import { initializeApp } from "firebase/app";
import { 
  getAuth, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "firebase/auth";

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

export { 
  auth, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged
};