import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { ThemeProvider } from './context/ThemeContext.jsx';
import axios from 'axios';
import './styles/unified.css';

// Route relative /api and /uploads requests (both fetch and axios) to VITE_API_URL when deployed separately
const _apiBase = (import.meta.env?.VITE_API_URL || '').replace(/\/+$/, '');
if (typeof window !== 'undefined' && _apiBase) {
  axios.defaults.baseURL = _apiBase;
  const _origFetch = window.fetch.bind(window);
  window.fetch = (input, init) => {
    if (typeof input === 'string' && (input.startsWith('/api/') || input.startsWith('/uploads/'))) {
      return _origFetch(`${_apiBase}${input}`, init);
    }
    return _origFetch(input, init);
  };
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <ThemeProvider>
        <AuthProvider>
          <App />
        </AuthProvider>
      </ThemeProvider>
    </BrowserRouter>
  </StrictMode>,
);

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(err => {
      console.warn('SW registration notice:', err);
    });
  });
}

