import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

// Firebase config
const firebaseConfig = {
  apiKey: "AIzaSyC_pM3J6C69vzj_vrnrgeyzSEN-deoojuI",
  authDomain: "agriai-b4d1f.firebaseapp.com",
  projectId: "agriai-b4d1f",
  storageBucket: "agriai-b4d1f.appspot.com", // ✅ FIXED
  messagingSenderId: "912397532840",
  appId: "1:912397532840:web:65aee7a6022c16b82b4c9d",
};

// Initialize app
const app = initializeApp(firebaseConfig);

// Export services
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);

export default app;