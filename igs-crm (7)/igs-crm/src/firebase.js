import { initializeApp } from "firebase/app";
import { getDatabase, ref, set, get, onValue, off } from "firebase/database";

// ═══════════════════════════════════════════════════════════════════════════
// ВАЖНО: замени ТОЛЬКО значения в кавычках ниже на свои из Firebase Console
// НЕ вставляй сюда код из Firebase! Только значения между кавычками!
// ═══════════════════════════════════════════════════════════════════════════
const firebaseConfig = {
  apiKey: "AIzaSyAs9o4Q7Td6sZ37E-qnBaNKi3bsD0Y8BAs",
  authDomain: "igs-crm-59901.firebaseapp.com",
  databaseURL: "https://igs-crm-59901-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "igs-crm-59901",
  storageBucket: "igs-crm-59901.firebasestorage.app",
  messagingSenderId: "160461403127",
  appId: "1:160461403127:web:1819c36739b7e0586a74f2",
  measurementId: "G-1HH187BK82"
};

let app = null;
let db = null;
let isFirebaseReady = false;

function isConfigured() {
  return !firebaseConfig.apiKey.startsWith("ВСТАВЬ");
}

try {
  if (isConfigured()) {
    app = initializeApp(firebaseConfig);
    db = getDatabase(app);
    isFirebaseReady = true;
  }
} catch (e) {
  console.error("Firebase error:", e);
}

export async function dbSet(path, data) {
  try { localStorage.setItem("igs_fb_" + path, JSON.stringify(data)); } catch(_) {}
  if (isFirebaseReady && db) {
    try { await set(ref(db, path), data); return true; } catch (e) { return false; }
  }
  return true;
}

export async function dbGet(path, defaultValue = null) {
  if (isFirebaseReady && db) {
    try {
      const snapshot = await get(ref(db, path));
      if (snapshot.exists()) return snapshot.val();
      return defaultValue;
    } catch (e) { /* fallback below */ }
  }
  try {
    const cached = JSON.parse(localStorage.getItem("igs_fb_" + path) || "null");
    if (cached !== null) return cached;
  } catch (_) {}
  return defaultValue;
}

export function dbListen(path, callback) {
  if (isFirebaseReady && db) {
    const dbRef = ref(db, path);
    onValue(dbRef, (snapshot) => { if (snapshot.exists()) callback(snapshot.val()); });
    return () => off(dbRef);
  }
  return () => {};
}

export function isOnline() {
  return isFirebaseReady;
}
