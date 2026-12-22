// Extrae de chords-db solo mayores, menores y séptimas, y comprueba sus notas.
import { readFileSync, writeFileSync } from 'node:fs'

const db = JSON.parse(
  readFileSync(new URL('../node_modules/@tombatossals/chords-db/lib/guitar.json', import.meta.url)),
)
const AFINACION = [40, 45, 50, 55, 59, 64]
const TIPOS = { major: [0, 4, 7], minor: [0, 3, 7], 7: [0, 4, 7, 10] }

const salida = Object.values(db.chords).map((lista, raiz) =>
  Object.fromEntries(
    Object.entries(TIPOS).map(([tipo, intervalos]) => {
      const posiciones = lista
        .find((a) => a.suffix === tipo)
        .positions.map(({ frets, fingers, barres, baseFret }) => ({
          trastes: frets,
          dedos: fingers,
          cejillas: barres,
          trasteBase: baseFret,
        }))
        .filter((p) => {
          const notas = p.trastes.flatMap((t, i) =>
            t < 0 ? [] : [(AFINACION[i] + (t > 0 ? t + p.trasteBase - 1 : 0) - raiz) % 12],
          )
          const valida = notas.every((n) => intervalos.includes(n)) && notas.includes(0)
          if (!valida) console.warn('Descartada', raiz, tipo, p.trastes.join(), p.trasteBase)
          return valida
        })
      if (!posiciones.length) throw new Error(`Sin posiciones: ${raiz} ${tipo}`)
      return [tipo, posiciones]
    }),
  ),
)
writeFileSync(new URL('../src/datos/acordes.json', import.meta.url), JSON.stringify(salida))
console.log('Acordes generados')
