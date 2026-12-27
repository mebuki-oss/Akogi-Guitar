import type { CSSProperties, ReactNode } from 'react'
import { useAcordes } from '../../hooks/useAcordes'
import { useTranslation } from '../../i18n'
import { nombreTono, type Tono } from '../../lib/acordeTexto'
import { ajustarCancion, VELOCIDAD_MAX, type Guardada } from '../../lib/cancionero'
import { Boton } from '../Boton'

const Dato = ({ etiqueta, children }: { etiqueta: string; children: ReactNode }) => (
  <span className="flex min-w-0 flex-col items-center leading-tight">
    <span className="text-xs font-normal text-polvo">{etiqueta}</span>
    <span className="max-w-full truncate">{children}</span>
  </span>
)

/** Tono, cejilla y avance automático, siempre a mano mientras se toca. */
export function Controles({ guardada, tono, cejilla, avanzando, alAvanzar, alCejilla }: {
  guardada: Guardada
  /** Null si la canción no tiene acordes: solo queda el avance. */
  tono: Tono | null
  cejilla: number
  avanzando: boolean
  alAvanzar: (si: boolean) => void
  alCejilla: () => void
}) {
  const { t } = useTranslation()
  const nombre = useAcordes()
  const { id, transporte, velocidad } = guardada
  const mover = (paso: number) => ajustarCancion(id, { transporte: transporte + paso })

  return (
    <footer className="sticky bottom-0 border-t border-costura bg-felpa">
      <div className="mx-auto flex max-w-[480px] flex-col gap-1 px-5 pt-2.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] apaisado:max-w-[900px] apaisado:flex-row apaisado:items-center apaisado:gap-5 apaisado:pt-2 apaisado:pr-[max(1.25rem,env(safe-area-inset-right))] apaisado:pl-[max(1.25rem,env(safe-area-inset-left))]">
        {tono && (
          <div className="grid grid-cols-[1.35fr_1fr] gap-2 apaisado:w-1/2 apaisado:shrink-0">
            <div role="group" aria-label={t.canciones.tono} className="flex items-center rounded-lg bg-felpa-2">
              <Boton className="w-12 shrink-0 !px-0 text-xl" aria-label={t.canciones.bajar} disabled={transporte <= -11} onClick={() => mover(-1)}>−</Boton>
              <button
                type="button"
                aria-label={transporte ? t.canciones.original : undefined}
                disabled={!transporte}
                onClick={() => ajustarCancion(id, { transporte: 0 })}
                className="min-h-12 min-w-0 grow font-semibold disabled:cursor-default"
              >
                <Dato etiqueta={t.canciones.tono}>
                  <span aria-live="polite">{nombre(nombreTono(tono))}</span>
                  {transporte !== 0 && <span className="text-sm text-laton tabular-nums"> {transporte > 0 ? '+' : '−'}{Math.abs(transporte)}</span>}
                </Dato>
              </button>
              <Boton className="w-12 shrink-0 !px-0 text-xl" aria-label={t.canciones.subir} disabled={transporte >= 11} onClick={() => mover(1)}>+</Boton>
            </div>
            <Boton className="!px-2" aria-haspopup="dialog" onClick={alCejilla}>
              <Dato etiqueta={t.canciones.cejilla}>{cejilla ? t.canciones.traste(cejilla) : '—'}</Dato>
            </Boton>
          </div>
        )}
        <div className="flex grow items-center gap-3">
          <button
            type="button"
            aria-label={avanzando ? t.canciones.parar : t.canciones.avanzar}
            aria-pressed={avanzando}
            onClick={() => alAvanzar(!avanzando)}
            className={`flex size-12 shrink-0 items-center justify-center rounded-full transition-colors ${avanzando ? 'bg-laton text-palisandro' : 'bg-felpa-2 text-hueso hover:bg-costura'}`}
          >
            <svg viewBox="0 0 20 20" className="size-5" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d={avanzando ? 'M7 4.500V15.500M13 4.500V15.500' : 'M4.500 4L10 9L15.500 4M4.500 11L10 16L15.500 11'} />
            </svg>
          </button>
          <input
            type="range"
            aria-label={t.canciones.velocidad}
            min={1}
            max={VELOCIDAD_MAX}
            value={velocidad}
            onChange={(e) => ajustarCancion(id, { velocidad: Number(e.target.value) })}
            className="deslizador"
            style={{ '--relleno': `${((velocidad - 1) / (VELOCIDAD_MAX - 1)) * 100}%` } as CSSProperties}
          />
        </div>
      </div>
    </footer>
  )
}
