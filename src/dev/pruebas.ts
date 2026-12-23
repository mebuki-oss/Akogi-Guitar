/** Práctica inventada para el panel de desarrollo. Lleva el prefijo «dev-»: no se copia a la nube y la versión final la descarta. */
import { DE_PRUEBA } from '../lib/progreso'
import { aFecha, agruparPorDia, aplicarProgreso, claveFecha, diaPracticado, obtenerEstado, sumarDias, type Sesion } from '../lib/practiceStore'

const sesiones = () => obtenerEstado().datos.sesiones
const guardar = (nuevas: Sesion[]) => aplicarProgreso({ ...obtenerEstado().datos, sesiones: nuevas })
const crear = (fecha: string, minutos: number): Sesion => ({
  id: `${DE_PRUEBA}${fecha}`,
  fecha,
  momento: aFecha(fecha).getTime() + 12 * 3_600_000,
  categoria: 'Otro',
  minutos,
  nota: 'Prueba',
  origen: 'manual',
})
const esDePrueba = (s: Sesion) => s.id.startsWith(DE_PRUEBA)
export const contarPruebas = (lista: Sesion[]) => lista.filter(esDePrueba).length

/** Alarga la racha hacia atrás, sin tocar los días que ya tienen práctica. */
export function sumarRacha(dias: number) {
  const porDia = agruparPorDia(sesiones())
  const hoy = claveFecha()
  let dia = diaPracticado(porDia.get(hoy)) ? hoy : sumarDias(hoy, -1)
  const nuevas = [...sesiones()]
  for (let faltan = dias; faltan > 0; dia = sumarDias(dia, -1)) {
    if (diaPracticado(porDia.get(dia))) continue
    nuevas.push(crear(dia, 15))
    faltan--
  }
  guardar(nuevas)
}

/** Quita el día de prueba más antiguo. */
export function restarRacha() {
  const antigua = sesiones().filter(esDePrueba).sort((a, b) => (a.fecha < b.fecha ? -1 : 1))[0]
  if (antigua) guardar(sesiones().filter((s) => s !== antigua))
}

/** Suma minutos al día de hoy. */
export function practicarHoy(minutos: number) {
  const id = `${DE_PRUEBA}${claveFecha()}`
  const previa = sesiones().find((s) => s.id === id)
  guardar([...sesiones().filter((s) => s.id !== id), crear(claveFecha(), (previa?.minutos ?? 0) + minutos)])
}

/** Doce semanas con práctica variada, para ver el mapa y los widgets llenos. */
export function llenarMapa() {
  const porDia = agruparPorDia(sesiones())
  const nuevas = [...sesiones()]
  for (let n = 1; n <= 84; n++) {
    const fecha = sumarDias(claveFecha(), -n)
    const minutos = [0, 5, 30, 12, 0, 50, 20][(n * n + 3 * n) % 7]
    if (minutos && !porDia.has(fecha)) nuevas.push(crear(fecha, minutos))
  }
  guardar(nuevas)
}

export const quitarPruebas = () => guardar(sesiones().filter((s) => !esDePrueba(s)))
