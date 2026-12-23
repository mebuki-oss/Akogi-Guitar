import { Capacitor } from '@capacitor/core'
import { useEffect, useEffectEvent } from 'react'

/** Botón Atrás de Android: cierra lo que esté abierto, vuelve al inicio o sale. En la web no hace nada. */
export function useBotonAtras(enInicio: boolean, irAlInicio: () => void) {
  const alPulsar = useEffectEvent((salir: () => void) => {
    // El último diálogo abierto es el de encima; con «cancel» se cierra igual que con Escape.
    const dialogo = [...document.querySelectorAll('dialog[open]')].at(-1)
    if (dialogo) dialogo.dispatchEvent(new Event('cancel', { cancelable: true }))
    else if (enInicio) salir()
    else irAlInicio()
  })

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return
    const escucha = import('@capacitor/app').then(({ App }) =>
      App.addListener('backButton', () => alPulsar(() => void App.minimizeApp())),
    )
    return () => void escucha.then((e) => e.remove())
  }, [])
}
