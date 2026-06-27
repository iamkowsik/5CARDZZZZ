import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
    apiKey: "AIzaSyCpbTLjH8ZsrhCGZJyV4NAVQFlo-pk8m7E",
    authDomain: "five-cardzz-46cfb.firebaseapp.com",
    projectId: "five-cardzz-46cfb",
    storageBucket: "five-cardzz-46cfb.firebasestorage.app",
    messagingSenderId: "883810143009",
    appId: "1:883810143009:web:0a701f7331d38741608c60",
    measurementId: "G-PC2ZWWQFKN"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
