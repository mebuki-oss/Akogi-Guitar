/** Mantiene la pantalla encendida mientras la aplicación está a la vista, si el usuario lo pidió. */
import { ajustesLocales, suscribirAjustes } from './ajustesLocales'

export const pantallaDisponible = 'wakeLock' in navigator

let bloqueo: WakeLockSentinel | null = null
let pidiendo = false

async function actualizar() {
  if (!ajustesLocales().pantallaEncendida) {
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
  if (!ajustesLocales().pantallaEncendida) void actualizar() // se apagó mientras se pedía
}

export function vigilarPantalla() {
  if (!pantallaDisponible) return
  suscribirAjustes(() => void actualizar())
  document.addEventListener('visibilitychange', () => void actualizar())
  void actualizar()
}
