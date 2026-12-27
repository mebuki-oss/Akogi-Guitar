import type { Veredicto } from '../../audio/escucha'
import { useNombres } from './piezas'

/** Cada compás del minuto, en la fila de su acorde: lleno, salió; hueco, no; raya, aún no llega. */
export function Compases({ cifras, compases, total, actual }: {
  cifras: string[]
  compases: Veredicto[]
  total: number
  /** El que suena ahora. */
  actual?: number
}) {
  const { corto } = useNombres()
  const muchos = cifras.length > 2
  return (
    <div className={`flex w-full flex-col ${muchos ? 'gap-1.5' : 'gap-2'}`} aria-hidden="true">
      {cifras.map((cifra, fila) => (
        <div key={fila} className="flex items-center gap-3">
          <span className={`w-10 shrink-0 truncate font-partitura font-bold text-polvo ${muchos ? 'text-sm leading-4' : ''}`}>{corto(cifra)}</span>
          <span className="flex h-4 grow items-center gap-1">
            {Array.from({ length: total / cifras.length }, (_, i) => {
              const n = i * cifras.length + fila
              const veredicto = compases[n]
              return (
                <span
                  key={n}
                  className={`grow rounded-full transition-[height,background-color] duration-150 motion-reduce:transition-none ${
                    veredicto === 'bien' ? 'h-4 bg-afinado'
                    : veredicto ? 'h-4 border-2 border-polvo opacity-60'
                    : n === actual ? 'h-4 bg-laton'
                    : 'h-1 bg-costura'}`}
                />
              )
            })}
          </span>
        </div>
      ))}
    </div>
  )
}
