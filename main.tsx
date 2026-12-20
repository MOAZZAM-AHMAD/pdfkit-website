import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './styles.css';

document.title = 'PDFKit | Free Online PDF, Word & Excel Conversion Tools';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
