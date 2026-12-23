/** Momento del último cambio de preferencias hecho en este navegador (ISO), para comparar con la nube. */
const CLAVE = 'seis-cuerdas:preferencias-actualizadas'
const oyentes = new Set<() => void>()

export function leerMarca(): string | null {
  try {
    return localStorage.getItem(CLAVE)
  } catch {
    return null
  }
}

export function guardarMarca(fecha: string | null) {
  try {
    if (fecha) localStorage.setItem(CLAVE, fecha)
    else localStorage.removeItem(CLAVE)
  } catch { /* sin almacenamiento */ }
}

/** Lo llaman las acciones del usuario, no los cambios que llegan de la nube o de otra ventana. */
export function marcarCambio() {
  guardarMarca(new Date().toISOString())
  oyentes.forEach((f) => f())
}

/** Cambió el progreso. No toca la fecha de las preferencias, que se comparan aparte. */
export const avisarProgreso = () => oyentes.forEach((f) => f())

export const alCambiar = (f: () => void) => void oyentes.add(f)

/** Última cuenta con la que se sincronizó este dispositivo, y cuándo: evita mezclar los datos de dos personas. */
const CUENTA = 'seis-cuerdas:cuenta'

export function leerCuenta(): { id: string; fecha: number } | null {
  try {
    const c = JSON.parse(localStorage.getItem(CUENTA) ?? 'null')
    return typeof c?.id === 'string' && typeof c.fecha === 'number' ? c : null
  } catch {
    return null
  }
}

export function guardarCuenta(id: string, fecha: number) {
  try {
    localStorage.setItem(CUENTA, JSON.stringify({ id, fecha }))
  } catch { /* sin almacenamiento */ }
}
