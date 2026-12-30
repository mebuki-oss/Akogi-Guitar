import { motion } from 'motion/react'
import { useId, type ReactNode } from 'react'
import { MARCADOR } from '../lib/movimiento'

interface Props<T> {
  etiqueta: string
  opciones: { clave: string; valor: T; contenido: ReactNode }[]
  valor: T
  alCambiar: (valor: T) => void
  className?: string
}

/** Grupo de opciones con un marcador que se desliza hasta la elegida. */
export function Selector<T>({ etiqueta, opciones, valor, alCambiar, className = '' }: Props<T>) {
  const id = useId()
  return (
    <div role="group" aria-label={etiqueta} className={`grid gap-1.5 ${className}`}>
      {opciones.map((o) => {
        const elegida = o.valor === valor
        return (
          <button
            key={o.clave}
            type="button"
            aria-pressed={elegida}
            onClick={() => alCambiar(o.valor)}
            className={`relative min-h-12 rounded-lg px-2 font-medium transition-colors ${elegida ? 'text-palisandro' : 'text-polvo hover:bg-felpa hover:text-hueso'}`}
          >
            {elegida && (
              <motion.span
                layoutId={id}
                layoutDependency={valor} // sin esto mediría en cada dibujado: 20 por segundo mientras se afina
                className="absolute inset-0 bg-hueso"
                style={{ borderRadius: 8 }} // en style, motion lo conserva al pasar a un botón de otro ancho
                transition={MARCADOR}
              />
            )}
            <span className="relative">{o.contenido}</span>
          </button>
        )
      })}
    </div>
  )
}
