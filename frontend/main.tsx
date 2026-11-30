/** Ponto de entrada da interface: liga a loja de dados, o App e os estilos na página. */

import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { ProvedorDaLoja } from './api/estado'
import './estilos/global.css'

createRoot(document.getElementById('raiz')!).render(
  <React.StrictMode>
    <ProvedorDaLoja>
      <App />
    </ProvedorDaLoja>
  </React.StrictMode>,
)
