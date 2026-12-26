import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react'
import { cargarSonido, sonido } from '../audio/carga'
import { compasesDe, PULSOS } from '../lib/entrenador'
import { retenerPantalla } from '../lib/pantalla'
import { vibrar } from '../lib/vibracion'

/** `cuenta` son los cuatro pulsos de entrada. `paso` se cuenta desde el primer acorde: en la entrada es negativo. */
export type Ejercicio =
  | { fase: 'quieto' | 'arrancando' }
  | { fase: 'cuenta' | 'tocando'; pulso: number; compas: number; acorde: 0 | 1 }

const QUIETO: Ejercicio = { fase: 'quieto' }
const enPaso = (paso: number): Ejercicio => {
  const compas = Math.floor(paso / PULSOS)
  return { fase: paso < 0 ? 'cuenta' : 'tocando', pulso: paso - compas * PULSOS, compas: Math.max(0, compas), acorde: compas > 0 && compas % 2 ? 1 : 0 }
}

/** Un minuto cambiando entre dos acordes, con un cambio cada cuatro pulsos. `alAcabar` solo se llama si se completa. */
export function useEjercicio({ bpm, alAcabar, alFallar }: { bpm: number; alAcabar: () => void; alFallar: () => void }) {
  const [estado, setEstado] = useState(QUIETO)
  const encendido = useRef(false)
  const soltarPantalla = useRef(() => {})
  const acabar = useEffectEvent(alAcabar)
  const terminado = useRef(false)

  const parar = useCallback(() => {
    if (!encendido.current) return
    encendido.current = false
    sonido()?.pararPulso()
    soltarPantalla.current()
    setEstado(QUIETO)
  }, [])

  const empezar = async () => {
    if (encendido.current) return
    encendido.current = true
    soltarPantalla.current = retenerPantalla() // un minuto sin tocar el teléfono: se apagaría a mitad
    setEstado({ fase: 'arrancando' })
    try {
      const { fijarBpm, iniciarAudio, iniciarPulso, sonarClic } = await cargarSonido()
      await iniciarAudio()
      if (!encendido.current) return // se detuvo mientras arrancaba el audio
      const fin = compasesDe(bpm) * PULSOS
      let siguiente = -PULSOS
      fijarBpm(bpm)
      iniciarPulso((momento) => {
        const paso = siguiente++
        const acento = paso < 0 ? 'medio' : paso % PULSOS ? 'debil' : 'fuerte'
        if (paso < fin) sonarClic(acento, momento)
        return () => {
          if (!encendido.current) return
          if (paso >= fin) {
            terminado.current = true
            return parar()
          }
          setEstado(enPaso(paso))
          vibrar(acento)
        }
      })
    } catch {
      parar()
      alFallar()
    }
  }

  useEffect(() => {
    if (estado.fase !== 'quieto' || !terminado.current) return
    terminado.current = false
    acabar()
  }, [estado])

  useEffect(() => {
    const alOcultar = () => document.hidden && parar()
    document.addEventListener('visibilitychange', alOcultar)
    return () => {
      document.removeEventListener('visibilitychange', alOcultar)
      parar()
    }
  }, [parar])

  return { estado, empezar, parar }
}
