// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyBdFDyz1rxQweeF_xAJSczOB4QyQjccIpM",
  authDomain: "scrappingmapcrafrtsend.firebaseapp.com",
  projectId: "scrappingmapcrafrtsend",
  storageBucket: "scrappingmapcrafrtsend.firebasestorage.app",
  messagingSenderId: "266686568645",
  appId: "1:266686568645:web:e09dff381e9cbbdb9078ac",
  measurementId: "G-Z2ZE1XBJFW"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);