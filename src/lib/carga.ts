/** Quita la pantalla de carga de Android cuando la interfaz ya está puesta. */
import { Capacitor } from '@capacitor/core'

export function quitarCarga() {
  if (Capacitor.isNativePlatform())
    void import('@capacitor/splash-screen').then(({ SplashScreen }) => SplashScreen.hide()).catch(() => {})
}
