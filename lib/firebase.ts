import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { 
  initializeFirestore, 
  getFirestore, 
  persistentLocalCache, 
  persistentMultipleTabManager 
} from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

const firebaseConfig = {
  apiKey: "AIzaSyAiNcddxD_INvM66nvh7kR0Ke0K1v1iBoM",
  authDomain: "thimb-dc24e.firebaseapp.com",
  projectId: "thimb-dc24e",
  storageBucket: "thimb-dc24e.firebasestorage.app",
  messagingSenderId: "786249908532",
  appId: "1:786249908532:web:41388998e382d18690e561"
};

// Modular Initialization (v9+)
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

export const authV9 = getAuth(app);
export const dbV9 = getFirestore(app);
export const storageV9 = getStorage(app);

// Compat Initialization (for existing code)
import firebase from 'firebase/compat/app';
import 'firebase/compat/auth';
import 'firebase/compat/firestore';
import 'firebase/compat/storage';

const appCompat = !firebase.apps.length ? firebase.initializeApp(firebaseConfig) : firebase.app();
export const auth = appCompat.auth();
export const db = appCompat.firestore();
export const storage = appCompat.storage();

auth.useDeviceLanguage();

export const isFirebaseConfigured = () => {
    return !!firebaseConfig.apiKey && !firebaseConfig.apiKey.includes('YOUR_REAL_API_KEY');
};