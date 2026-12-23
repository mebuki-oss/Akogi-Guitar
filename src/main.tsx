import '@fontsource-variable/bodoni-moda/wght.css'
import '@fontsource-variable/instrument-sans/wght.css'
import './index.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import './lib/sync'
import { vigilarPantalla } from './lib/pantalla'
import { vigilarRecordatorio } from './lib/recordatorio'
import { vigilarTeclado } from './lib/teclado'
import { vigilarWidget } from './lib/widgetBridge'

vigilarTeclado()
vigilarPantalla()
vigilarRecordatorio()
vigilarWidget()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
