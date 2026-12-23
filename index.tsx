import './index.css';
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { AuthProvider } from './components/AuthContext';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

// Force update when new service worker takes control
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!sessionStorage.getItem('sw-refreshed')) {
      sessionStorage.setItem('sw-refreshed', '1');
      window.location.reload();
    }
  });

  // Emergency cleanup: unregister legacy service workers (e.g., '/sw.js')
  navigator.serviceWorker.getRegistrations().then((registrations) => {
    const legacyRegs = registrations.filter((reg) => {
      const url = reg?.active?.scriptURL || reg?.installing?.scriptURL || reg?.waiting?.scriptURL || '';
      return url.endsWith('/sw.js');
    });
    if (legacyRegs.length > 0 && !sessionStorage.getItem('sw-legacy-cleaned')) {
      Promise.all(legacyRegs.map((reg) => reg.unregister())).then(() => {
        sessionStorage.setItem('sw-legacy-cleaned', '1');
        // Dopo l'unregister, ricarichiamo per permettere al nuovo SW (iniettato da VitePWA) di prendere controllo
        window.location.reload();
      });
    }
  }).catch(() => {
    // Ignora eventuali errori di enumerazione SW
  });
}

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <AuthProvider>
      <App />
    </AuthProvider>
  </React.StrictMode>
);