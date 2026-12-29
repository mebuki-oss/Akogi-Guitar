import { useEffect, useEffectEvent } from 'react'
import { avisosDisponibles, cargarAvisos } from '../lib/avisos'

/** Al tocar una notificación recibe la pestaña que pide. Si el toque abrió Akogi, Android lo guarda hasta que se escucha aquí. */
export function useAvisoTocado(abrir: (pestana: unknown) => void) {
  const alTocar = useEffectEvent(abrir)

  useEffect(() => {
    if (!avisosDisponibles) return
    const escucha = cargarAvisos().then(({ LocalNotifications }) =>
      LocalNotifications.addListener('localNotificationActionPerformed', ({ notification }) => alTocar(notification?.extra?.targetTab)),
    )
    return () => void escucha.then((e) => e.remove())
  }, [])
}
