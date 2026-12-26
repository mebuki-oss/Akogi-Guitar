/** Mantiene la pantalla encendida mientras la aplicación está a la vista, si el usuario lo pidió o durante un ejercicio. */
import { ajustesLocales, suscribirAjustes } from './ajustesLocales'

export const pantallaDisponible = 'wakeLock' in navigator

let bloqueo: WakeLockSentinel | null = null
let pidiendo = false
let ejercicios = 0
const haceFalta = () => ajustesLocales().pantallaEncendida || ejercicios > 0

async function actualizar() {
  if (!haceFalta()) {
    void bloqueo?.release()
    bloqueo = null
    return
  }
  // El navegador lo suelta solo al ocultar la página; hay que pedirlo otra vez al volver.
  if (document.hidden || pidiendo || (bloqueo && !bloqueo.released)) return
  pidiendo = true
  try {
    bloqueo = await navigator.wakeLock.request('screen')
  } catch { /* batería baja o sin permiso: se reintenta al volver */ }
  pidiendo = false
  if (!haceFalta()) void actualizar() // se apagó mientras se pedía
}

/** La retiene aunque el ajuste esté apagado. Devuelve cómo soltarla. */
export function retenerPantalla() {
  let retenida = true
  ejercicios++
  if (pantallaDisponible) void actualizar()
  return () => {
    if (!retenida) return
    retenida = false
    ejercicios--
    if (pantallaDisponible) void actualizar()
  }
}

export function vigilarPantalla() {
  if (!pantallaDisponible) return
  suscribirAjustes(() => void actualizar())
  document.addEventListener('visibilitychange', () => void actualizar())
  void actualizar()
}
