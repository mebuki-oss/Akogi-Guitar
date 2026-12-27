/**
 * Compra única de Akogi completo: el entrenador entero y canciones sin límite.
 * La cobra y la recuerda Google Play (ComprasPlugin.kt); aquí solo queda una copia, para que quien pagó lo tenga también sin conexión.
 */
import { Capacitor, registerPlugin } from '@capacitor/core'
import { useSyncExternalStore } from 'react'

export interface EstadoCompra {
  completo: boolean
  /** Con la moneda del usuario; null si Google Play no lo ofrece ahora. */
  precio: string | null
  /** Pagará en efectivo o falta que alguien lo apruebe: aún no está desbloqueado. */
  pendiente: boolean
}
/** Lo que responde Google Play. Sin `comprado`, no lo pudo comprobar. */
interface Consulta { comprado?: boolean; pendiente: boolean; precio?: string }

const Compras = registerPlugin<{
  consultar(): Promise<Consulta>
  comprar(): Promise<Consulta>
  addListener(evento: 'cambio', alCambiar: () => void): Promise<unknown>
}>('Compras')

const CLAVE = 'seis-cuerdas:compra'
/** Solo en las versiones de prueba: desbloquea sin comprar, desde el panel de desarrollo. */
const PRUEBA = 'seis-cuerdas:compra-prueba'
/** Un precio inventado, para ver el botón de pago donde no hay Google Play. */
const PRUEBA_PRECIO = 'seis-cuerdas:precio-prueba'
const PRECIO = '3,99 US$ (ejemplo)'
const tienda = Capacitor.getPlatform() === 'android'
const oyentes = new Set<() => void>()

const leer = (clave: string) => {
  try {
    return localStorage.getItem(clave) === 'si'
  } catch {
    return false
  }
}
const guardar = (clave: string, si: boolean) => {
  try {
    if (si) localStorage.setItem(clave, 'si')
    else localStorage.removeItem(clave)
  } catch { /* sin almacenamiento: Google Play lo recuerda */ }
}

let real: EstadoCompra = { completo: leer(CLAVE), precio: null, pendiente: false }
let deprueba = __PANEL__ && leer(PRUEBA)
let conPrecio = __PANEL__ && leer(PRUEBA_PRECIO)
const juntar = (): EstadoCompra => ({ ...real, completo: real.completo || deprueba, precio: real.precio ?? (conPrecio ? PRECIO : null) })
let estado = juntar()

function publicar(cambio: Partial<EstadoCompra>) {
  real = { ...real, ...cambio }
  estado = juntar()
  oyentes.forEach((f) => f())
}

function aplicar({ comprado, pendiente, precio }: Consulta) {
  if (comprado !== undefined) guardar(CLAVE, comprado)
  publicar({ ...(comprado !== undefined && { completo: comprado, pendiente }), precio: precio ?? real.precio })
}

/** Pregunta a Google Play. Si no responde, todo sigue como estaba: nadie pierde lo que compró. */
export async function revisarCompra() {
  if (!tienda) return
  try {
    aplicar(await Compras.consultar())
  } catch { /* se reintenta al abrir el entrenador o al volver a la aplicación */ }
}

/** Abre la ventana de pago de Google Play. Lanza un error si no se pudo; cancelar no lo es. */
export async function comprar() {
  if (conPrecio && !real.precio) return simularCompra(true)
  aplicar(await Compras.comprar())
  if (!real.completo) await revisarCompra() // por si ya lo tenía
}

export const estadoCompra = () => estado
export const suscribirCompra = (f: () => void) => {
  oyentes.add(f)
  return () => void oyentes.delete(f)
}
export const useCompra = () => useSyncExternalStore(suscribirCompra, estadoCompra)

export const esDePrueba = () => deprueba
export function simularCompra(si: boolean) {
  if (!__PANEL__) return
  deprueba = si
  guardar(PRUEBA, si)
  publicar({})
}

export const esPrecioDePrueba = () => conPrecio
export function simularPrecio(si: boolean) {
  if (!__PANEL__) return
  conPrecio = si
  guardar(PRUEBA_PRECIO, si)
  publicar({})
}

/** Al abrir y al volver: así llegan los pagos en efectivo, los reembolsos y las compras hechas en otro teléfono. */
export function vigilarCompra() {
  if (!tienda) return
  void Compras.addListener('cambio', () => void revisarCompra())
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && void revisarCompra())
  void revisarCompra()
}
