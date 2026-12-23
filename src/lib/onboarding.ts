/** Bienvenida de la primera vez: decide si se muestra y recuerda que ya se vio. */
import { haySesion } from './supabase'

const CLAVE = 'akogi_onboarding_done'
const oyentes = new Set<() => void>()

function marcarVista() {
  try {
    localStorage.setItem(CLAVE, 'true')
  } catch { /* sin almacenamiento */ }
}

function esPrimeraVez() {
  try {
    if (localStorage.getItem(CLAVE) === 'true') return false
    // Quien ya tiene datos o cuenta no es nuevo.
    if (haySesion() || Object.keys(localStorage).some((c) => c.startsWith('seis-cuerdas:'))) {
      marcarVista()
      return false
    }
    return true
  } catch {
    return false // no se podría recordar, y saldría en cada visita
  }
}

let abierto = esPrimeraVez()

function cambiar(valor: boolean) {
  abierto = valor
  oyentes.forEach((f) => f())
}

export const onboardingAbierto = () => abierto
export const suscribirOnboarding = (f: () => void) => {
  oyentes.add(f)
  return () => void oyentes.delete(f)
}
export const abrirOnboarding = () => cambiar(true)
export function terminarOnboarding() {
  marcarVista()
  cambiar(false)
}
