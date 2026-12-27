import { AnimatePresence } from 'motion/react'
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { useAcordes } from '../../hooks/useAcordes'
import { useAvance } from '../../hooks/useAvance'
import { useRegistroAutomatico } from '../../hooks/useRegistroAutomatico'
import { useTranslation } from '../../i18n'
import { nombreTono } from '../../lib/acordeTexto'
import { ajustarCancion, montar, useCanciones, type Guardada } from '../../lib/cancionero'
import { retenerPantalla } from '../../lib/pantalla'
import { Completo } from '../entrenador/Completo'
import { Flecha } from '../entrenador/piezas'
import { PantallaCompleta } from '../PantallaCompleta'
import { Hoja } from '../practica/Hoja'
import { Acordes } from './Acordes'
import { Cejilla } from './Cejilla'
import { Controles } from './Controles'
import { Editor } from './Editor'
import { Letra } from './Letra'
import { Lista } from './Lista'
import { Opciones } from './Opciones'

/** Una canción lista para tocar. */
function Cancion({ guardada, alVolver, alEditar }: { guardada: Guardada; alVolver: () => void; alEditar: () => void }) {
  const { t } = useTranslation()
  const nombre = useAcordes()
  const { id, titulo, artista, texto, transporte, cejilla: elegida, velocidad } = guardada
  const dialogo = useRef<HTMLDialogElement>(null)
  const [hoja, setHoja] = useState<'opciones' | 'cejilla' | null>(null)
  const [avanzando, setAvanzando] = useAvance(dialogo, velocidad)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const { cancion, cejilla, tono, acordes, suenan } = useMemo(() => montar(guardada), [titulo, artista, texto, transporte, elegida])
  useEffect(retenerPantalla, [])
  useRegistroAutomatico('Canción', avanzando, true)
  const cerrar = () => setHoja(null)

  return (
    <PantallaCompleta
      dialogo={dialogo}
      cierra={false}
      seguida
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
      pie={<Controles guardada={guardada} tono={tono} cejilla={cejilla} avanzando={avanzando} alAvanzar={setAvanzando} alCejilla={() => setHoja('cejilla')} />}
    >
      <div className="entrar" style={{ '--desde': '16px' } as CSSProperties}>
        {acordes.length > 0 && <Acordes acordes={acordes} />}
        <Letra lineas={cancion.lineas} />
      </div>
      <Hoja titulo={t.canciones.opciones} abierta={hoja === 'opciones'} alCerrar={cerrar}>
        <Opciones guardada={guardada} alEditar={alEditar} alBorrar={alVolver} />
      </Hoja>
      <Hoja titulo={t.canciones.cejilla} abierta={hoja === 'cejilla'} alCerrar={cerrar}>
        {tono && <Cejilla tono={tono} suenan={suenan} valor={cejilla} alCambiar={(n) => { ajustarCancion(id, { cejilla: n }); cerrar() }} />}
      </Hoja>
    </PantallaCompleta>
  )
}

type Paso = { vista: 'lista'; primera?: boolean } | { vista: 'cancion'; id: string } | { vista: 'editor'; id?: string }
const LISTA: Paso = { vista: 'lista' }

function Pantalla({ alCerrar }: { alCerrar: () => void }) {
  const { t } = useTranslation()
  const lista = useCanciones()
  const [paso, setPaso] = useState<Paso>({ vista: 'lista', primera: true })
  const [bloqueo, setBloqueo] = useState(false)
  const dialogo = useRef<HTMLDialogElement>(null)
  const frenar = useRef<(() => void) | null>(null)
  const guardada = 'id' in paso ? lista.find((c) => c.id === paso.id) : undefined
  const abrir = (id: string) => setPaso({ vista: 'cancion', id })

  if (paso.vista === 'cancion' && guardada)
    return <Cancion key={guardada.id} guardada={guardada} alVolver={() => setPaso(LISTA)} alEditar={() => setPaso({ vista: 'editor', id: guardada.id })} />

  const editando = paso.vista === 'editor'
  const salir = () => (guardada ? abrir(guardada.id) : setPaso(LISTA))
  const atras = () => (!editando ? alCerrar() : frenar.current ? frenar.current() : salir())
  return (
    <PantallaCompleta key={paso.vista} dialogo={dialogo} cierra={!editando} seguida={!('primera' in paso)} alVolver={atras} titulo={!editando ? t.canciones.titulo : guardada ? t.canciones.editar : t.canciones.nueva}>
      <div className="entrar flex grow flex-col" style={{ '--desde': `${editando ? 16 : -16}px` } as CSSProperties}>
        {editando
          ? <Editor guardada={guardada} frenar={frenar} alGuardar={abrir} alSalir={salir} />
          : <Lista alAbrir={abrir} alEscribir={() => setPaso({ vista: 'editor' })} alBloqueo={() => setBloqueo(true)} />}
      </div>
      <Hoja titulo={t.entrenador.completo.titulo} abierta={bloqueo} alCerrar={() => setBloqueo(false)}>
        <Completo alSeguir={() => setBloqueo(false)} />
      </Hoja>
    </PantallaCompleta>
  )
}

/** Entrada en Rutina, debajo del entrenador. */
export function Canciones() {
  const { t } = useTranslation()
  const cuantas = useCanciones().length
  const [abierta, setAbierta] = useState(false)
  return (
    <section>
      <button type="button" aria-haspopup="dialog" onClick={() => setAbierta(true)} className="flex min-h-16 w-full items-center gap-4 rounded-3xl bg-felpa px-4 py-3 text-left transition-colors active:bg-felpa-2">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-felpa-2 text-laton">
          <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M9 18V6L19 4V16" /><circle cx={6.500} cy={18} r={2.500} /><circle cx={16.500} cy={16} r={2.500} />
          </svg>
        </span>
        <span className="min-w-0 grow">
          <span className="block text-lg leading-snug">{t.canciones.titulo}</span>
          <span className="block text-sm text-polvo">{cuantas ? t.canciones.cuantas(cuantas) : t.canciones.entrada}</span>
        </span>
        <Flecha />
      </button>
      <AnimatePresence>{abierta && <Pantalla alCerrar={() => setAbierta(false)} />}</AnimatePresence>
    </section>
  )
}
