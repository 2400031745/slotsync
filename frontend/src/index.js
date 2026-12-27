import React from 'react';
import ReactDOM from 'react-dom/client';
import './styles/index.css';
import App from './App';
import { applyThemeToDom, getInitialTheme } from './context/ThemeContext';

// Apply saved/OS theme synchronously before React renders to prevent flash-of-wrong-theme (CSP-safe)
applyThemeToDom(getInitialTheme());

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
