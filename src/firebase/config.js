import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

/**
 * Firebase Configuration
 * Option 1 (Recommended): Create a `.env` file in the root folder using `.env.example`.
 * Option 2 (Quickest for GitHub Pages): Paste your Firebase config values directly
 * below inside the fallback strings before running `npm run deploy`.
 */
const firebaseConfig = {
  apiKey: "AIzaSyB0kYx7T3e9y_bANUNp4udOCLHrCYaAo78",
  authDomain: "pulsecrm-system.firebaseapp.com",
  projectId: "pulsecrm-system",
  storageBucket: "pulsecrm-system.firebasestorage.app",
  messagingSenderId: "228763918664",
  appId: "1:228763918664:web:807d74ce881686fa8f937d",
  measurementId: "G-HVD6XXEMK1",
};

// Detects whether real Firebase credentials have been configured
export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
    !firebaseConfig.apiKey.includes('YOUR_') &&
    firebaseConfig.projectId &&
    !firebaseConfig.projectId.includes('YOUR_')
);

let app = null;
let auth = null;
let db = null;
let googleProvider = null;

if (isFirebaseConfigured) {
  app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = getFirestore(app);
  googleProvider = new GoogleAuthProvider();
  googleProvider.setCustomParameters({ prompt: 'select_account' });
}

export { app, auth, db, googleProvider };
