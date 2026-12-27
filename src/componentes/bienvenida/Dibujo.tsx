import { posicionesDe } from '../../datos/acordes'
import { cifrasDe, PROGRESIONES } from '../../datos/cambios'
import { useNotas } from '../../hooks/useNotas'
import { useTranslation } from '../../i18n'
import { Diapason } from '../Diapason'
import { Marca, useNombres } from '../entrenador/piezas'
import { Mascota } from '../practica/Mascota'
import type { Paso } from './pasos'

const TARJETA = 'rounded-2xl bg-felpa p-4'
const SIN_PULSAR = [0, 0, 0, 0, 0, 0]
const CALOR = [0, 1, 0, 2, 1, 3, 0, 2, 4, 1, 0, 1, 2, 0, 3, 2, 4, 3, 1, 2, 0, 3, 4, 2, 3, 4, 4]

function TiempoYTono() {
  const { t } = useTranslation()
  const { principal } = useNotas()
  return (
    <div className="grid w-full grid-cols-2 gap-3 text-center">
      <div className={TARJETA}>
        <p className="font-partitura text-5xl font-bold text-afinado">{principal('E2')}</p>
        <p className="text-sm text-afinado">{t.afinador.afinada}</p>
        <div className="mt-4 flex h-4 items-center justify-between">
          {[0, 1, 2, 3, 4, 5, 6].map((i) => <span key={i} className={`w-0.5 ${i === 3 ? 'h-4 bg-afinado' : 'h-2 bg-polvo'}`} />)}
        </div>
      </div>
      <div className={TARJETA}>
        <p className="font-partitura text-5xl font-bold">90</p>
        <p className="text-sm text-polvo">BPM</p>
        <div className="mt-4 flex h-4 items-center justify-center gap-2.5">
          {[0, 1, 2, 3].map((i) => <span key={i} className={`rounded-full ${i ? 'size-2.5 bg-costura' : 'size-4 bg-laton'}`} />)}
        </div>
      </div>
    </div>
  )
}

function RutinaYMapa() {
  const { t } = useTranslation()
  const tareas = Object.values(t.practica.tareasIniciales).slice(0, 2)
  return (
    <div className={`flex w-full flex-col gap-4 ${TARJETA}`}>
      {tareas.map((tarea, i) => (
        <div key={tarea} className="flex items-center gap-3">
          <span className={`flex size-7 shrink-0 items-center justify-center rounded-full ${i ? 'border-2 border-costura' : 'bg-laton text-palisandro'}`}>{!i && <Marca />}</span>
          <span className={i ? '' : 'text-polvo'}>{tarea}</span>
        </div>
      ))}
      <div className="grid grid-cols-9 gap-1.5 border-t border-costura pt-4">
        {CALOR.map((n, i) => <span key={i} className="h-4 rounded" style={{ background: `var(--calor-${n})` }} />)}
      </div>
    </div>
  )
}

/** Lo que añade PRO, de un vistazo: una progresión, el tempo que sube y una canción con sus acordes. */
function LoDePro() {
  const { corto } = useNombres()
  const cifras = cifrasDe(PROGRESIONES[0])
  return (
    <div className="flex w-full flex-col gap-3 rounded-2xl border border-laton bg-felpa p-4">
      <div className="grid auto-cols-fr grid-flow-col gap-2 text-center font-partitura text-2xl font-bold">
        {cifras.map((cifra, i) => <span key={cifra} className={`rounded-xl py-1.5 ${i ? 'bg-felpa-2' : 'bg-laton text-palisandro'}`}>{corto(cifra)}</span>)}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="relative flex h-20 items-end gap-2 rounded-xl bg-medio p-3 text-center text-sm font-semibold tabular-nums">
          <span className="absolute top-2 left-3 text-xs text-polvo">BPM</span>
          {[70, 75, 80].map((bpm, i) => (
            <span key={bpm} className="flex grow flex-col gap-1">
              <span className={i === 2 ? '' : 'text-polvo'}>{bpm}</span>
              <span className={`rounded ${['h-2 bg-costura', 'h-5 bg-costura', 'h-8 bg-laton'][i]}`} />
            </span>
          ))}
        </div>
        <div className="flex h-20 flex-col justify-center gap-2.5 rounded-xl bg-medio p-3 text-sm font-semibold text-laton">
          {[0, 2].map((n) => (
            <span key={n} className="flex flex-col gap-1.5">
              <span className="flex justify-between pr-4 leading-none"><span>{corto(cifras[n])}</span><span>{corto(cifras[n + 1])}</span></span>
              <span className={`h-1.5 rounded-full bg-costura ${n ? 'w-3/4' : ''}`} />
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}

const Escudo = () => (
  <svg viewBox="0 0 96 104" className="h-24" fill="none" strokeLinecap="round" strokeLinejoin="round">
    <path d="M48 6L86 20V48C86 72 70 90 48 98C26 90 10 72 10 48V20Z" fill="var(--felpa)" stroke="var(--laton)" strokeWidth={4} />
    <path d="M32 52L44 64L66 40" stroke="var(--afinado)" strokeWidth={6} />
  </svg>
)

/** El dibujo de cada paso. El de los acordes cambia de lado con el modo zurdo. */
export function Dibujo({ paso }: { paso: Paso }) {
  switch (paso) {
    case 'inicio': return <Mascota animo="contenta" />
    case 'afinar': return <TiempoYTono />
    case 'acordes': return <div className="w-44"><Diapason posicion={posicionesDe(0, 'major')[0]} pulsaciones={SIN_PULSAR} descripcion="" /></div>
    case 'rutina': return <RutinaYMapa />
    case 'pro': return <LoDePro />
    case 'privacidad': return <Escudo />
  }
}
