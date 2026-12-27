/** Lee canciones en ChordPro, con los acordes sobre la letra o copiadas de Ultimate Guitar, y las vuelve a escribir. */
import { BPM_MAX, BPM_MIN } from '../datos/compases'
import { leerTono, mover, moverTono, nombreTono, partir, tonoDe, type Partes, type Tono } from './acordeTexto'

/** Un trozo de letra y lo que lleva encima: un acorde o una anotación como «x2». */
export interface Trozo { acorde: string; letra: string }
export type Linea =
  | { tipo: 'letra'; trozos: Trozo[] }
  /** `clase` es la de ChordPro: verse, chorus, bridge… Sin `texto`, la interfaz pone el nombre. */
  | { tipo: 'seccion'; clase: string; texto: string }
  | { tipo: 'comentario'; texto: string }
  | { tipo: 'tablatura'; texto: string }
  | { tipo: 'vacia' }
export interface Cancion {
  titulo: string
  artista: string
  /** Como venía escrito; vacío si no lo decía. */
  tono: string
  cejilla: number
  /** 0 si no lo dice. */
  bpm: number
  /** «3/4», o vacío si no lo dice. */
  compas: string
  /** D abajo, U arriba, x apagado, - silencio. Los espacios separan los grupos. */
  rasgueo: string
  lineas: Linea[]
}

export const CEJILLA_MAX = 11
export const RASGUEO_MAX = 32
const LARGA = /[^\n]{600}/g

/* ---------- Columnas: un carácter japonés ocupa dos ---------- */

const ANCHOS = '\\u1100-\\u115f\\u2e80-\\ua4cf\\uac00-\\ud7a3\\uf900-\\ufaff\\ufe30-\\ufe6f\\uff00-\\uff60\\uffe0-\\uffe6'
const ANCHO = new RegExp(`[${ANCHOS}]`)
const columnas = (texto: string) => [...texto].reduce((n, c) => n + (ANCHO.test(c) ? 2 : 1), 0)
function indiceDe(texto: string, columna: number) {
  let i = 0
  for (const c of texto) {
    if (columna <= 0) break
    columna -= ANCHO.test(c) ? 2 : 1
    i += c.length
  }
  return i
}
const sinTabuladores = (texto: string) => {
  let salida = ''
  for (const c of texto) salida += c === '\t' ? ' '.repeat(8 - (columnas(salida) % 8)) : c
  return salida
}

/* ---------- Reconocer cada línea ---------- */

/** «(G)», «G*» o «LAm» se leen como «G» y «Am». */
const leerFicha = (texto: string) => partir(texto) ?? partir(texto.replace(/^\(|[*,]+$|\)$/g, ''))
const limpiar = (texto: string) => {
  const p = leerFicha(texto)
  return p ? p.notas[0] + p.sufijo + (p.notas[1] ? `/${p.notas[1]}` : '') : texto
}
const ADORNO = /^(?:[|:/%.\-–—]+|\(?(?:x\d+|\d+x)\)?|n\.?c\.?)$/i

/** Los acordes de una línea que no tiene nada más; null si tiene letra. */
function soloAcordes(linea: string) {
  const acordes = (linea.match(/\S+/g) ?? []).filter((f) => !ADORNO.test(f)).map(leerFicha)
  return acordes.length && acordes.every((a) => a !== null) ? acordes : null
}
const distintos = (acordes: Partes[]) => new Set(acordes.map((a) => a.notas[0] + a.sufijo)).size
/** «Si» y «La La La» también son notas: solo cuentan si la canción está escrita en solfeo. */
function esDeAcordes(linea: string, enSolfeo: boolean) {
  const acordes = soloAcordes(linea)
  if (!acordes?.some((a) => a.enSolfeo)) return acordes !== null
  return enSolfeo && (acordes.length === 1 || distintos(acordes) > 1)
}
const pareceSolfeo = (linea: string) => {
  const acordes = soloAcordes(linea)
  return acordes !== null && acordes.some((a) => a.enSolfeo) && distintos(acordes) > 1
}

const esTablatura = (linea: string) => linea.includes('--') && /^[a-g]?[#b]?[-|:\dhpbrstx/\\~()^*.=\s]*$/i.test(linea.trim())
const DIRECTIVA = /^\s*\{\s*([\w-]+)\s*:?\s*(.*?)\s*\}\s*$/
/** Una sección al empezar la línea. Con asterisco es una anotación. */
const ENTRE_CORCHETES = /^\s*\[([^[\]*][^[\]]*)\]\s*(.*)$/
const CON_CORCHETES = /\[[^[\]]+\]/
/** «Coro», «Verse 2:» o cualquier palabra seguida de dos puntos y nada más. */
const CABECERA = /^\s*(?:((?:pre-?\s?)?(?:intro|verse|chorus|bridge|outro|interlude|verso|estrofa|coro|estribillo|puente|refr[aã]o|ponte)(?:\s*\d+)?)\s*:?|([\p{L}-]+(?:\s\d+)?)\s*:)\s*$/iu
const claseDe = (texto: string) =>
  /pre/i.test(texto) ? 'part'
  : /chorus|coro|estribillo|refr|サビ/i.test(texto) ? 'chorus'
  : /verse|verso|estrofa/i.test(texto) ? 'verse'
  : /bridge|puente|ponte/i.test(texto) ? 'bridge' : 'part'

const CORTAS: Record<string, string> = {
  t: 'title', st: 'subtitle', c: 'comment', ci: 'comment', cb: 'comment', comment_italic: 'comment', comment_box: 'comment', highlight: 'comment',
  soc: 'start_of_chorus', eoc: 'end_of_chorus', sov: 'start_of_verse', eov: 'end_of_verse', sob: 'start_of_bridge', eob: 'end_of_bridge',
  bpm: 'tempo', strumming: 'strum',
  sot: 'start_of_tab', eot: 'end_of_tab', sog: 'start_of_grid', eog: 'end_of_grid',
}
/** Se copian tal cual, sin buscar acordes. */
const CRUDAS = /^(?:tab|grid|abc|ly|svg|textblock)$/

const DATOS: Record<string, string> = {
  title: 'title', song: 'title', titulo: 'title', cancion: 'title', artist: 'artist', artista: 'artist', band: 'artist',
  key: 'key', tono: 'key', tom: 'key', tonalidad: 'key', capo: 'capo', cejilla: 'capo', cejuela: 'capo',
  tempo: 'tempo', bpm: 'tempo', time: 'time', 'time signature': 'time', compas: 'time', compasso: 'time',
  strum: 'strum', strumming: 'strum', 'strumming pattern': 'strum', rhythm: 'strum', rasgueo: 'strum', ritmo: 'strum', batida: 'strum',
}
const sinAcentos = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
const leerCejilla = (valor: string) => {
  const n = Number(/\d+/.exec(valor)?.[0] ?? 0)
  return n <= CEJILLA_MAX ? n : 0
}

/** «120», «120 bpm» o «♩ = 120». Cero si no es un tempo que el metrónomo pueda dar. */
function leerTempo(valor: string) {
  const n = Math.round(Number(/=\s*(\d+(?:\.\d+)?)/.exec(valor)?.[1] ?? /\d+(?:\.\d+)?/.exec(valor)?.[0] ?? 0))
  return n >= BPM_MIN && n <= BPM_MAX ? n : 0
}
const leerCompas = (valor: string) => /^\s*(\d{1,2}\s*\/\s*\d{1,2})\s*$/.exec(valor)?.[1].replace(/\s/g, '') ?? ''
/** Vacío si no es un patrón. */
function leerRasgueo(valor: string) {
  const patron = valor.replace(/↓/g, 'D').replace(/↑/g, 'U').toUpperCase().replace(/X/g, 'x').replace(/\s+/g, ' ').trim()
  return patron.length <= RASGUEO_MAX && /^[DUx -]*[DU][DUx -]*$/.test(patron) ? patron : ''
}
/** «D DU UDU» en un comentario. Sin una U podrían ser acordes. */
const pareceRasgueo = (texto: string) => /^[DUxX↓↑\s-]*[U↑][DUxX↓↑\s-]*$/.test(texto) && (texto.match(/[DUxX↓↑]/g) ?? []).length > 2

/** Une una línea de acordes con la letra de debajo, por columnas. */
function unir(acordes: string, letra: string): Trozo[] {
  const puestos = [...acordes.matchAll(/\S+/g)].map((m) => ({ acorde: limpiar(m[0]), desde: indiceDe(letra, columnas(acordes.slice(0, m.index))) }))
  const antes = letra.slice(0, puestos[0].desde)
  const trozos = puestos.map(({ acorde, desde }, i) => ({ acorde, letra: letra.slice(desde, puestos[i + 1]?.desde) }))
  return antes.trim() ? [{ acorde: '', letra: antes }, ...trozos] : trozos
}

function deCorchetes(linea: string): Trozo[] {
  const partes = linea.split(/\[([^[\]]*)\]/)
  const trozos: Trozo[] = partes[0] ? [{ acorde: '', letra: partes[0] }] : []
  for (let i = 1; i < partes.length; i += 2) {
    const acorde = limpiar(partes[i].trim().replace(/^\*/, ''))
    if (acorde || partes[i + 1]) trozos.push({ acorde, letra: partes[i + 1] })
  }
  return trozos
}

export function leerCancion(texto: string): Cancion {
  const cancion: Cancion = { titulo: '', artista: '', tono: '', cejilla: 0, bpm: 0, compas: '', rasgueo: '', lineas: [] }
  // Ultimate Guitar marca con [ch] y [tab] los acordes y los bloques al copiar. Una línea desmesurada se corta, para no tardar en leerla.
  const lineas = texto.replace(/\r\n?/g, '\n').replace(/\[\/?(?:ch|tab)\]/gi, '').replace(LARGA, '$&\n').split('\n').map((l) => sinTabuladores(l).trimEnd())
  const conDirectivas = lineas.some((l) => DIRECTIVA.test(l))
  const enSolfeo = lineas.some(pareceSolfeo)
  const poner = (l: Linea) => void cancion.lineas.push(l)
  let cruda = false
  let subtitulo = ''
  /** Devuelve si se entendió. */
  const anotar = (dato: string, valor: string) => {
    if (dato === 'title') cancion.titulo ||= valor
    else if (dato === 'artist') cancion.artista ||= valor
    else if (dato === 'key' && leerTono(valor)) cancion.tono = limpiar(valor.trim())
    else if (dato === 'capo') cancion.cejilla = leerCejilla(valor)
    else if (/^(?:time|tempo|strum)$/.test(dato) && leerCompas(valor)) cancion.compas ||= leerCompas(valor) // en portugués, «Tempo: 4/4»
    else if (dato === 'tempo' && leerTempo(valor)) cancion.bpm ||= leerTempo(valor)
    else if (dato === 'strum' && leerRasgueo(valor)) cancion.rasgueo ||= leerRasgueo(valor)
    else return false
    return true
  }

  for (let i = 0; i < lineas.length; i++) {
    const linea = lineas[i]
    const directiva = DIRECTIVA.exec(linea)
    if (directiva) {
      let [, nombre, valor] = directiva
      nombre = nombre.toLowerCase()
      nombre = CORTAS[nombre] ?? nombre
      if (nombre === 'meta') [, nombre, valor] = /^(\S+)\s*(.*)$/.exec(valor) ?? ['', '', '']
      const bloque = /^(start|end)_of_([a-z_]+)/.exec(nombre)
      if (bloque?.[1] === 'end') {
        cruda = false
        if (!CRUDAS.test(bloque[2])) poner({ tipo: 'vacia' })
      } else if (bloque) {
        const etiqueta = /^label\s*=\s*"(.*)"$/.exec(valor)?.[1] ?? valor
        cruda = CRUDAS.test(bloque[2])
        if (!cruda || etiqueta) poner({ tipo: 'seccion', clase: cruda ? 'part' : bloque[2], texto: etiqueta })
      } else if (nombre === 'chorus') poner({ tipo: 'seccion', clase: 'chorus', texto: valor })
      else if (!cancion.rasgueo && (nombre === 'strum' || (nombre === 'comment' && pareceRasgueo(valor))) && anotar('strum', valor)) continue
      else if (nombre === 'comment' || nombre === 'strum') valor && poner({ tipo: 'comentario', texto: valor })
      else if (nombre === 'subtitle') subtitulo ||= valor
      else anotar(nombre, valor)
      continue
    }
    if (cruda) {
      poner({ tipo: 'tablatura', texto: linea })
      continue
    }
    if (conDirectivas && /^\s*#/.test(linea)) continue
    if (!linea.trim()) {
      poner({ tipo: 'vacia' })
      continue
    }

    const seccion = ENTRE_CORCHETES.exec(linea)
    if (seccion && !leerFicha(seccion[1].trim())) {
      poner({ tipo: 'seccion', clase: claseDe(seccion[1]), texto: seccion[1].trim() })
      if (!seccion[2]) continue
      lineas[i--] = seccion[2] // «[Intro] G D»: lo que sigue se lee como otra línea
      continue
    }
    if (CON_CORCHETES.test(linea)) {
      poner({ tipo: 'letra', trozos: deCorchetes(linea) })
      continue
    }
    if (esTablatura(linea)) {
      poner({ tipo: 'tablatura', texto: linea })
      continue
    }
    if (esDeAcordes(linea, enSolfeo)) {
      const debajo = lineas[i + 1] ?? ''
      if (esTablatura(debajo)) poner({ tipo: 'tablatura', texto: linea })
      else {
        const esLetra = debajo.trim() && !CON_CORCHETES.test(debajo) && !DIRECTIVA.test(debajo) && !CABECERA.test(debajo) && !esDeAcordes(debajo, enSolfeo)
        poner({ tipo: 'letra', trozos: unir(linea, esLetra ? debajo : '') })
        if (esLetra) i++
      }
      continue
    }
    const cabecera = CABECERA.exec(linea)
    if (cabecera) {
      const nombre = cabecera[1] ?? cabecera[2]
      poner({ tipo: 'seccion', clase: claseDe(nombre), texto: nombre })
      continue
    }

    // Antes de la música suelen venir los datos: «Key: Am», «Capo 2» o «Canción Chords by Grupo».
    if (!cancion.lineas.some((l) => l.tipo === 'letra' || l.tipo === 'seccion')) {
      const [, clave, valor] = /^\s*([\p{L} ]{2,20}?)\s*:\s*(\S.*)$/u.exec(linea) ?? []
      const dato = clave && DATOS[sinAcentos(clave)]
      const suelta = /^\s*(?:capo|cejilla|cejuela)\D{0,16}(\d+)/i.exec(linea)
      const autor = /^(.+?)\s+(?:(?:guitar|ukulele|bass)\s+)?(?:chords|tabs?|acordes|cifra)\s+(?:by|de|por)\s+(.+)$/i.exec(linea.trim())
      if (dato ? anotar(dato, valor) : suelta && anotar('capo', suelta[1])) continue
      if (/^\s*(?:tempo\s+)?\d{2,3}\s*bpm\s*$/i.test(linea) && anotar('tempo', linea)) continue
      if (autor) {
        cancion.titulo ||= autor[1]
        cancion.artista ||= autor[2].trim()
        continue
      }
      if (clave) {
        poner({ tipo: 'comentario', texto: linea.trim() })
        continue
      }
    }
    poner({ tipo: 'letra', trozos: [{ acorde: '', letra: linea }] })
  }

  cancion.artista ||= subtitulo
  cancion.lineas = cancion.lineas.filter((l, i, todas) => l.tipo !== 'vacia' || (i > 0 && todas[i - 1].tipo !== 'vacia'))
  while (cancion.lineas.at(-1)?.tipo === 'vacia') cancion.lineas.pop()
  return cancion
}

/* ---------- Acordes y tono ---------- */

/** Todos, con sus repeticiones. */
export const todosLosAcordes = ({ lineas }: Cancion) =>
  lineas.flatMap((l) => (l.tipo === 'letra' ? l.trozos.map((t) => t.acorde).filter((a) => partir(a)) : []))
/** Los distintos, en el orden en que aparecen. */
export const acordesDe = (c: Cancion) => [...new Set(todosLosAcordes(c))]

export interface Parte {
  /** Vacía si los acordes no están en ninguna sección. */
  clase: string
  texto: string
  acordes: string[]
}
/** «C G Am F C G Am F» es dos veces lo mismo. */
function vuelta(acordes: string[]) {
  for (let n = 1; n <= acordes.length / 2; n++) if (acordes.every((a, i) => a === acordes[i % n])) return acordes.slice(0, n)
  return acordes
}
/** La progresión de cada sección, sin repetir las que se tocan igual. */
export function partesDe({ lineas }: Cancion): Parte[] {
  const partes: Parte[] = [{ clase: '', texto: '', acordes: [] }]
  for (const l of lineas) {
    if (l.tipo === 'seccion') partes.push({ clase: l.clase, texto: l.texto, acordes: [] })
    else if (l.tipo === 'letra') partes.at(-1)!.acordes.push(...l.trozos.map((t) => t.acorde).filter((a) => partir(a)))
  }
  const vistas = new Set<string>()
  return partes.flatMap((p) => {
    const acordes = vuelta(p.acordes)
    const clave = `${p.clase === 'part' ? p.texto.toLowerCase() : p.clase}|${acordes.join(' ')}`
    if (!acordes.length || vistas.has(clave)) return []
    vistas.add(clave)
    return { ...p, acordes }
  })
}

/** Tono de los acordes escritos: el que se toca, sin contar la cejilla. */
export function tonoEscrito(c: Cancion): Tono | null {
  const deducido = tonoDe(todosLosAcordes(c))
  const dicho = leerTono(c.tono)
  if (!dicho || !c.cejilla || !deducido) return dicho ?? deducido
  // Con cejilla, unos escriben el tono de los acordes y otros el que suena.
  const encaja = (t: Tono) => t.raiz === deducido.raiz && t.menor === deducido.menor
  const bajado = moverTono(dicho, -c.cejilla)
  return !encaja(dicho) && encaja(bajado) ? bajado : dicho
}
/** Tono en el que suena, con la cejilla puesta. */
export const tonoReal = (c: Cancion) => {
  const escrito = tonoEscrito(c)
  return escrito && moverTono(escrito, c.cejilla)
}

/** Mueve los acordes y el tono. La tablatura no se puede mover y se queda igual. */
export function transportarCancion(c: Cancion, semitonos: number): Cancion {
  const escrito = tonoEscrito(c)
  if (!escrito || semitonos % 12 === 0) return c
  const destino = moverTono(escrito, semitonos)
  return {
    ...c,
    tono: nombreTono(destino),
    lineas: c.lineas.map((l) => (l.tipo === 'letra' ? { ...l, trozos: l.trozos.map((t) => ({ ...t, acorde: mover(t.acorde, semitonos, destino) })) } : l)),
  }
}

/* ---------- Escribir ---------- */

export function aChordPro({ titulo, artista, tono, cejilla, bpm, compas, rasgueo, lineas }: Cancion) {
  const salida = [
    titulo && `{title: ${titulo}}`, artista && `{artist: ${artista}}`, tono && `{key: ${tono}}`, cejilla && `{capo: ${cejilla}}`,
    bpm && `{tempo: ${bpm}}`, compas && `{time: ${compas}}`, rasgueo && `{strum: ${rasgueo}}`,
  ].filter(Boolean)
  if (salida.length) salida.push('')
  let abierta = ''
  const cerrar = () => {
    if (!abierta) return
    const vacia = salida.at(-1) === ''
    if (vacia) salida.pop()
    salida.push(`{end_of_${abierta}}`, '')
    abierta = ''
  }
  lineas.forEach((l, i) => {
    if (l.tipo === 'seccion') {
      cerrar()
      salida.push(`{start_of_${l.clase}${l.texto && `: ${l.texto}`}}`)
      abierta = l.clase
    } else if (l.tipo === 'tablatura') {
      if (lineas[i - 1]?.tipo !== 'tablatura') salida.push('{start_of_tab}')
      salida.push(l.texto)
      if (lineas[i + 1]?.tipo !== 'tablatura') salida.push('{end_of_tab}')
    } else if (l.tipo === 'comentario') salida.push(`{comment: ${l.texto}}`)
    else if (l.tipo === 'vacia') salida.push('')
    else salida.push(l.trozos.map(({ acorde, letra }) => (acorde && `[${partir(acorde) ? '' : '*'}${acorde}]`) + letra).join(''))
  })
  cerrar()
  return `${salida.join('\n').trimEnd()}\n`
}

/** Texto normal, con los acordes encima de la letra. */
export function aTexto({ titulo, artista, tono, cejilla, bpm, compas, rasgueo, lineas }: Cancion) {
  const salida = [
    titulo && `Title: ${titulo}`, artista && `Artist: ${artista}`, tono && `Key: ${tono}`, cejilla && `Capo: ${cejilla}`,
    bpm && `Tempo: ${bpm} BPM`, compas && `Time: ${compas}`, rasgueo && `Strumming: ${rasgueo}`,
  ].filter(Boolean)
  if (salida.length) salida.push('')
  for (const l of lineas) {
    if (l.tipo === 'vacia') salida.push('')
    else if (l.tipo === 'seccion') salida.push(`[${l.texto || l.clase}]`)
    else if (l.tipo === 'comentario' || l.tipo === 'tablatura') salida.push(l.texto)
    else {
      let arriba = ''
      let abajo = ''
      l.trozos.forEach(({ acorde, letra }, i) => {
        arriba += ' '.repeat(columnas(abajo) - columnas(arriba)) + acorde
        abajo += letra
        const falta = columnas(arriba) + 1 - columnas(abajo)
        if (acorde && falta > 0 && l.trozos[i + 1]) abajo += ' '.repeat(falta)
      })
      if (arriba.trim()) salida.push(arriba.trimEnd())
      if (abajo.trim()) salida.push(abajo.trimEnd())
    }
  }
  return `${salida.join('\n').trimEnd()}\n`
}

/* ---------- Mostrar ---------- */

const PIEZAS = new RegExp(`[${ANCHOS}]|[^\\s${ANCHOS}]*\\s+|[^\\s${ANCHOS}]+`, 'g')

/** `resto` es la letra que queda hasta el siguiente acorde, en columnas: un acorde ancho puede pasar por encima. */
export type Pieza = Trozo & { resto: number }
/** Agrupa los trozos por palabras, para que la línea solo se parta donde toca. Un acorde ancho no se separa de la letra que tapa. */
export function palabras(trozos: Trozo[]): Pieza[][] {
  const grupos: Pieza[][] = [[]]
  for (const { acorde, letra } of trozos) {
    let resto = columnas(letra)
    let tapa = acorde ? acorde.length + 2 : 0
    for (const [i, pieza] of (letra.match(PIEZAS) ?? ['']).entries()) {
      const ancho = columnas(pieza)
      resto -= ancho
      tapa -= ancho
      grupos.at(-1)!.push({ acorde: i ? '' : acorde, letra: pieza, resto })
      if (!pieza || ((/\s$/.test(pieza) || ANCHO.test(pieza)) && (tapa <= 0 || !resto))) grupos.push([])
    }
  }
  return grupos.filter((g) => g.length)
}
