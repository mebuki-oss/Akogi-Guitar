type Sonido = typeof import('./sonido')

let cargado: Sonido | undefined
let pendiente: Promise<Sonido> | undefined

/** El sonido, si ya se cargó. */
export const sonido = () => cargado

export const cargarSonido = () =>
  (pendiente ??= import('./sonido').then(
    (s) => (cargado = s),
    (error) => {
      pendiente = undefined // sin conexión: se podrá volver a intentar
      throw error
    },
  ))

/** Lo adelanta con la interfaz ya en pantalla, para que el primer toque suene al instante. */
export const adelantarSonido = () => {
  const reloj = setTimeout(() => cargarSonido().catch(() => {}), 400)
  return () => clearTimeout(reloj)
}
