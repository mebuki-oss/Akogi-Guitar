import type { CSSProperties } from 'react'
import { BPM_MAX, BPM_MIN, COMPASES, type Compas } from '../datos/compases'
import { useTranslation } from '../i18n'
import { Boton } from './Boton'
import { Selector } from './Selector'

export function Tempo({ bpm, alCambiar, className = '' }: { bpm: number; alCambiar: (bpm: number) => void; className?: string }) {
  const { t } = useTranslation()
  const relleno = { '--relleno': `${((bpm - BPM_MIN) / (BPM_MAX - BPM_MIN)) * 100}%` } as CSSProperties
  return (
    <div className={`flex items-center gap-4 ${className}`}>
      <Boton aria-label={t.metronomo.bajar} className="w-12 shrink-0 !px-0 !text-2xl" disabled={bpm <= BPM_MIN} onClick={() => alCambiar(bpm - 1)}>
        −
      </Boton>
      <input
        type="range"
        aria-label={t.metronomo.tempo}
        className="deslizador"
        style={relleno}
        min={BPM_MIN}
        max={BPM_MAX}
        value={bpm}
        onChange={(e) => alCambiar(e.target.valueAsNumber)}
      />
      <Boton aria-label={t.metronomo.subir} className="w-12 shrink-0 !px-0 !text-2xl" disabled={bpm >= BPM_MAX} onClick={() => alCambiar(bpm + 1)}>
        +
      </Boton>
    </div>
  )
}

const OPCIONES = COMPASES.map((c) => ({
  clave: c.nombre,
  valor: c,
  contenido: <span className="font-partitura text-xl font-bold">{c.nombre}</span>,
}))

export function SelectorCompas({ className = '', ...resto }: { valor: Compas; alCambiar: (compas: Compas) => void; className?: string }) {
  const { t } = useTranslation()
  return <Selector etiqueta={t.metronomo.compas} opciones={OPCIONES} className={`grid-cols-4 ${className}`} {...resto} />
}
