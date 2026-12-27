import { afterEach, beforeEach, expect, test, vi } from 'vitest'

/** Vuelve a leer lo guardado, como al abrir la aplicación. */
async function abrir(comprado = false) {
  vi.resetModules()
  if (comprado) localStorage.setItem('seis-cuerdas:compra', 'si')
  return { ...(await import('./cancionero')), ...(await import('./respaldo')) }
}
const nueva = (n: number) => ({ titulo: `Canción ${n}`, artista: '', texto: `[C]Hola ${n}` })
const archivo = (contenido: BlobPart, nombre: string) => new File([contenido], nombre)

beforeEach(() => localStorage.clear())
afterEach(() => void vi.restoreAllMocks())

test('gratis caben tres; con la compra, todas', async () => {
  const app = await abrir()
  expect(app.anadirCanciones([1, 2, 3, 4, 5].map(nueva))).toHaveLength(3)
  expect(app.anadirCanciones([nueva(6)])).toHaveLength(0)
  expect(app.canciones()).toHaveLength(3)

  const completa = await abrir(true)
  expect(completa.anadirCanciones([4, 5, 6].map(nueva))).toHaveLength(3)
  expect(completa.canciones()).toHaveLength(6)
})

test('tras un reembolso se conservan todas y se pueden editar, pero no añadir', async () => {
  const completa = await abrir(true)
  const [primera] = completa.anadirCanciones([1, 2, 3, 4, 5].map(nueva))
  localStorage.removeItem('seis-cuerdas:compra')
  const app = await abrir()
  expect(app.canciones()).toHaveLength(5)
  app.ajustarCancion(primera.id, { transporte: 2 })
  expect(app.canciones().find((c) => c.id === primera.id)).toMatchObject({ transporte: 2 })
  expect(app.anadirCanciones([nueva(6)])).toHaveLength(0)
  app.borrarCancion(primera.id)
  expect(app.canciones()).toHaveLength(4)
})

test('siguen ahí al volver a abrir, y lo que no es una canción se descarta', async () => {
  ;(await abrir()).anadirCanciones([nueva(1)])
  const guardado = JSON.parse(localStorage.getItem('seis-cuerdas:canciones')!)
  localStorage.setItem('seis-cuerdas:canciones', JSON.stringify([...guardado, null, 7, { id: 'x' }, { ...guardado[0], id: 'y', transporte: 'z', velocidad: 999 }]))
  const lista = (await abrir()).canciones()
  expect(lista.map((c) => [c.titulo, c.transporte])).toEqual([['Canción 1', 0], ['Canción 1', 0]])
  expect(lista[1].velocidad).toBeLessThanOrEqual(20)
})

test('sin espacio avisa con un error y deja lo que había', async () => {
  const app = await abrir()
  app.anadirCanciones([nueva(1)])
  vi.stubGlobal('localStorage', { setItem() { throw new Error('lleno') } })
  expect(() => app.anadirCanciones([nueva(2)])).toThrow()
  const [{ id }] = app.canciones()
  expect(() => app.cambiarCancion(id, nueva(3))).toThrow()
  expect(app.canciones()).toMatchObject([{ titulo: 'Canción 1' }])
  app.ajustarCancion(id, { transporte: 3 }) // se puede seguir tocando
  expect(app.canciones()).toMatchObject([{ titulo: 'Canción 1', transporte: 3 }])
})

test('importa varios archivos a la vez y cuenta los que no caben y los que no se leen', async () => {
  const app = await abrir()
  app.anadirCanciones([nueva(1), nueva(2)])
  const r = await app.importarArchivos([
    archivo('{title: Del archivo}\n{artist: Alguien}\n[C]Hola', 'a.cho'),
    archivo('C\nHola', 'Los Tales - Otra_cosa.txt'),
    archivo(new Uint8Array([0x89, 0x50, 0, 0, 1]), 'foto.png'),
    archivo('', 'vacio.txt'),
  ])
  expect(r).toMatchObject({ sinHueco: 1, ilegibles: 2 })
  expect(r.anadidas).toMatchObject([{ titulo: 'Del archivo', artista: 'Alguien' }])
})

test('el nombre del archivo da el título si no lo trae dentro', async () => {
  const app = await abrir()
  const { anadidas } = await app.importarArchivos([archivo('C\nHola', 'Los Tales - Otra_cosa.txt'), archivo('C\nHola', 'suelta.chordpro')])
  expect(anadidas).toMatchObject([{ titulo: 'Otra cosa', artista: 'Los Tales' }, { titulo: 'suelta', artista: '' }])
})

test('lee acentos en UTF-8 y en los archivos antiguos', async () => {
  const app = await abrir()
  const { anadidas } = await app.importarArchivos([
    archivo('\ufeff{title: Corazón}\r\n[C]Año', 'a.cho'),
    archivo(new Uint8Array([...'{title: Coraz\xf3n}\n[C]A\xf1o'].map((c) => c.charCodeAt(0))), 'b.cho'),
  ])
  expect(anadidas.map((c) => c.titulo)).toEqual(['Corazón', 'Corazón'])
  expect(anadidas[1].texto).toContain('Año')
})

test('un archivo con varias canciones se separa', async () => {
  const app = await abrir()
  const { anadidas } = await app.importarArchivos([archivo('{title: Una}\n[C]a\n{new_song}\n{title: Dos}\n[G]b\n{ns}\n', 'libro.cho')])
  expect(anadidas.map((c) => c.titulo)).toEqual(['Una', 'Dos'])
})

test('exporta lo que se ve: con el transporte y la cejilla puestos', async () => {
  const app = await abrir()
  const [c] = app.anadirCanciones([{ titulo: 'Una/dos', artista: 'Alguien', texto: '{key: G}\n[G]Hola [D]a todos' }])
  app.ajustarCancion(c.id, { transporte: 1, cejilla: 1 })
  const crear = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:akogi')
  const pulsar = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) { nombres.push(this.download) })
  const nombres: string[] = []
  const guardada = app.canciones()[0]
  await app.exportarCancion(guardada, 'cho')
  await app.exportarCancion(guardada, 'txt')
  expect(pulsar).toHaveBeenCalledTimes(2)
  expect(nombres).toEqual(['Alguien - Una dos.cho', 'Alguien - Una dos.txt'])
  const textos = await Promise.all(crear.mock.calls.map(([b]) => (b as Blob).text()))
  expect(textos[0]).toBe('{title: Una/dos}\n{artist: Alguien}\n{key: G}\n{capo: 1}\n\n[G]Hola [D]a todos\n')
  expect(textos[1]).toContain('G    D\nHola a todos')
})

test('lo que se toca y lo que suena, con transporte y cejilla', async () => {
  const { montar } = await abrir()
  const base = { id: 'a', momento: 0, titulo: 'T', artista: '', velocidad: 6, bpm: null, compas: null, rasgueo: null, duracion: 1, alRitmo: false, texto: 'Key: G\nCapo: 2\nG  C  D  G' }
  expect(montar({ ...base, transporte: 0, cejilla: null })).toMatchObject({ cejilla: 2, tono: { raiz: 9 }, acordes: ['G', 'C', 'D'] })
  expect(montar({ ...base, transporte: 0, cejilla: 0 })).toMatchObject({ cejilla: 0, tono: { raiz: 9 }, acordes: ['A', 'D', 'E'] })
  expect(montar({ ...base, transporte: -2, cejilla: 0 })).toMatchObject({ cejilla: 0, tono: { raiz: 7 }, acordes: ['G', 'C', 'D'] })
})

test('el respaldo lleva las canciones, y uno antiguo sin ellas no borra las que hay', async () => {
  const app = await abrir()
  app.anadirCanciones([nueva(1), nueva(2)])
  const crear = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:akogi')
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  await app.exportarRespaldo()
  const copia = new File([crear.mock.calls[0][0] as Blob], 'akogi.json')

  localStorage.clear()
  const otro = await abrir()
  otro.restaurarRespaldo(await otro.leerRespaldo(copia))
  expect(otro.canciones().map((c) => c.titulo)).toEqual(['Canción 1', 'Canción 2'])

  otro.restaurarRespaldo({ practica: { rutina: [], sesiones: [] } })
  expect(otro.canciones()).toHaveLength(2)
})

test('el ritmo sale de la canción hasta que se cambia, y se exporta', async () => {
  const app = await abrir()
  const [c] = app.anadirCanciones([{ titulo: 'T', artista: '', texto: '{tempo: 80}\n{time: 3/4}\n{strum: D DU}\n[G]Hola' }])
  const ahora = () => app.montar(app.canciones()[0])
  expect(ahora()).toMatchObject({ bpm: 80, compas: { nombre: '3/4' }, pulsos: 3, cancion: { rasgueo: 'D DU' } })
  app.ajustarCancion(c.id, { duracion: 0.5 })
  expect(ahora().pulsos).toBe(3) // tres pulsos no tienen mitad
  app.ajustarCancion(c.id, { bpm: 100, compas: '4/4', rasgueo: '' })
  expect(ahora()).toMatchObject({ bpm: 100, compas: { nombre: '4/4' }, pulsos: 2 })
  const crear = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:akogi')
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  await app.exportarCancion(app.canciones()[0], 'cho')
  expect(await (crear.mock.calls[0][0] as Blob).text()).toBe('{title: T}\n{tempo: 100}\n{time: 4/4}\n\n[G]Hola\n')
})

test('sin tempo el metrónomo tiene uno, pero no se exporta; y las canciones de antes siguen valiendo', async () => {
  localStorage.setItem('seis-cuerdas:canciones', JSON.stringify([
    { id: 'a', titulo: 'T', texto: '[G]Hola', transporte: 2, velocidad: 9 },
    { id: 'b', titulo: 'U', texto: '[G]Hola', bpm: 9999, compas: '9/7', rasgueo: '<b>', duracion: 7, alRitmo: 'si' },
  ]))
  const app = await abrir()
  const [a, b] = app.canciones()
  expect(a).toMatchObject({ transporte: 2, velocidad: 9, bpm: null, compas: null, rasgueo: null, duracion: 1, alRitmo: false })
  expect(b).toMatchObject({ bpm: 240, compas: null, rasgueo: null, duracion: 1, alRitmo: false })
  expect(app.montar(a)).toMatchObject({ bpm: 96, compas: { nombre: '4/4' }, cancion: { bpm: 0 } })
})
