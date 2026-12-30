import { describe, expect, test } from 'vitest'
import type { Textos } from '.'
import { RAICES, TIPOS } from '../datos/acordes'
import { MENSAJES } from '../lib/planAvisos'
import { en } from './en'
import { es } from './es'
import { ja } from './ja'
import { pt } from './pt'

const IDIOMAS = { es, en, pt, ja }
const OTROS = ['en', 'pt', 'ja'] as const
type Hoja = string | ((...datos: unknown[]) => unknown)

/** Cada texto con su ruta: `practica.frases.anime.3`. */
function hojas(nodo: unknown, ruta = ''): [string, Hoja][] {
  if (typeof nodo === 'string' || typeof nodo === 'function') return [[ruta, nodo as Hoja]]
  return Object.entries(nodo as object).flatMap(([clave, v]) => hojas(v, ruta ? `${ruta}.${clave}` : clave))
}
/** Listas de frases sueltas: cada idioma puede tener las suyas. */
const LISTA_LIBRE = /^practica\.frases\.(musicos|anime|memes)\.\d+$/
const fijas = (t: Textos) => new Map(hojas(t).filter(([ruta]) => !LISTA_LIBRE.test(ruta)))

/** Lo que devuelve un texto con datos, en una sola línea. Los datos son cifras distintas, fáciles de buscar. */
const DATOS = [2, 3, 4, 5]
const decir = (f: Hoja, datos: unknown[] = DATOS) => (typeof f === 'string' ? f : hojas({ r: f(...datos) }).map(([, v]) => v).join(' | '))
/** Recibe el tipo de acorde, que es una palabra: se prueba aparte. */
const NOMBRE = 'acordes.nombre'
/** Se escriben igual en portugués que en español. */
const IGUALES_PT = ['pro.comprar', 'pro.restaurar', 'practica.ultimasSemanas', 'ajustes.registro']

describe.each(OTROS)('%s', (idioma) => {
  const suyas = fijas(IDIOMAS[idioma])
  const base = fijas(es)

  test('tiene exactamente las mismas claves que el español', () => {
    expect([...suyas.keys()].sort()).toEqual([...base.keys()].sort())
  })

  test('muestra los mismos datos que el español en cada texto', () => {
    const faltan = [...base].flatMap(([ruta, f]) => {
      if (typeof f === 'string' || ruta === NOMBRE) return []
      const suya = decir(suyas.get(ruta)!)
      return DATOS.filter((n) => decir(f).includes(String(n)) && !suya.includes(String(n))).map((n) => `${ruta}: no muestra el dato ${n - 1} → «${suya}»`)
    })
    expect(faltan).toEqual([])
  })

  test('no se ha quedado ningún texto largo en español', () => {
    const iguales = [...base].filter(([ruta, f]) => decir(f).length > 14 && decir(suyas.get(ruta)!) === decir(f)).map(([ruta]) => ruta)
    expect(iguales).toEqual(idioma === 'pt' ? IGUALES_PT : [])
    const todo = hojas(IDIOMAS[idioma]).map(([ruta, f]) => `${ruta}: ${decir(f)}`)
    expect(todo.filter((s) => /[¿¡ñ]/.test(s) || / (el|los|las|una|del|con|más|días|tu) .*\b(el|los|las|una|del|con|más|días|tu)\b /.test(` ${s} `) && idioma !== 'pt')).toEqual([])
  })
})

test.each(Object.entries(IDIOMAS))('%s: ningún texto está vacío ni enseña un dato roto', (_, t) => {
  const malos = hojas(t).flatMap(([ruta, f]) => {
    if (/^practica\.diasSemana|^canciones\.ejemplo/.test(ruta)) return [] // con huecos a propósito
    const casos =
      ruta === NOMBRE ? ['major', 'minor', '7'].map((tipo) => decir(f, ['C', 'Do', tipo]))
      : /[cC]uerda$/.test(ruta) ? [1, 2, 3, 4, 5, 6].map((n) => decir(f, [n, 'Mi']))
      : [decir(f), decir(f, [1, 1, 1, 1]), decir(f, [0, 1, 1, 1])]
    return casos.filter((s) => !s.trim() || /undefined|NaN|null|\[object|\$\{| {2}/.test(s)).map((s) => `${ruta}: «${s}»`)
  })
  expect(malos).toEqual([])
})

test.each(Object.entries(IDIOMAS))('%s: es una aplicación de teléfono: no habla del navegador, de formatos de archivo ni de teclas', (_, t) => {
  const TECNICO = /navegador|browser|ブラウザ|JSON|localhost|HTTPS|espacio para|spacebar|press space|スペースキー/i
  expect(hojas(t).map(([ruta, f]) => `${ruta}: ${decir(f)}`).filter((s) => TECNICO.test(s))).toEqual([])
})

test.each(Object.entries(IDIOMAS))('%s: al nombrar un botón o una sección, dice lo mismo que se lee en ellos', (_, t) => {
  expect(t.metronomo.ayuda).toContain(t.metronomo.marcar)
  for (const nombre of [t.ajustes.titulo, t.ajustes.datos, t.respaldo.exportar]) expect(t.pro.canciones.copia).toContain(nombre)
  for (const nombre of [t.ajustes.titulo, t.ajustes.datos]) expect(t.nube.detalle).toContain(nombre)
  expect(t.reporte.errorCopiar).toContain(t.reporte.ver)
})

test.each(Object.entries(IDIOMAS))('%s: los 36 acordes tienen nombres distintos', (_, t) => {
  const nombres = TIPOS.flatMap(({ valor: tipo }) => RAICES.map((r) => t.acordes.nombre(r, r, tipo)))
  expect(new Set(nombres).size).toBe(36)
})

test('el japonés está en japonés', () => {
  const sin = hojas(ja).filter(([ruta, f]) => !/[ぁ-んァ-ヶ一-龯]/.test(decir(f)) && decir(f).length > 14 && !LISTA_LIBRE.test(ruta)).map(([ruta, f]) => `${ruta}: ${decir(f)}`)
  expect(sin).toEqual([])
})

test.each(Object.entries(IDIOMAS))('%s: la púa siempre tiene otra frase que decir, con cualquier racha', (_, t) => {
  for (let racha = 0; racha <= 400; racha++)
    for (const faltan of [1, 2, 15, 60])
      for (const [animo, frases] of Object.entries(t.practica.mensajes(racha, faltan)))
        expect(new Set(frases).size, `${animo}, racha ${racha}`).toBeGreaterThan(1)
  for (const lista of [t.practica.frases.musicos, t.practica.frases.anime, t.practica.frases.memes]) {
    expect(lista.length).toBeGreaterThan(1)
    expect(new Set(lista).size).toBe(lista.length)
  }
})

test.each(Object.entries(IDIOMAS))('%s: la semana tiene siete días', (_, t) => expect(t.practica.diasSemana).toHaveLength(7))

test.each(Object.entries(IDIOMAS))('%s: cada notificación tiene tres mensajes o más, distintos y cortos', (_, t) => {
  expect(Object.keys(t.avisos).sort()).toEqual([...MENSAJES].sort())
  type Texto = { titulo: string; texto: string }
  for (const [mensaje, lista] of Object.entries(t.avisos)) {
    const textos = (lista as (Texto | ((dias: number, tiempo: string) => Texto))[]).map((m) => (typeof m === 'function' ? m(3, '40 min') : m))
    expect(textos.length, mensaje).toBeGreaterThanOrEqual(3)
    expect(new Set(textos.map((m) => m.titulo)).size, mensaje).toBe(textos.length)
    expect(new Set(textos.map((m) => m.texto)).size, mensaje).toBe(textos.length)
    // Lo que cabe sin cortarse en una notificación plegada.
    for (const { titulo, texto } of textos) {
      expect(titulo.length, titulo).toBeLessThanOrEqual(40)
      expect(texto.length, texto).toBeLessThanOrEqual(90)
    }
  }
})

const NATIVOS = import.meta.glob<string>('../../android/app/src/main/res/values*/widget_textos.xml', { query: '?raw', import: 'default', eager: true })
test('los widgets de Android tienen los mismos textos en los cuatro idiomas', () => {
  const lee = (xml: string) => {
    const doc = new DOMParser().parseFromString(xml, 'text/xml')
    return new Map([...doc.querySelectorAll('string, string-array, plurals')]
      .filter((n) => n.getAttribute('translatable') !== 'false')
      .map((n) => [n.getAttribute('name')!, n]))
  }
  const porCarpeta = Object.entries(NATIVOS).map(([ruta, xml]) => [ruta.match(/values[^/]*/)![0], lee(xml)] as const)
  const [, referencia] = porCarpeta.find(([c]) => c === 'values')!
  expect(porCarpeta.length).toBeGreaterThanOrEqual(4)
  const claves = [...referencia.keys()].filter((c) => c.startsWith('widget_')).sort()
  expect(claves.length).toBeGreaterThan(5)
  const datos = (n: Element) => [...new Set(n.textContent!.match(/%(\d\$)?[ds]/g))].sort()
  for (const [carpeta, textos] of porCarpeta) {
    expect([...textos.keys()].filter((c) => c.startsWith('widget_')).sort(), carpeta).toEqual(claves)
    for (const c of claves) {
      expect(textos.get(c)!.textContent!.trim(), `${carpeta}/${c}`).not.toBe('')
      expect(datos(textos.get(c)!), `${carpeta}/${c}`).toEqual(datos(referencia.get(c)!))
    }
  }
})
