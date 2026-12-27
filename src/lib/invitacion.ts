/** Cuándo se puede invitar a comprar Akogi PRO: pocas veces, y nunca a quien ya lo tiene. */
import { estadoCompra } from './compras'
import { claveFecha } from './practiceStore'

/** Fuera de `seis-cuerdas:`, que es lo que mira la bienvenida para saber si alguien ya usaba Akogi. */
const CLAVE = 'akogi_invitacion'
const DIA = 864e5
/** Días sin invitar desde la última vez. La del afinador es más discreta: llega antes que la de abrir. */
const DESCANSO = { afinado: 3, abrir: 5 }

interface Registro {
  /** Primer día de uso, AAAA-MM-DD. */
  desde: string
  /** Última invitación, en ms; 0 si no hubo ninguna. */
  ultima: number
}

function leer(): Registro | null {
  try {
    const r = JSON.parse(localStorage.getItem(CLAVE) ?? 'null')
    return typeof r?.desde === 'string' && Number.isFinite(r.ultima) ? r : null
  } catch {
    return null // sin poder recordarlo, saldría siempre: mejor nunca
  }
}
function guardar(registro: Registro) {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(registro))
  } catch { /* sin almacenamiento no se invita */ }
}

if (!leer()) guardar({ desde: claveFecha(), ultima: 0 })

export function puedeInvitar(cual: keyof typeof DESCANSO) {
  const { completo, pendiente, precio } = estadoCompra()
  const registro = leer()
  if (completo || pendiente || !precio || !registro) return false
  if (cual === 'abrir' && registro.desde === claveFecha()) return false // primero, que conozca Akogi
  // Math.abs: si se cambió la hora del teléfono, la última puede quedar en el futuro.
  return Math.abs(Date.now() - registro.ultima) >= DESCANSO[cual] * DIA
}

/** También cuando abre la pantalla de compra por su cuenta: ya la ha visto. */
export function anotarInvitacion() {
  guardar({ desde: leer()?.desde ?? claveFecha(), ultima: Date.now() })
}

/** Solo en las versiones de prueba: como si hiciera mucho que no se invita. */
export function permitirInvitacion() {
  if (__PANEL__) guardar({ desde: '2026-01-01', ultima: 0 })
}
