import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

var rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(<App />);
}

// Register offline-first ES5 service worker (supported in iOS 11.3+ including iOS 12.5.8)
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  window.addEventListener('load', function () {
    navigator.serviceWorker.register('./sw.js').catch(function () {
      // Ignore registration failure in restricted preview frames
    });
  });
}
