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
  /** Interruptor general: viene encendido; apagado, no llega ninguna notificación. */
  avisos: boolean
  recordatorio: boolean
  /** A la hora elegida, o a la que se empezó a practicar el día anterior (planAvisos.ts). */
  modoRecordatorio: 'fija' | 'inteligente'
  /** HH:MM, en la hora local. */
  horaRecordatorio: string
  /** Días de la semana, de 1 (domingo) a 7 (sábado). */
  diasRecordatorio: number[]
  avisoRacha: boolean
  /** Entre RACHA_DESDE y RACHA_HASTA. */
  horaRacha: string
  /** Mensajes para quien deja de practicar, hasta la pausa del séptimo día. */
  avisoVuelta: boolean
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
  avisos: true,
  recordatorio: true,
  modoRecordatorio: 'fija',
  horaRecordatorio: '19:00',
  diasRecordatorio: [1, 2, 3, 4, 5, 6, 7],
  avisoRacha: true,
  horaRacha: '21:00',
  avisoVuelta: true,
  avisoResumen: false,
}
const oyentes = new Set<() => void>()
/** La racha se avisa por la tarde o la noche, y antes del silencio de las 22:00. */
const RACHA_DESDE = '17:00'
const RACHA_HASTA = '21:45'
export const acotarRacha = (hora: string) => (hora < RACHA_DESDE ? RACHA_DESDE : hora > RACHA_HASTA ? RACHA_HASTA : hora)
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
      // Quien las tenga guardadas como apagadas sigue sin ellas. Antes solo había recordatorio, y cuenta igual.
      avisos: (d.avisos ?? d.recordatorio) !== false,
      recordatorio: d.avisos === undefined || d.recordatorio === true,
      modoRecordatorio: d.modoRecordatorio === 'inteligente' ? 'inteligente' : 'fija',
      horaRecordatorio: hora(d.horaRecordatorio, INICIAL.horaRecordatorio),
      diasRecordatorio: dias.length ? dias : INICIAL.diasRecordatorio,
      // Hasta la 4.3 venía apagado: al actualizar se enciende si hay recordatorio, y desde entonces decide el usuario.
      avisoRacha: d.avisoRacha === true || (d.modoRecordatorio === undefined && (d.avisos === undefined || d.recordatorio === true)),
      horaRacha: acotarRacha(hora(d.horaRacha, INICIAL.horaRacha)),
      // Sustituye al mensaje de ánimo diario: quien lo tenía apagado tampoco recibe estos.
      avisoVuelta: (d.avisoVuelta ?? d.avisoAnimo) !== false,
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
