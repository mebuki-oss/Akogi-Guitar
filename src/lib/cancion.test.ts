import { describe, expect, test } from 'vitest'
import { aChordPro, acordesDe, aTexto, leerCancion, palabras, partesDe, tonoReal, transportarCancion, type Linea } from './cancion'

const letra = (...trozos: [string, string][]): Linea => ({ tipo: 'letra', trozos: trozos.map(([acorde, letra]) => ({ acorde, letra })) })

const CHORDPRO = `{title: Canción de prueba}
{artist: Nadie}
{key: G}
{capo: 2}
# esto es una nota del autor

{start_of_verse: Estrofa 1}
[G]Hola que [D/F#]tal, [Em7]vengo a can[C]tar
Una línea sin acordes
{end_of_verse}

{soc}
[C]Coro [*fuerte][G]aquí
{eoc}
{comment: Repetir dos veces}
{sot}
e|--0--3--|
B|--1-----|
{eot}`

const ULTIMATE = `Cancion Chords by Banda Inventada
Tuning: E A D G B E
Key: Am
Capo: 3rd fret

[Intro]
[ch]Am[/ch]  [ch]F[/ch]  x2

[Verse 1]
[tab][ch]Am[/ch]          [ch]F[/ch]
Primera línea de letra[/tab]
[tab]      [ch]C[/ch]       [ch]G/B[/ch]
Y otra que sigue[/tab]

[Solo]
     Am        F
e|--5--8--5--|--------|
B|-----------|--6--5-|

[Chorus]
F
La la la
`

describe('ChordPro', () => {
  const c = leerCancion(CHORDPRO)
  test('lee los datos', () => expect(c).toMatchObject({ titulo: 'Canción de prueba', artista: 'Nadie', tono: 'G', cejilla: 2 }))
  test('lee letra, secciones, comentarios y tablatura', () => {
    expect(c.lineas).toEqual([
      { tipo: 'seccion', clase: 'verse', texto: 'Estrofa 1' },
      letra(['G', 'Hola que '], ['D/F#', 'tal, '], ['Em7', 'vengo a can'], ['C', 'tar']),
      letra(['', 'Una línea sin acordes']),
      { tipo: 'vacia' },
      { tipo: 'seccion', clase: 'chorus', texto: '' },
      letra(['C', 'Coro '], ['fuerte', ''], ['G', 'aquí']),
      { tipo: 'vacia' },
      { tipo: 'comentario', texto: 'Repetir dos veces' },
      { tipo: 'tablatura', texto: 'e|--0--3--|' },
      { tipo: 'tablatura', texto: 'B|--1-----|' },
    ])
  })
  test('los acordes salen una vez y en orden; las anotaciones no cuentan', () => expect(acordesDe(c)).toEqual(['G', 'D/F#', 'Em7', 'C']))
  test('entiende las formas cortas, {meta} y las etiquetas con label', () => {
    expect(leerCancion('{t:Uno}\n{st:Dos}\n{meta: key D}\n{start_of_bridge label="Puente"}\n[D]a')).toMatchObject({
      titulo: 'Uno', artista: 'Dos', tono: 'D', lineas: [{ clase: 'bridge', texto: 'Puente' }, { tipo: 'letra' }],
    })
  })
})

describe('Ultimate Guitar', () => {
  const c = leerCancion(ULTIMATE)
  test('lee los datos de la cabecera', () => expect(c).toMatchObject({ titulo: 'Cancion', artista: 'Banda Inventada', tono: 'Am', cejilla: 3 }))
  test('ni las secciones ni la tablatura son acordes', () => {
    expect(acordesDe(c)).toEqual(['Am', 'F', 'C', 'G/B'])
    expect(c.lineas.filter((l) => l.tipo === 'seccion').map((l) => [l.clase, l.texto])).toEqual([
      ['part', 'Intro'], ['verse', 'Verse 1'], ['part', 'Solo'], ['chorus', 'Chorus'],
    ])
    expect(c.lineas.filter((l) => l.tipo === 'tablatura')).toHaveLength(3) // los acordes de encima siguen alineados con ella
  })
  test('coloca cada acorde sobre su sílaba', () => {
    expect(c.lineas).toContainEqual(letra(['Am', 'Primera líne'], ['F', 'a de letra']))
    expect(c.lineas).toContainEqual(letra(['', 'Y otra'], ['C', ' que sig'], ['G/B', 'ue']))
    expect(c.lineas).toContainEqual(letra(['F', 'La la la']))
  })
})

describe('acordes sobre la letra', () => {
  test('sin cabecera, con saltos de Windows, tabuladores y secciones con dos puntos', () => {
    expect(leerCancion('Estribillo:\r\nC\tG\r\nUno dos y tres\r\n\r\n\r\nAm').lineas).toEqual([
      { tipo: 'seccion', clase: 'chorus', texto: 'Estribillo' },
      letra(['C', 'Uno dos '], ['G', 'y tres']),
      { tipo: 'vacia' },
      letra(['Am', '']),
    ])
  })
  test('lee el solfeo y lo pasa a cifrado', () => {
    const c = leerCancion('LAm      SOL\nHola a todos\nDO\nla la la')
    expect(c.lineas).toEqual([letra(['Am', 'Hola a to'], ['G', 'dos']), letra(['C', 'la la la'])])
  })
  test.each(['La la la', 'La La La', 'Si', 'Sol', 'Do', 'Mi amor'])('«%s» es letra, no acordes', (texto) => {
    expect(acordesDe(leerCancion(`C G\n${texto}\n${texto}`))).toEqual(['C', 'G'])
  })
  test('en una letra en japonés cada carácter ocupa dos columnas', () => {
    expect(leerCancion('C     G\nさくらさくら').lineas).toEqual([letra(['C', 'さくら'], ['G', 'さくら'])])
  })
  test.each([['Capo 2', 2], ['Capo: 4th fret', 4], ['Cejilla: 5', 5], ['Capo: no capo', 0], ['Capo: 30', 0]])('%s', (linea, cejilla) => {
    const c = leerCancion(`${linea}\n\nC\nHola`)
    expect(c.cejilla).toBe(cejilla)
    expect(c.lineas).toHaveLength(1)
  })
})

test.each(['', '\n\n', '{', '[', '[]', '{}', '[G', 'G]', '{title}', '[*]', '\u3000', '{sot}'])('un texto raro no rompe nada: %j', (texto) => {
  const c = leerCancion(texto)
  expect(() => [aChordPro(c), aTexto(c), acordesDe(c), tonoReal(c)]).not.toThrow()
})

describe('tono y transporte', () => {
  test('sube los acordes y el tono, y deja la tablatura y las anotaciones', () => {
    const c = transportarCancion(leerCancion(CHORDPRO), 1)
    expect(c.tono).toBe('Ab')
    expect(acordesDe(c)).toEqual(['Ab', 'Eb/G', 'Fm7', 'Db'])
    expect(c.lineas).toContainEqual({ tipo: 'tablatura', texto: 'e|--0--3--|' })
  })
  test('doce semitonos no cambian nada', () => {
    const c = leerCancion(ULTIMATE)
    expect(transportarCancion(c, 12)).toEqual(c)
  })
  test('con cejilla, el tono real suena más arriba', () => {
    expect(tonoReal(leerCancion('{key: G}\n{capo: 2}\n[G]a [C]b [D]c'))).toEqual({ raiz: 9, menor: false })
    expect(tonoReal(leerCancion('Key: A\nCapo: 2\nG  C  D  G'))).toEqual({ raiz: 9, menor: false }) // ya venía escrito como suena
    expect(tonoReal(leerCancion('G  C  D  G'))).toEqual({ raiz: 7, menor: false })
    expect(tonoReal(leerCancion('Solo letra'))).toBeNull()
  })
})

describe('exportar', () => {
  test.each([['ChordPro', CHORDPRO], ['Ultimate Guitar', ULTIMATE], ['barras', '| G  D | Em  C |  x2\n(G)  C*\nHola a todos']])('%s vuelve igual desde .cho', (_, texto) => {
    const c = leerCancion(texto)
    expect(leerCancion(aChordPro(c))).toEqual(c)
  })
  test('el .txt lleva los acordes encima y se puede volver a leer', () => {
    const c = leerCancion('{title: Uno}\n{artist: Dos}\n{key: C}\n{capo: 1}\n{soc: Coro}\n[C]Hola a [G]todos\n[Am][F]\n[Cmaj7]Y [Dm7]o')
    expect(aTexto(c)).toBe('Title: Uno\nArtist: Dos\nKey: C\nCapo: 1\n\n[Coro]\nC      G\nHola a todos\nAm F\nCmaj7 Dm7\nY     o\n')
    expect(leerCancion(aTexto(c))).toMatchObject({ titulo: 'Uno', artista: 'Dos', tono: 'C', cejilla: 1 })
    expect(acordesDe(leerCancion(aTexto(c)))).toEqual(acordesDe(c))
  })
  test('en japonés los acordes quedan sobre su carácter', () => {
    const c = leerCancion('[C]さくら[G]さくら')
    expect(leerCancion(aTexto(c)).lineas).toEqual(c.lineas)
  })
})

test('las palabras no se parten aunque lleven un acorde dentro, y entre caracteres japoneses sí', () => {
  const partir = (texto: string) => palabras((leerCancion(texto).lineas[0] as Extract<Linea, { tipo: 'letra' }>).trozos).map((p) => p.map((t) => `${t.acorde}|${t.letra}`))
  expect(partir('[G]Hola can[C]tar [D]')).toEqual([['G|Hola '], ['|can', 'C|tar '], ['D|']])
  expect(partir('[G]さくら')).toEqual([['G|さ', '|く'], ['|ら']])
  expect(partir('[Fmaj7]a la vida va')).toEqual([['Fmaj7|a ', '|la ', '|vida '], ['|va']]) // el acorde no se queda solo al final de la línea
})

describe('ritmo', () => {
  const ritmo = (texto: string) => {
    const { bpm, compas, rasgueo } = leerCancion(texto)
    return [bpm, compas, rasgueo]
  }
  test('lee el tempo, el compás y el rasgueo de ChordPro', () => {
    expect(ritmo('{tempo: 120}\n{time: 3/4}\n{strum: D DU UDU}\n[C]a')).toEqual([120, '3/4', 'D DU UDU'])
    expect(ritmo('{bpm: 92.6}\n{meta: time 6/8}\n{comment: ↓ ↓↑ x-}\n[C]a')).toEqual([93, '6/8', 'D DU x-'])
  })
  test('los lee de un texto pegado', () => {
    expect(ritmo('BPM: 120\nTime signature: 2/4\nStrumming pattern: d du xdu\n\n[Verse]\nC G')).toEqual([120, '2/4', 'D DU xDU'])
    expect(ritmo('Tempo: 88 bpm\nCompás: 3/4\nRasgueo: D-DU\n\nC G')).toEqual([88, '3/4', 'D-DU'])
    expect(ritmo('Tempo: 4/4\n104 BPM\n\nC G')).toEqual([104, '4/4', ''])
  })
  test('lo que no se entiende no se inventa: queda a la vista o sin poner', () => {
    expect(ritmo('{tempo: Allegro}\n{time: libre}\n[C]a')).toEqual([0, '', ''])
    expect(ritmo('{tempo: 900}\n[C]a')).toEqual([0, '', ''])
    expect(leerCancion('Ritmo: Balada\n\nC G').lineas[0]).toEqual({ tipo: 'comentario', texto: 'Ritmo: Balada' })
  })
  test('un comentario normal, unos acordes o un segundo patrón siguen siendo comentarios', () => {
    const c = leerCancion('{c: D D G D}\n{c: Suave}\n{c: D DU UDU}\n[C]a\n{c: DU DU}\n{strum: DDD}')
    expect(c.rasgueo).toBe('D DU UDU')
    expect(c.lineas.flatMap((l) => (l.tipo === 'comentario' ? l.texto : []))).toEqual(['D D G D', 'Suave', 'DU DU', 'DDD'])
  })
  test('al exportar y volver a leer no se pierde nada, en los dos formatos', () => {
    const c = leerCancion('{title: T}\n{artist: A}\n{key: G}\n{capo: 2}\n{tempo: 76}\n{time: 12/8}\n{strum: D DU x-U}\n[G]Hola [D]a')
    expect(aChordPro(c)).toBe('{title: T}\n{artist: A}\n{key: G}\n{capo: 2}\n{tempo: 76}\n{time: 12/8}\n{strum: D DU x-U}\n\n[G]Hola [D]a\n')
    const datos = { titulo: 'T', artista: 'A', tono: 'G', cejilla: 2, bpm: 76, compas: '12/8', rasgueo: 'D DU x-U' }
    expect(leerCancion(aChordPro(c))).toMatchObject(datos)
    expect(leerCancion(aTexto(c))).toMatchObject(datos)
  })
})

describe('partes', () => {
  const partes = (texto: string) => partesDe(leerCancion(texto)).map((p) => `${p.texto || p.clase}: ${p.acordes.join(' ')}`)
  test('da la progresión de cada sección una sola vez', () => {
    expect(partes('[Intro]\nC G x2\n\n[Verse 1]\nC G Am F\nuno\nC G Am F\ndos\n\n[Chorus]\nF G\n\n[Verse 2]\nC G Am F\ntres\n\n[Chorus]\nF G\n\n[Outro]\nC G')).toEqual([
      'Intro: C G', 'Verse 1: C G Am F', 'Chorus: F G', 'Outro: C G',
    ])
  })
  test('una estrofa distinta se queda, y una sección sin acordes no aparece', () => {
    expect(partes('{sov}\n[C]a [G]b\n{eov}\n{sov}\n[Am]a [G]b\n{eov}\n{chorus}\n{soc}\nsin acordes\n{eoc}')).toEqual(['verse: C G', 'verse: Am G'])
  })
  test('una canción sin secciones es una sola parte', () => {
    expect(partesDe(leerCancion('C G Am\nHola'))).toEqual([{ clase: '', texto: '', acordes: ['C', 'G', 'Am'] }])
    expect(partesDe(leerCancion('solo letra'))).toEqual([])
  })
})
