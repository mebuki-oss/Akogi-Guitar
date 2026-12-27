/** Ajustes propios de este dispositivo: viven en localStorage y no se copian a la nube. */
import { useSyncExternalStore } from 'react'
import { esAfinacion, type IdAfinacion } from '../datos/afinaciones'

/** Lo que sube solo el tempo tras un minuto limpio, en BPM; 0 si no sube. */
export const SUBIDAS = [0, 2, 5] as const

export interface AjustesLocales {
  /** Nombre principal de las notas: C D E o Do Re Mi. */
  notacion: 'cifrado' | 'solfeo'
  /** Frecuencia del la de referencia, en Hz. */
  a4: number
  pantallaEncendida: boolean
  vibracion: boolean
  /** El entrenador de cambios oye la guitarra con el micrófono. */
  escuchar: boolean
  /** Los diagramas se dibujan para zurdos. */
  leftHanded: boolean
  /** Afinación del afinador; los acordes son siempre de la estándar. */
  selectedTuning: IdAfinacion
  speedTrainerStep: (typeof SUBIDAS)[number]
  /** Interruptor general: apagado, no llega ninguna notificación. */
  avisos: boolean
  recordatorio: boolean
  /** HH:MM, en la hora local. */
  horaRecordatorio: string
  /** Días de la semana, de 1 (domingo) a 7 (sábado). */
  diasRecordatorio: number[]
  /** Un mensaje al día para seguir con la guitarra. */
  avisoAnimo: boolean
  horaAnimo: string
  avisoRacha: boolean
  horaRacha: string
  avisoResumen: boolean
}

const CLAVE = 'seis-cuerdas:ajustes'
export const A4_MIN = 432
export const A4_MAX = 444
const INICIAL: AjustesLocales = {
  notacion: 'cifrado',
  a4: 440,
  pantallaEncendida: false,
  vibracion: false,
  escuchar: true,
  leftHanded: false,
  selectedTuning: 'standard',
  speedTrainerStep: 0,
  avisos: false,
  recordatorio: true,
  horaRecordatorio: '19:00',
  diasRecordatorio: [1, 2, 3, 4, 5, 6, 7],
  avisoAnimo: true,
  horaAnimo: '12:00',
  avisoRacha: false,
  horaRacha: '21:00',
  avisoResumen: false,
}
const oyentes = new Set<() => void>()
const hora = (v: string, defecto: string) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : defecto)

function leer(): AjustesLocales {
  try {
    const d = JSON.parse(localStorage.getItem(CLAVE) ?? '{}')
    const dias = INICIAL.diasRecordatorio.filter((n) => Array.isArray(d.diasRecordatorio) && d.diasRecordatorio.includes(n))
    return {
      notacion: d.notacion === 'solfeo' ? 'solfeo' : 'cifrado',
      a4: Number.isInteger(d.a4) && d.a4 >= A4_MIN && d.a4 <= A4_MAX ? d.a4 : INICIAL.a4,
      pantallaEncendida: d.pantallaEncendida === true,
      vibracion: d.vibracion === true,
      escuchar: d.escuchar !== false,
      leftHanded: d.leftHanded === true,
      selectedTuning: esAfinacion(d.selectedTuning) ? d.selectedTuning : INICIAL.selectedTuning,
      speedTrainerStep: SUBIDAS.find((n) => n === d.speedTrainerStep) ?? INICIAL.speedTrainerStep,
      // Antes solo había recordatorio: quien lo tenía encendido conserva los avisos.
      avisos: (d.avisos ?? d.recordatorio) === true,
      recordatorio: d.avisos === undefined || d.recordatorio === true,
      horaRecordatorio: hora(d.horaRecordatorio, INICIAL.horaRecordatorio),
      diasRecordatorio: dias.length ? dias : INICIAL.diasRecordatorio,
      avisoAnimo: d.avisoAnimo !== false,
      horaAnimo: hora(d.horaAnimo, INICIAL.horaAnimo),
      avisoRacha: d.avisoRacha === true,
      horaRacha: hora(d.horaRacha, INICIAL.horaRacha),
      avisoResumen: d.avisoResumen === true,
    }
  } catch {
    return INICIAL
  }
}

let estado = leer()
const avisar = () => oyentes.forEach((f) => f())

window.addEventListener('storage', (e) => {
  if (e.key !== CLAVE && e.key !== null) return
  estado = leer()
  avisar()
})

export function cambiarAjuste(cambio: Partial<AjustesLocales>) {
  estado = { ...estado, ...cambio }
  try {
    localStorage.setItem(CLAVE, JSON.stringify(estado))
  } catch { /* sin almacenamiento: vale para esta visita */ }
  avisar()
}

export const ajustesLocales = () => estado
export const suscribirAjustes = (f: () => void) => {
  oyentes.add(f)
  return () => void oyentes.delete(f)
}
export const useAjustesLocales = () => useSyncExternalStore(suscribirAjustes, ajustesLocales)
