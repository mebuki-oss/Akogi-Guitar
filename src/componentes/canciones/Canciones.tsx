import { AnimatePresence } from 'motion/react'
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { useAcordes } from '../../hooks/useAcordes'
import { useAvance } from '../../hooks/useAvance'
import { useRegistroAutomatico } from '../../hooks/useRegistroAutomatico'
import { useTranslation } from '../../i18n'
import { nombreTono } from '../../lib/acordeTexto'
import { partesDe, todosLosAcordes } from '../../lib/cancion'
import { ajustarCancion, montar, useCanciones, type Guardada } from '../../lib/cancionero'
import { retenerPantalla } from '../../lib/pantalla'
import { PantallaCompleta } from '../PantallaCompleta'
import { TITULO } from '../practica/estilos'
import { Hoja } from '../practica/Hoja'
import { Oferta } from '../pro/Oferta'
import { Acordes } from './Acordes'
import { Cejilla } from './Cejilla'
import { Controles } from './Controles'
import { Editor } from './Editor'
import { Letra } from './Letra'
import { Lista } from './Lista'
import { Opciones } from './Opciones'
import { Partes } from './Partes'
import { PracticaParte } from './PracticaParte'
import { Rasgueo } from './Rasgueo'
import { Ritmo } from './Ritmo'

/** Píxeles por segundo de cada punto de velocidad. */
const PASO = 2

/** Una canción lista para tocar. */
function Cancion({ guardada, seguida, alVolver, alEditar, alPracticar }: { guardada: Guardada; seguida: boolean; alVolver: () => void; alEditar: () => void; alPracticar: (parte: number) => void }) {
  const { t } = useTranslation()
  const nombre = useAcordes()
  const { id, titulo, artista, velocidad } = guardada
  const dialogo = useRef<HTMLDialogElement>(null)
  const [hoja, setHoja] = useState<'opciones' | 'cejilla' | 'ritmo' | null>(null)
  const { cancion, cejilla, tono, acordes, suenan, bpm, compas, pulsos } = useMemo(() => montar(guardada), [guardada])
  const partes = useMemo(() => partesDe(cancion), [cancion])

  const letra = useRef<HTMLDivElement>(null)
  const cambios = useMemo(() => todosLosAcordes(cancion).length, [cancion])
  const alRitmo = guardada.alRitmo && cambios > 0
  // Al ritmo, la letra sube en lo que dura cada acorde lo que ocupa cada acorde, de media.
  const medir = useCallback(
    () => (alRitmo ? letra.current!.offsetHeight / cambios / ((pulsos * 60) / bpm) : velocidad * PASO),
    [alRitmo, cambios, pulsos, bpm, velocidad],
  )
  const [avanzando, setAvanzando] = useAvance(dialogo, medir)
  const [sonando, setSonando] = useState(false)
  useEffect(retenerPantalla, [])
  useRegistroAutomatico('Canción', avanzando || sonando, true)
  const cerrar = () => setHoja(null)

  return (
    <PantallaCompleta
      dialogo={dialogo}
      cierra={!seguida}
      seguida={seguida}
      alVolver={alVolver}
      titulo={(
        <>
          <span className="block truncate font-partitura text-xl leading-tight">{titulo}</span>
          {artista && <span className="block truncate text-sm font-normal text-polvo">{artista}</span>}
        </>
      )}
      acciones={(
        <>
          {tono && (
            <p className="shrink-0 px-2 text-right leading-tight">
              <span className="block text-xs text-polvo">{t.canciones.tono}</span>
              <span className="font-partitura text-xl font-bold text-laton">{nombre(nombreTono(tono))}</span>
            </p>
          )}
          <button type="button" aria-label={t.canciones.opciones} aria-haspopup="dialog" onClick={() => setHoja('opciones')} className="-mr-3 flex size-12 shrink-0 items-center justify-center rounded-full text-polvo transition-colors hover:bg-felpa hover:text-hueso">
            <svg viewBox="0 0 20 20" className="size-5" fill="currentColor" aria-hidden="true"><circle cx={10} cy={4} r={1.700} /><circle cx={10} cy={10} r={1.700} /><circle cx={10} cy={16} r={1.700} /></svg>
          </button>
        </>
      )}
      pie={(
        <Controles
          guardada={guardada}
          tono={tono}
          cejilla={cejilla}
          bpm={bpm}
          compas={compas}
          alRitmo={alRitmo}
          avanzando={avanzando}
          alAvanzar={setAvanzando}
          alSonar={setSonando}
          alCejilla={() => setHoja('cejilla')}
          alAbrirRitmo={() => setHoja('ritmo')}
        />
      )}
    >
      <div className="entrar" style={{ '--desde': '16px' } as CSSProperties}>
        {acordes.length > 0 && <Acordes acordes={acordes} />}
        {partes.length > 0 && <Partes partes={partes} alPracticar={alPracticar} />}
        {cancion.rasgueo.trim() && (
          <div className="mb-5 flex items-center gap-4">
            <span className="text-sm text-polvo">{t.canciones.rasgueo}</span>
            <Rasgueo patron={cancion.rasgueo} />
          </div>
        )}
        <div ref={letra}><Letra lineas={cancion.lineas} /></div>
      </div>
      <Hoja titulo={t.canciones.opciones} abierta={hoja === 'opciones'} alCerrar={cerrar}>
        <Opciones guardada={guardada} alEditar={alEditar} alBorrar={alVolver} />
      </Hoja>
      <Hoja titulo={t.canciones.cejilla} abierta={hoja === 'cejilla'} alCerrar={cerrar}>
        {tono && <Cejilla tono={tono} suenan={suenan} valor={cejilla} alCambiar={(n) => { ajustarCancion(id, { cejilla: n }); cerrar() }} />}
      </Hoja>
      <Hoja titulo={t.canciones.ritmo} abierta={hoja === 'ritmo'} alCerrar={cerrar}>
        <Ritmo guardada={guardada} bpm={bpm} compas={compas} rasgueo={cancion.rasgueo} conAcordes={cambios > 0} />
      </Hoja>
    </PantallaCompleta>
  )
}

type Paso = { vista: 'lista'; primera?: boolean } | { vista: 'cancion'; id: string } | { vista: 'parte'; id: string; parte: number } | { vista: 'editor'; id?: string }
const PRIMERA: Paso = { vista: 'lista', primera: true }
const LISTA: Paso = { vista: 'lista' }

/** `inicio` es donde se abre. Si no es la lista, es que está en la pestaña de detrás: volver a ella es cerrar. */
export function PantallaCanciones({ inicio = PRIMERA, alCerrar }: { inicio?: Paso; alCerrar: () => void }) {
  const { t } = useTranslation()
  const lista = useCanciones()
  const [paso, setPaso] = useState(inicio)
  const [bloqueo, setBloqueo] = useState(false)
  const dialogo = useRef<HTMLDialogElement>(null)
  const frenar = useRef<(() => void) | null>(null)
  const guardada = 'id' in paso ? lista.find((c) => c.id === paso.id) : undefined
  const abrir = (id: string) => setPaso({ vista: 'cancion', id })
  const aLaLista = () => (inicio === PRIMERA ? setPaso(LISTA) : alCerrar())

  if (paso.vista === 'cancion' && guardada)
    return <Cancion key={guardada.id} guardada={guardada} seguida={paso !== inicio} alVolver={aLaLista} alEditar={() => setPaso({ vista: 'editor', id: guardada.id })} alPracticar={(parte) => setPaso({ vista: 'parte', id: guardada.id, parte })} />
  if (paso.vista === 'parte' && guardada) return <PracticaParte guardada={guardada} parte={paso.parte} alVolver={() => abrir(guardada.id)} />

  if (inicio !== PRIMERA && paso.vista !== 'editor') return null // se acaba de borrar

  const editando = paso.vista === 'editor'
  const salir = () => (guardada ? abrir(guardada.id) : aLaLista())
  const atras = () => (!editando ? alCerrar() : frenar.current ? frenar.current() : salir())
  return (
    <PantallaCompleta key={paso.vista} dialogo={dialogo} cierra={!editando} seguida={paso !== inicio} alVolver={atras} titulo={!editando ? t.canciones.titulo : guardada ? t.canciones.editar : t.canciones.nueva}>
      <div className="entrar flex grow flex-col" style={{ '--desde': `${editando ? 16 : -16}px` } as CSSProperties}>
        {editando
          ? <Editor guardada={guardada} frenar={frenar} alGuardar={abrir} alSalir={salir} />
          : <Lista alAbrir={abrir} alEscribir={() => setPaso({ vista: 'editor' })} alBloqueo={() => setBloqueo(true)} />}
      </div>
      <AnimatePresence>{bloqueo && <Oferta alCerrar={() => setBloqueo(false)} />}</AnimatePresence>
    </PantallaCompleta>
  )
}

/** La pestaña de Akogi PRO: la lista. Una canción y el editor ocupan toda la pantalla. */
export function VistaCanciones({ alPro }: { alPro: () => void }) {
  const { t } = useTranslation()
  const [abierto, setAbierto] = useState<{ paso: Paso; vez: number } | null>(null)
  const abrir = (paso: Paso) => setAbierto({ paso, vez: Date.now() })
  return (
    <div className="mx-auto flex w-full max-w-[480px] flex-col gap-4 pb-6 apaisado:max-w-[860px] apaisado:gap-2 apaisado:pt-2 apaisado:pb-3">
      <h2 className={TITULO}>{t.canciones.titulo}</h2>
      <Lista alAbrir={(id) => abrir({ vista: 'cancion', id })} alEscribir={() => abrir({ vista: 'editor' })} alBloqueo={alPro} />
      <AnimatePresence>{abierto && <PantallaCanciones key={abierto.vez} inicio={abierto.paso} alCerrar={() => setAbierto(null)} />}</AnimatePresence>
    </div>
  )
}
