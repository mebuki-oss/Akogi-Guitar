/** Fusión del progreso de dos dispositivos. Sin efectos: solo recibe datos y devuelve datos. */
import type { DatosPractica, Intento, Sesion, Tarea } from './practiceStore'

export type Progreso = Pick<DatosPractica, 'sesiones' | 'rutina' | 'rutinaActualizada' | 'borradas' | 'intentos'>

/** Prefijo de las sesiones inventadas con el panel de desarrollo. */
export const DE_PRUEBA = 'dev-'

export const RUTINA_INICIAL: Tarea[] = [
  { id: 'afinar', texto: 'Afinar la guitarra', minutos: 2 },
  { id: 'cambios', texto: 'Cambio de acordes', minutos: 5 },
  { id: 'metronomo', texto: 'Metrónomo', minutos: 5 },
  { id: 'cancion', texto: 'Canción', minutos: 10 },
]

const porMomento = (a: Sesion, b: Sesion) => a.momento - b.momento || (a.id < b.id ? -1 : 1)

function fusionarSesiones(a: Sesion[], b: Sesion[], borradas: Set<string>) {
  const porId = new Map<string, Sesion>()
  for (const s of [...a, ...b]) {
    const otra = porId.get(s.id)
    // El uso automático del día crece dentro de la misma sesión: vale la más avanzada.
    if (!borradas.has(s.id) && (!otra || s.minutos > otra.minutos)) porId.set(s.id, s)
  }
  // La misma tarea marcada el mismo día en dos dispositivos es una sola práctica: vale la primera.
  const tareas = new Set<string>()
  return [...porId.values()].sort(porMomento).filter((s) => {
    if (!s.tareaId) return true
    const clave = `${s.fecha} ${s.tareaId}`
    return !tareas.has(clave) && Boolean(tareas.add(clave))
  })
}

function fusionarRutina(local: Progreso, nube: Progreso): Pick<Progreso, 'rutina' | 'rutinaActualizada'> {
  if (local.rutinaActualizada > nube.rutinaActualizada) return local
  if (local.rutinaActualizada) return nube
  // Rutina local sin fecha: no se sabe cuál es más reciente, así que no se pierde ninguna tarea propia.
  const conocidas = new Set([...RUTINA_INICIAL, ...nube.rutina].map((t) => t.id))
  const propias = local.rutina.filter((t) => !conocidas.has(t.id))
  return propias.length ? { rutina: [...nube.rutina, ...propias], rutinaActualizada: Date.now() } : nube
}

const claveIntento = (i: Intento) => `${i.momento} ${i.par}`
/** Los intentos solo se añaden, nunca cambian: basta con juntarlos sin repetir. */
const fusionarIntentos = (a: Intento[], b: Intento[]) =>
  [...new Map([...a, ...b].map((i) => [claveIntento(i), i])).values()].sort((x, y) => x.momento - y.momento)

export function fusionar(local: Progreso, nube: Progreso | null): Progreso {
  if (!nube) return { ...local, rutinaActualizada: local.rutinaActualizada || Date.now() }
  const borradas = new Set([...nube.borradas, ...local.borradas])
  const { rutina, rutinaActualizada } = fusionarRutina(local, nube)
  return {
    sesiones: fusionarSesiones(nube.sesiones, local.sesiones, borradas),
    rutina,
    rutinaActualizada,
    borradas: [...borradas],
    intentos: fusionarIntentos(nube.intentos, local.intentos),
  }
}

/** Lo ocurrido aquí después de `desde`; lo anterior ya está a salvo en la cuenta que se usaba. */
export const posteriorA = (p: Progreso, desde: number): Progreso => ({
  sesiones: p.sesiones.filter((s) => s.momento > desde),
  borradas: [],
  intentos: p.intentos.filter((i) => i.momento > desde),
  ...(p.rutinaActualizada > desde
    ? { rutina: p.rutina, rutinaActualizada: p.rutinaActualizada }
    : { rutina: RUTINA_INICIAL, rutinaActualizada: 0 }),
})

const firma = (p: Progreso) =>
  JSON.stringify([
    p.sesiones.map((s) => [s.id, s.minutos]).sort(),
    p.rutina.map((t) => [t.id, t.texto, t.minutos]),
    p.rutinaActualizada,
    [...p.borradas].sort(),
    p.intentos.map(claveIntento).sort(),
  ])
export const mismoProgreso = (a: Progreso, b: Progreso) => firma(a) === firma(b)
