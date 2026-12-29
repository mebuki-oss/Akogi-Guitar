import { expect, test } from 'vitest'
import { IDS, planificar, siguientePlantilla, type AjustesPlan, type Mensaje, type Programado, type Vistas } from './planAvisos'
import { claveFecha, sumarDias, type Intento, type Sesion } from './practiceStore'

const AJUSTES: AjustesPlan = {
  recordatorio: true, modoRecordatorio: 'fija', horaRecordatorio: '19:00', diasRecordatorio: [1, 2, 3, 4, 5, 6, 7],
  avisoRacha: true, horaRacha: '21:00', avisoVuelta: true, avisoResumen: false,
}
const PLANTILLAS: Record<Mensaje, number> = { recordatorio: 7, racha: 4, vuelta: 4, pausa: 3, resumen: 3 }
/** Martes 10 de marzo de 2026. */
const HOY = '2026-03-10'
const a = (fecha: string, hora = '12:00') => new Date(`${fecha}T${hora}:00`).getTime()

const sesion = (fecha: string, hora = '18:00', minutos = 20, extra: Partial<Sesion> = {}): Sesion =>
  ({ id: `${fecha} ${hora}`, fecha, momento: a(fecha, hora), categoria: 'Acordes', minutos, nota: '', origen: 'manual', ...extra })
const intento = (fecha: string, nota: Intento['nota'] = 'bien'): Intento => ({ momento: a(fecha, '10:00'), par: 'C-G', bpm: 60, nota })

interface Caso { ajustes?: Partial<AjustesPlan>; hora?: string; hoy?: string; sesiones?: Sesion[]; intentos?: Intento[]; vistas?: Vistas }
const plan = ({ ajustes, hora = '09:00', hoy = HOY, sesiones = [], intentos = [], vistas = {} }: Caso = {}) =>
  planificar({ ahora: a(hoy, hora), ajustes: { ...AJUSTES, ...ajustes }, sesiones, intentos, vistas, plantillas: PLANTILLAS })

const decir = ({ at }: Programado) => {
  const d = new Date(at)
  return `${claveFecha(d)} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}
const de = (tipo: Programado['tipo'], lista: Programado[]) => lista.filter((p) => p.tipo === tipo).map(decir)
const ids = (lista: Programado[]) => lista.map((p) => p.id).sort()

/* ---------- Identificadores ---------- */

test('los identificadores son fijos, distintos y caben en un entero de 32 bits con signo', () => {
  expect(IDS).toEqual([1001, 1002, 1003, 1004, 1005, 1006, 1007, 2001, 3001, 3003, 3007, 4001])
  expect(new Set(IDS).size).toBe(IDS.length)
  for (const id of IDS) expect(id | 0).toBe(id)
  const lista = plan({ ajustes: { avisoResumen: true }, sesiones: [sesion('2026-03-09')] })
  expect(ids(lista)).toEqual(IDS)
})

test('el mismo día y los mismos datos dan siempre el mismo plan', () => {
  const caso = { sesiones: [sesion('2026-03-09')], ajustes: { avisoResumen: true } }
  expect(plan(caso)).toEqual(plan(caso))
})

/* ---------- Recordatorio ---------- */

test('a hora fija, un recordatorio al día durante siete días', () => {
  const lista = plan({ ajustes: { avisoRacha: false, avisoVuelta: false } })
  expect(lista.map((p) => p.id)).toEqual([1001, 1002, 1003, 1004, 1005, 1006, 1007])
  expect(lista.map(decir)).toEqual(Array.from({ length: 7 }, (_, n) => `${sumarDias(HOY, n)} 19:00`))
})

test('solo suena los días elegidos', () => {
  expect(de('recordatorio', plan({ ajustes: { diasRecordatorio: [3, 5] } }))).toEqual(['2026-03-10 19:00', '2026-03-12 19:00'])
})

test('la hora fija la elige el usuario, aunque sea de noche', () => {
  expect(de('recordatorio', plan({ ajustes: { horaRecordatorio: '23:30' } }))[0]).toBe('2026-03-10 23:30')
  expect(de('recordatorio', plan({ ajustes: { horaRecordatorio: '06:15' }, hora: '05:00' }))[0]).toBe('2026-03-10 06:15')
})

test('una hora que ya pasó hoy no se programa ni se corre a más tarde: Android la haría sonar al instante', () => {
  const lista = plan({ hora: '21:05', sesiones: [sesion('2026-03-09')] })
  expect(lista.map(decir).filter((d) => d.startsWith(HOY))).toEqual([])
  for (const { at } of lista) expect(at).toBeGreaterThan(a(HOY, '21:05'))
})

/* ---------- Hora inteligente ---------- */

const inteligente = (caso: Caso) =>
  de('recordatorio', plan({ ...caso, ajustes: { avisoRacha: false, avisoVuelta: false, modoRecordatorio: 'inteligente', ...caso.ajustes } }))

test('inteligente: 23 horas y media después de la primera práctica del día anterior', () => {
  const sesiones = [sesion('2026-03-09', '20:40'), sesion('2026-03-09', '17:10'), sesion('2026-03-08', '11:00')]
  expect(inteligente({ sesiones })[0]).toBe('2026-03-10 16:40')
})

test('inteligente: cuenta desde que empezó el uso automático, no desde su última anotación', () => {
  const auto = sesion('2026-03-09', '21:00', 40, { origen: 'auto', inicio: a('2026-03-09', '15:00') })
  expect(inteligente({ sesiones: [auto] })[0]).toBe('2026-03-10 14:30')
})

test('inteligente: quien toca de noche lo recibe antes de las 22:00, y quien madruga no antes de las 8:00', () => {
  for (const [toca, suena] of [['23:00', '21:45'], ['22:20', '21:45'], ['22:15', '21:45'], ['21:30', '21:00'], ['08:10', '08:00'], ['06:30', '08:00'], ['00:10', '08:00'], ['08:45', '08:15']])
    expect(inteligente({ sesiones: [sesion('2026-03-09', toca)], hora: '00:30' })[0], `si toca a las ${toca}`).toBe(`2026-03-10 ${suena}`)
})

test('inteligente: a cualquier hora que se practique, nunca suena entre las 22:00 y las 8:00', () => {
  for (let minuto = 0; minuto < 1440; minuto += 7) {
    const toca = `${String(Math.floor(minuto / 60)).padStart(2, '0')}:${String(minuto % 60).padStart(2, '0')}`
    const horas = inteligente({ sesiones: [sesion('2026-03-09', toca)], hora: '00:00' })
    expect(horas).toHaveLength(7)
    for (const h of horas) expect(h.slice(11) >= '08:00' && h.slice(11) < '22:00', `${toca} → ${h}`).toBe(true)
  }
})

test('inteligente: los días siguientes repiten la hora de la última vez que se practicó', () => {
  const horas = inteligente({ sesiones: [sesion('2026-03-06', '18:00'), sesion('2026-03-05', '10:00')] })
  expect(horas).toEqual(Array.from({ length: 7 }, (_, n) => `${sumarDias(HOY, n)} 17:30`))
})

test('inteligente: tras practicar hoy, el de mañana sale de la práctica de hoy', () => {
  expect(inteligente({ hora: '13:00', sesiones: [sesion('2026-03-09', '20:00'), sesion(HOY, '12:00')] })[0]).toBe('2026-03-11 11:30')
})

test('inteligente: sin ninguna práctica usa la hora fija, y si es de noche la acerca al día', () => {
  expect(inteligente({})[0]).toBe('2026-03-10 19:00')
  expect(inteligente({ ajustes: { horaRecordatorio: '23:30' } })[0]).toBe('2026-03-10 21:45')
})

test('inteligente: abrir el afinador medio minuto no cuenta como la primera práctica', () => {
  expect(inteligente({ sesiones: [sesion('2026-03-09', '10:00', 0.5), sesion('2026-03-08', '18:00')] })[0]).toBe('2026-03-10 17:30')
})

/* ---------- Racha ---------- */

test('sin practicar hoy, la racha se avisa esta noche, y desde el primer día', () => {
  expect(de('racha', plan({ sesiones: [sesion('2026-03-09')] }))).toEqual(['2026-03-10 21:00'])
  expect(de('racha', plan({ sesiones: [sesion('2026-03-07'), sesion('2026-03-08'), sesion('2026-03-09')] }))).toEqual(['2026-03-10 21:00'])
})

test('sin racha no hay aviso de racha', () => {
  expect(de('racha', plan())).toEqual([])
  expect(de('racha', plan({ sesiones: [sesion('2026-03-08')] }))).toEqual([]) // ayer se perdió
})

test('ya practicado, la racha se avisa mañana por si no se abre Akogi, también el primer día', () => {
  expect(de('racha', plan({ hora: '13:00', sesiones: [sesion('2026-03-09'), sesion(HOY, '12:00')] }))).toEqual(['2026-03-11 21:00'])
  expect(de('racha', plan({ hora: '13:00', sesiones: [sesion(HOY, '12:00')] }))).toEqual(['2026-03-11 21:00'])
})

test('si lo de hoy no suma a la racha, mañana no hay racha que salvar', () => {
  expect(de('racha', plan({ hora: '11:00', sesiones: [sesion('2026-03-09')], intentos: [intento(HOY)] }))).toEqual([])
})

test('apagado, no hay aviso de racha ni hoy ni mañana', () => {
  expect(de('racha', plan({ ajustes: { avisoRacha: false }, sesiones: [sesion('2026-03-09')] }))).toEqual([])
  expect(de('racha', plan({ ajustes: { avisoRacha: false }, hora: '13:00', sesiones: [sesion(HOY, '12:00')] }))).toEqual([])
})

/* ---------- Vuelta y pausa ---------- */

test('sin practicar hoy, la vuelta sale a 1, 3 y 7 días, y el último es la pausa', () => {
  const vuelta = plan().filter((p) => p.tipo === 'vuelta')
  expect(vuelta.map((p) => [p.id, decir(p).slice(0, 10), p.mensaje])).toEqual([
    [3001, '2026-03-11', 'vuelta'], [3003, '2026-03-13', 'vuelta'], [3007, '2026-03-17', 'pausa'],
  ])
})

test('ya practicado, la vuelta se cuenta desde mañana, que es el primer día que puede faltar', () => {
  const vuelta = plan({ hora: '13:00', sesiones: [sesion(HOY, '12:00')] }).filter((p) => p.tipo === 'vuelta')
  expect(vuelta.map((p) => [p.id, decir(p).slice(0, 10), p.mensaje])).toEqual([
    [3001, '2026-03-12', 'vuelta'], [3003, '2026-03-14', 'vuelta'], [3007, '2026-03-18', 'pausa'],
  ])
})

test('después de la pausa no queda nada programado, con cualquier hora y cualquier ajuste', () => {
  for (const modoRecordatorio of ['fija', 'inteligente'] as const)
    for (const horaRecordatorio of ['00:05', '08:00', '12:00', '19:00', '23:55'])
      for (const hoy of ['2026-03-08', '2026-03-09', HOY, '2026-12-28'])
        for (const [ultima, dias] of [[-1, 7], [0, 8]]) {
          const lista = plan({ hoy, hora: '00:01', ajustes: { modoRecordatorio, horaRecordatorio, avisoResumen: true }, sesiones: [sesion(sumarDias(hoy, ultima), '00:00')] })
          const pausa = lista.find((p) => p.id === 3007)!
          expect(decir(pausa).slice(0, 10)).toBe(sumarDias(hoy, dias))
          expect(Math.max(...lista.map((p) => p.at))).toBe(pausa.at)
        }
})

test('el mensaje de vuelta no coincide a la misma hora que el recordatorio', () => {
  expect(de('vuelta', plan())[0]).toBe('2026-03-11 12:00')
  expect(de('vuelta', plan({ ajustes: { horaRecordatorio: '12:30' } }))[0]).toBe('2026-03-11 17:00')
})

/* ---------- Silencio al practicar ---------- */

test('cualquier práctica de hoy calla lo que queda de hoy y deja lo de los días siguientes', () => {
  const ayer = sesion('2026-03-09')
  const formas: Record<string, Caso> = {
    sesión: { sesiones: [ayer, sesion(HOY, '10:00', 1)] },
    tarea: { sesiones: [ayer, sesion(HOY, '10:00', 5, { origen: 'rutina', tareaId: 'cambios' })] },
    automática: { sesiones: [ayer, sesion(HOY, '10:00', 3, { origen: 'auto' })] },
    entrenador: { sesiones: [ayer], intentos: [intento(HOY)] },
  }
  for (const [forma, caso] of Object.entries(formas)) {
    const lista = plan({ ...caso, hora: '11:00' })
    expect(lista.map(decir).filter((d) => d.startsWith(HOY)), forma).toEqual([])
    expect(ids(lista).filter((id) => id !== 2001), forma).toEqual([1002, 1003, 1004, 1005, 1006, 1007, 3001, 3003, 3007])
  }
})

test('no callan nada medio minuto de uso, un ejercicio de ayer ni quitar un cambio del entrenador', () => {
  const sesiones = [sesion('2026-03-09')]
  const todos = ids(plan({ sesiones }))
  expect(todos).toContain(1001)
  expect(ids(plan({ sesiones: [...sesiones, sesion(HOY, '08:00', 0.5)] }))).toEqual(todos)
  expect(ids(plan({ sesiones, intentos: [intento('2026-03-09')] }))).toEqual(todos)
  expect(ids(plan({ sesiones, intentos: [intento(HOY, 'fuera')] }))).toEqual(todos)
})

/* ---------- Resumen semanal ---------- */

test('el resumen sale el domingo a las 18:00, solo si se practicó esa semana', () => {
  const resumen = (sesiones: Sesion[], hoy = HOY) => de('resumen', plan({ hoy, sesiones, ajustes: { avisoResumen: true } }))
  expect(resumen([sesion('2026-03-09')])).toEqual(['2026-03-15 18:00'])
  expect(resumen([sesion('2026-03-08')])).toEqual([]) // el 8 fue domingo: semana anterior
  expect(resumen([])).toEqual([])
  expect(resumen([sesion('2026-03-14')], '2026-03-15')).toEqual(['2026-03-15 18:00'])
  expect(de('resumen', plan({ sesiones: [sesion('2026-03-09')] }))).toEqual([]) // apagado
})

/* ---------- Silencio nocturno y separación ---------- */

const separadas = (lista: Programado[]) => {
  const horas = lista.map((p) => p.at).sort((x, y) => x - y)
  return horas.every((h, n) => !n || h - horas[n - 1] >= 10 * 60_000)
}

test('a cualquier hora elegida, quedan 10 minutos entre avisos y de noche solo suena el recordatorio', () => {
  for (let minuto = 0; minuto < 1440; minuto += 5) {
    const horaRecordatorio = `${String(Math.floor(minuto / 60)).padStart(2, '0')}:${String(minuto % 60).padStart(2, '0')}`
    for (const [horaRacha, ultima] of ['17:00', '18:00', '21:00', '21:45'].flatMap((h) => [[h, '2026-03-14'], [h, '2026-03-15']])) {
      const lista = plan({ hoy: '2026-03-15', hora: '00:00', ajustes: { horaRecordatorio, horaRacha, avisoResumen: true }, sesiones: [sesion(ultima, '00:00')] })
      const caso = `recordatorio ${horaRecordatorio}, racha ${horaRacha}, última práctica ${ultima}: ${lista.map(decir)}`
      expect(separadas(lista), caso).toBe(true)
      expect(ids(lista).filter((id) => id > 1007), caso).toEqual([2001, 3001, 3003, 3007, 4001])
      for (const p of lista.filter((p) => p.tipo !== 'recordatorio'))
        expect(decir(p).slice(11) >= '08:00' && decir(p).slice(11) < '22:00', caso).toBe(true)
    }
  }
})

test('si coinciden, se mueve la racha y no el recordatorio que eligió el usuario', () => {
  const lista = plan({ ajustes: { horaRecordatorio: '21:00' }, sesiones: [sesion('2026-03-09')] })
  expect(de('recordatorio', lista)[0]).toBe('2026-03-10 21:00')
  expect(de('racha', lista)).toEqual(['2026-03-10 21:10'])
})

/* ---------- Rotación de mensajes ---------- */

const plantillas = (mensaje: Mensaje, lista: Programado[]) => lista.filter((p) => p.mensaje === mensaje).map((p) => p.plantilla)

test('siete días seguidos traen siete recordatorios distintos', () => {
  expect(new Set(plantillas('recordatorio', plan())).size).toBe(7)
})

test('lo visto hace poco espera a que salga todo lo demás', () => {
  const vistas = { recordatorio: ['recordatorio-0', 'recordatorio-1', 'recordatorio-2'] }
  const [primero, ...resto] = plantillas('recordatorio', plan({ vistas }))
  expect(primero).toBe('recordatorio-3')
  expect(resto).toEqual(['recordatorio-4', 'recordatorio-5', 'recordatorio-6', 'recordatorio-0', 'recordatorio-1', 'recordatorio-2'])
})

test('el último mensaje nunca se repite a continuación, con cualquier historial', () => {
  const lista = ['a', 'b', 'c']
  let vistas: string[] = []
  const salidas: string[] = []
  for (let n = 0; n < 30; n++) {
    const elegida = siguientePlantilla(lista, vistas)
    expect(elegida).not.toBe(vistas.at(-1))
    vistas = [...vistas.filter((v) => v !== elegida), elegida]
    salidas.push(elegida)
  }
  for (let n = 0; n + 3 <= salidas.length; n++) expect(new Set(salidas.slice(n, n + 3)).size).toBe(3)
})

test('un historial con mensajes que ya no existen no estorba', () => {
  expect(siguientePlantilla(['a', 'b'], ['x', 'a', 'y'])).toBe('b')
  expect(siguientePlantilla(['a', 'b'], ['x', 'b', 'a'])).toBe('b')
})

/* ---------- Calendario ---------- */

test('funciona en Nochevieja y al final de febrero', () => {
  expect(de('recordatorio', plan({ hoy: '2026-12-31', ajustes: { avisoVuelta: false } })).slice(0, 2)).toEqual(['2026-12-31 19:00', '2027-01-01 19:00'])
  expect(de('recordatorio', plan({ hoy: '2028-02-28' })).slice(0, 3)).toEqual(['2028-02-28 19:00', '2028-02-29 19:00', '2028-03-01 19:00'])
})
