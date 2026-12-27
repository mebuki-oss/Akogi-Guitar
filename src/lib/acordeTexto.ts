/** Los acordes tal como se escriben en una canción: «C#m7», «D/F#» o, en solfeo, «LAm». */

export interface Partes {
  /** De 0 (do) a 11 (si). */
  raiz: number
  sufijo: string
  /** La nota del bajo, si es otra; null si no se indica. */
  bajo: number | null
  /** Las dos notas como se escribieron, siempre en cifrado y con # o b. */
  notas: [string, string?]
  /** Venía escrito como «LAm», no como «Am». */
  enSolfeo: boolean
}
export interface Tono { raiz: number; menor: boolean }

const SOLFEO: Record<string, string> = { DO: 'C', RE: 'D', MI: 'E', FA: 'F', SOL: 'G', LA: 'A', SI: 'B' }
const NATURALES: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
const NOTA = '([A-G]|DO|RE|MI|FA|SOL|LA|SI|Do|Re|Mi|Fa|Sol|La|Si)([#♯b♭]?)'
const SUFIJO = '((?:maj|min|dim|aug|sus|alt|add(?=[#♯b♭]?\\d)|(?:no|omit)\\d|[mM+°ºø△Δ-]|[#♯b♭]?(?:11|13|[245679])|/9|[()])*)'
const ACORDE = new RegExp(`^${NOTA}${SUFIJO}(?:/${NOTA})?$`)

const vuelta = (n: number) => ((n % 12) + 12) % 12

export function partir(texto: string): Partes | null {
  const m = ACORDE.exec(texto)
  if (!m) return null
  const [, nota, alteracion, sufijo, nota2, alteracion2] = m
  const leer = (n: string, a: string) => {
    const cifra = SOLFEO[n.toUpperCase()] ?? n
    const signo = a && ('#♯'.includes(a) ? '#' : 'b')
    return { nombre: cifra + signo, valor: vuelta(NATURALES[cifra] + (signo === '#' ? 1 : signo === 'b' ? -1 : 0)) }
  }
  const raiz = leer(nota, alteracion)
  const bajo = nota2 ? leer(nota2, alteracion2) : null
  return { raiz: raiz.valor, sufijo, bajo: bajo && bajo.valor, notas: [raiz.nombre, bajo?.nombre], enSolfeo: nota.length > 1 }
}

const BEMOLES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B']
const SOSTENIDOS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
/** En do y en sol se usan los de siempre, como en la pestaña Acordes. */
const MEZCLA = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']
const nombresEn = ({ raiz, menor }: Tono) => {
  const mayor = vuelta(raiz + (menor ? 3 : 0))
  return [5, 10, 3, 8, 1].includes(mayor) ? BEMOLES : [2, 9, 4, 11, 6].includes(mayor) ? SOSTENIDOS : MEZCLA
}

/** Sube o baja un acorde. `destino` es el tono al que va, para elegir entre sostenidos y bemoles. Lo que no es un acorde no cambia. */
export function mover(texto: string, semitonos: number, destino: Tono) {
  const partes = partir(texto)
  if (!partes) return texto
  const { raiz, sufijo, bajo, notas } = partes
  const nombres = nombresEn(destino)
  const [nota, grave] = vuelta(semitonos) ? [nombres[vuelta(raiz + semitonos)], bajo === null ? undefined : nombres[vuelta(bajo + semitonos)]] : notas
  return nota + sufijo + (grave ? `/${grave}` : '')
}

export const esMenor = (sufijo: string) => /^(?:m(?!aj)|-)/.test(sufijo)
export const leerTono = (texto: string): Tono | null => {
  const p = partir(texto.trim())
  return p && { raiz: p.raiz, menor: esMenor(p.sufijo) }
}
export const moverTono = ({ raiz, menor }: Tono, semitonos: number): Tono => ({ raiz: vuelta(raiz + semitonos), menor })
export const nombreTono = (tono: Tono) => nombresEn(tono)[tono.raiz] + (tono.menor ? 'm' : '')

/** Acordes propios de un tono mayor: semitonos desde la tónica y si son menores. */
const GRADOS = new Map([[0, false], [2, true], [4, true], [5, false], [7, false], [9, true]])

/** El tono en el que encajan más acordes de la canción, en el orden en que suenan. Si hay empate, deciden el primero y el último. */
export function tonoDe(acordes: string[]): Tono | null {
  const suenan = acordes.flatMap((a) => leerTono(a) ?? [])
  if (!suenan.length) return null
  const extremos = [suenan[0], suenan.at(-1)!]
  const veces = (lista: Tono[], raiz: number, menor: boolean) => lista.filter((a) => a.raiz === vuelta(raiz) && a.menor === menor).length
  const puntos = (tonica: number) =>
    suenan.filter((a) => GRADOS.get(vuelta(a.raiz - tonica)) === a.menor).length +
    (veces(extremos, tonica, false) + veces(extremos, tonica + 9, true)) * 0.6
  const tonica = [...Array(12).keys()].reduce((mejor, t) => (puntos(t) > puntos(mejor) ? t : mejor), suenan[0].raiz)
  const menor = veces(extremos, tonica + 9, true) > veces(extremos, tonica, false)
  return { raiz: vuelta(tonica + (menor ? 9 : 0)), menor }
}
