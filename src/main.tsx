import '@fontsource-variable/bodoni-moda/wght.css'
import '@fontsource-variable/instrument-sans/wght.css'
import './index.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { LimiteError } from './componentes/LimiteError'
import './lib/sync'
import { vigilarAvisos } from './lib/avisos'
import { vigilarCompra } from './lib/compras'
import { vigilarFallos } from './lib/diagnostics'
import { vigilarPantalla } from './lib/pantalla'
import { vigilarTeclado } from './lib/teclado'
import { vigilarWidget } from './lib/widgetBridge'

vigilarFallos()
vigilarTeclado()
vigilarPantalla()
vigilarAvisos()
vigilarWidget()
vigilarCompra()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <LimiteError>
      <App />
    </LimiteError>
  </StrictMode>,
)
