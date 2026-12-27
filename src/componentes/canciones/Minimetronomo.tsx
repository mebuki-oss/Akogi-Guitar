import { useEffect } from 'react'
import type { Compas } from '../../datos/compases'
import { usePulso } from '../../hooks/usePulso'
import { useTranslation } from '../../i18n'

/** El metrónomo de la canción. Va aparte para que cada pulso no vuelva a pintar la letra. */
export function Minimetronomo({ bpm, compas, alSonar, alAbrir }: { bpm: number; compas: Compas; alSonar: (sonando: boolean) => void; alAbrir: () => void }) {
  const { t } = useTranslation()
  const { activo, pulso, alternar } = usePulso({ bpm, acentos: compas.acentos })
  useEffect(() => alSonar(activo), [activo, alSonar])
  return (
    <div className="flex shrink-0 items-center rounded-full bg-felpa-2">
      <button
        type="button"
        aria-label={activo ? t.canciones.pararMetronomo : t.canciones.metronomo}
        aria-pressed={activo}
        onClick={() => void alternar()}
        className={`flex size-12 shrink-0 items-center justify-center rounded-full transition-colors ${activo ? 'bg-laton text-palisandro' : 'text-hueso hover:bg-costura'}`}
      >
        <svg viewBox="0 0 20 20" className="size-5" fill="none" stroke="currentColor" strokeWidth={activo ? 2.4 : 1.800} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d={activo ? 'M7 4.500V15.500M13 4.500V15.500' : 'M7.500 2.500H12.500L15.500 17.500H4.500ZM5.300 13.500H14.700M10 13.500L14.500 5'} />
        </svg>
      </button>
      <button type="button" aria-label={`${t.canciones.ritmo}: ${bpm} BPM, ${compas.nombre}`} aria-haspopup="dialog" onClick={alAbrir} className="flex min-h-12 min-w-16 flex-col items-center justify-center rounded-full pr-4 pl-2 leading-tight">
        <span className="font-semibold tabular-nums">{bpm}</span>
        {activo ? (
          <span className="flex h-4 items-center gap-1" aria-hidden="true">
            {compas.acentos.map((_, i) => <span key={i} className={`size-1.5 rounded-full ${i === pulso ? 'bg-laton' : 'bg-costura'}`} />)}
          </span>
        ) : <span className="text-xs text-polvo">{compas.nombre}</span>}
      </button>
    </div>
  )
}
