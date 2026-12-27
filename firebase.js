import { firebaseConfig } from './firebase-config.js';
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {
  getAuth, onAuthStateChanged, signOut, signInWithPhoneNumber,
  RecaptchaVerifier, signInWithEmailAndPassword, EmailAuthProvider,
  updatePassword, reauthenticateWithCredential,
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import {
  getFirestore, collection, doc, getDoc, getDocs, setDoc, addDoc, updateDoc,
  deleteDoc, query, where, orderBy, limit, onSnapshot, runTransaction,
  serverTimestamp, increment, writeBatch, Timestamp, arrayUnion, arrayRemove,
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

export {
  onAuthStateChanged, signOut, signInWithPhoneNumber, RecaptchaVerifier,
  signInWithEmailAndPassword, EmailAuthProvider, updatePassword,
  reauthenticateWithCredential, collection, doc, getDoc, getDocs, setDoc,
  addDoc, updateDoc, deleteDoc, query, where, orderBy, limit, onSnapshot,
  runTransaction, serverTimestamp, increment, writeBatch, Timestamp,
  arrayUnion, arrayRemove,
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
auth.languageCode = 'ar';
export const db = getFirestore(app);
