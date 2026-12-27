// Extrae de chords-db una posición para cada acorde que puede llevar una canción, y comprueba sus notas.
// Mayores, menores y séptimas salen de acordes.json (generar-acordes.mjs).
import { readFileSync, writeFileSync } from 'node:fs'

const db = JSON.parse(readFileSync(new URL('../node_modules/@tombatossals/chords-db/lib/guitar.json', import.meta.url)))
const AFINACION = [40, 45, 50, 55, 59, 64]
/** Notas de cada tipo, desde la raíz. Entre corchetes, las que se pueden omitir. */
const TIPOS = {
  dim: [0, 3, 6], dim7: [0, 3, 6, 9], aug: [0, 4, 8], aug7: [0, 4, 8, 10], sus2: [0, 2, 7], sus4: [0, 5, 7], '7sus4': [0, 5, 10, [7]],
  6: [0, 4, 9, [7]], 69: [0, 2, 4, 9, [7]], 9: [0, 2, 4, 10, [7]], 11: [0, 5, 10, [2, 4, 7]], 13: [0, 4, 9, 10, [2, 5, 7]],
  '7b9': [0, 1, 4, 10, [7]], '7#9': [0, 3, 4, 10, [7]], maj7: [0, 4, 11, [7]], maj9: [0, 2, 4, 11, [7]],
  m6: [0, 3, 9, [7]], m7: [0, 3, 10, [7]], m7b5: [0, 3, 6, 10], m9: [0, 2, 3, 10, [7]], m11: [0, 3, 5, 10, [2, 7]],
  mmaj7: [0, 3, 11, [7]], add9: [0, 2, 4, [7]], madd9: [0, 2, 3, [7]],
}
const NOTAS = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, Ab: 8, A: 9, Bb: 10, B: 11 }

const alturas = ({ frets, baseFret }) => frets.flatMap((t, i) => (t < 0 ? [] : [AFINACION[i] + (t > 0 ? t + baseFret - 1 : 0)]))
const elegir = (lista, raiz, notas, bajo) => {
  const opcionales = notas.find(Array.isArray) ?? []
  const obligadas = notas.filter((n) => !Array.isArray(n))
  const posicion = lista.find((p) => {
    const suenan = alturas(p).map((n) => (n - raiz) % 12)
    return suenan.every((n) => obligadas.includes(n) || opcionales.includes(n)) && obligadas.every((n) => suenan.includes(n)) &&
      (bajo === undefined || alturas(p)[0] % 12 === bajo) && p.frets.every((t, i) => t > 0 === p.fingers[i] > 0)
  })
  return posicion && { trastes: posicion.frets, dedos: posicion.fingers, cejillas: posicion.barres, trasteBase: posicion.baseFret }
}
/** Solo raíz y quinta, en las cuerdas graves. chords-db no los trae. */
const quinta = (raiz) => {
  if (raiz === 2) return { trastes: [-1, -1, 0, 2, 3, -1], dedos: [0, 0, 0, 1, 2, 0], cejillas: [], trasteBase: 1 }
  const cuerda = raiz >= 4 && raiz < 9 ? 0 : 1
  const traste = (raiz + 12 - (AFINACION[cuerda] % 12)) % 12
  const forma = traste ? [1, 3, 3] : [0, 2, 2]
  const manos = traste ? [1, 3, 4] : [0, 1, 2]
  const poner = (valores, vacio) => [...Array(cuerda).fill(vacio), ...valores, ...Array(3 - cuerda).fill(vacio)]
  return { trastes: poner(forma, -1), dedos: poner(manos, 0), cejillas: [], trasteBase: traste || 1 }
}

const salida = Object.values(db.chords).map((lista, raiz) => {
  const formas = { 5: quinta(raiz) }
  const poner = (clave, posicion) => (posicion ? (formas[clave] = posicion) : console.warn('Sin forma', raiz, clave))
  for (const [tipo, notas] of Object.entries(TIPOS)) poner(tipo, elegir(lista.find((a) => a.suffix === tipo).positions, raiz, notas))
  // Con otra nota en el bajo: la clave lleva sus semitonos desde la raíz, «/4» o «m/10».
  for (const { suffix, positions } of lista) {
    const [, menor, nota] = /^(m?)\/(.+)$/.exec(suffix) ?? []
    if (!nota) continue
    const bajo = NOTAS[nota]
    const desde = (bajo - raiz + 12) % 12
    poner(`${menor}/${desde}`, elegir(positions, raiz, [0, menor ? 3 : 4, ...(desde === 0 ? [] : [desde]), [7]], bajo))
  }
  return formas
})
writeFileSync(new URL('../src/datos/formas.json', import.meta.url), JSON.stringify(salida))
console.log('Formas generadas:', salida.reduce((n, f) => n + Object.keys(f).length, 0))
