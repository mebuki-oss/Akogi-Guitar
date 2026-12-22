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

export const alCambiarPreferencias = (f: () => void) => void oyentes.add(f)
