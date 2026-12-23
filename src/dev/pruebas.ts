/** Práctica inventada para el panel de desarrollo. Lleva el prefijo «dev-»: no se copia a la nube y la versión final la descarta. */
import { DE_PRUEBA } from '../lib/progreso'
import { aFecha, agruparPorDia, aplicarProgreso, calcularRacha, claveFecha, diaPracticado, obtenerEstado, sumarDias, type Sesion } from '../lib/practiceStore'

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

/** Primer día de la racha hacia atrás: hoy, o ayer si hoy aún no se practicó. */
const finRacha = (porDia: Map<string, Sesion[]>) => {
  const hoy = claveFecha()
  return diaPracticado(porDia.get(hoy)) ? hoy : sumarDias(hoy, -1)
}

/** Alarga la racha hacia atrás. Vacía el día de prueba siguiente, para que no se una a otros más antiguos. */
export function sumarRacha(dias: number) {
  const fin = finRacha(agruparPorDia(sesiones()))
  const total = calcularRacha(sesiones(), claveFecha()) + dias
  const corte = sumarDias(fin, -total)
  const nuevas = sesiones().filter((s) => !(esDePrueba(s) && s.fecha === corte))
  const porDia = agruparPorDia(nuevas)
  for (let n = 0; n < total; n++) {
    const dia = sumarDias(fin, -n)
    if (!diaPracticado(porDia.get(dia))) nuevas.push(crear(dia, 15))
  }
  guardar(nuevas)
}

/** El día de prueba más antiguo de la racha: al quitarlo, se acorta. */
export function ultimaDeRacha(lista: Sesion[]) {
  const porDia = agruparPorDia(lista)
  let ultima: Sesion | undefined
  for (let dia = finRacha(porDia); diaPracticado(porDia.get(dia)); dia = sumarDias(dia, -1))
    ultima = porDia.get(dia)!.find(esDePrueba) ?? ultima
  return ultima
}

export function restarRacha() {
  const ultima = ultimaDeRacha(sesiones())
  guardar(sesiones().filter((s) => s !== ultima))
}

/** Suma minutos al día de hoy. */
export function practicarHoy(minutos: number) {
  const id = `${DE_PRUEBA}${claveFecha()}`
  const previa = sesiones().find((s) => s.id === id)
  guardar([...sesiones().filter((s) => s.id !== id), crear(claveFecha(), (previa?.minutos ?? 0) + minutos)])
}

/** Doce semanas con práctica variada y una racha de 5 días, para ver el mapa y los widgets llenos. Cada vez sale uno distinto. */
export function llenarMapa() {
  const hoy = claveFecha()
  const nuevas = sesiones().filter((s) => !esDePrueba(s) || s.fecha === hoy)
  const porDia = agruparPorDia(nuevas)
  for (let n = 1; n <= 84; n++) {
    const fecha = sumarDias(hoy, -n)
    const descanso = n === 6 || (n > 6 && Math.random() < 0.3)
    if (!descanso && !diaPracticado(porDia.get(fecha))) nuevas.push(crear(fecha, [5, 12, 25, 50][Math.floor(Math.random() * 4)]))
  }
  guardar(nuevas)
}

export const quitarPruebas = () => guardar(sesiones().filter((s) => !esDePrueba(s)))
