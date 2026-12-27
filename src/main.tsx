import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

var rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(<App />);
}

// Manage offline service worker cleanly:
// - On dev preview URLs (ais-dev-*), unregister any old cache-first worker so edits show live.
// - On production / shared / home-screen app, register sw.js and check for updates on launch.
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  window.addEventListener('load', function () {
    var host = window.location.hostname || '';
    var isDevPreview = host.indexOf('ais-dev-') !== -1;

    if (isDevPreview) {
      navigator.serviceWorker.getRegistrations().then(function (regs) {
        for (var i = 0; i < regs.length; i++) {
          regs[i].unregister();
        }
      }).catch(function () {});
      if (window.caches && window.caches.keys) {
        window.caches.keys().then(function (names) {
          for (var j = 0; j < names.length; j++) {
            window.caches.delete(names[j]);
          }
        }).catch(function () {});
      }
      return;
    }

    navigator.serviceWorker.register('./sw.js').then(function (reg) {
      if (reg && reg.update) {
        reg.update().catch(function () {});
      }
    }).catch(function () {
      // Ignore registration failure in restricted frames
    });
  });
}
