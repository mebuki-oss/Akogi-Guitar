/** El diagrama de cualquier acorde de una canción. Los datos salen de scripts/generar-formas.mjs. */
import { mover, partir } from '../lib/acordeTexto'
import { posicionesDe, type Posicion, type Tipo } from './acordes'
import datos from './formas.json'

const FORMAS = datos as unknown as Record<string, Posicion>[]
const PROPIOS: Record<string, Tipo> = { '': 'major', m: 'minor', 7: '7' }
const ALIAS: Record<string, string> = {
  M: '', maj: '', sus: 'sus4', '7sus': '7sus4', 2: 'add9', add2: 'add9', '6/9': '69', '+': 'aug', '+7': 'aug7', '7#5': 'aug7', '7+': 'aug7', '7+5': 'aug7',
  ø: 'm7b5', ø7: 'm7b5', no3: '5',
}

/** El mismo acorde se escribe de muchas maneras: «CM7», «Cmaj7» o «CΔ». */
const tipoDe = (sufijo: string) => {
  const s = sufijo
    .replace(/[()]/g, '').replace(/♯/g, '#').replace(/♭/g, 'b')
    .replace(/^(?:min|-)/, 'm').replace(/-5/, 'b5').replace(/[°º]/, 'dim').replace(/[Δ△]7?/, 'maj7').replace(/M(?=[79])/, 'maj')
  return ALIAS[s] ?? s
}

/** Null si no hay una forma para ese acorde: entonces se muestra solo su nombre. */
export function formaDe(acorde: string): Posicion | null {
  const p = partir(acorde)
  if (!p) return null
  const tipo = tipoDe(p.sufijo)
  const bajo = p.bajo === null ? 0 : (p.bajo - p.raiz + 12) % 12
  if (bajo) return FORMAS[p.raiz][`${tipo === 'm7' && bajo === 10 ? 'm' : tipo}/${bajo}`] ?? null // en Am7/G, el sol ya es la séptima
  return tipo in PROPIOS ? posicionesDe(p.raiz, PROPIOS[tipo])[0] : (FORMAS[p.raiz][tipo] ?? null)
}

const alAire = (acorde: string) => {
  const f = formaDe(acorde)
  return !!f && !f.cejillas.length && f.trasteBase === 1 && f.trastes.includes(0)
}
const TRASTES = 7

/** Para cada traste, cuántos acordes se tocan en posición abierta. Los acordes son los que suenan. */
export function cejillasPara(acordes: string[]) {
  const opciones = Array.from({ length: TRASTES + 1 }, (_, cejilla) => ({
    cejilla,
    faciles: acordes.filter((a) => alAire(mover(a, -cejilla, { raiz: 0, menor: false }))).length,
  }))
  const mejor = Math.max(...opciones.map((o) => o.faciles))
  const primera = opciones.find((o) => mejor && o.faciles === mejor)
  return opciones.map((o) => ({ ...o, recomendada: o === primera }))
}
