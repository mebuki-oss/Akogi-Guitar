import { motion } from 'motion/react'
import type { KeyboardEvent } from 'react'

interface Props {
  etiqueta: string
  pestanas: { id: string; etiqueta: string }[]
  actual: number
  alCambiar: (indice: number) => void
}

export function Pestanas({ etiqueta: grupo, pestanas, actual, alCambiar }: Props) {
  const navegar = (e: KeyboardEvent<HTMLDivElement>) => {
    const paso = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
    if (!paso) return
    const nuevo = (actual + paso + pestanas.length) % pestanas.length
    alCambiar(nuevo)
    ;(e.currentTarget.children[nuevo] as HTMLElement).focus()
  }

  return (
    // Con la letra grande de Android no caben en una fila: sin flex-wrap, la última se queda fuera de la pantalla.
    <div role="tablist" aria-label={grupo} onKeyDown={navegar} className="flex flex-wrap border-b border-costura max-md:order-last max-md:w-full apaisado:order-none apaisado:w-auto">
      {pestanas.map(({ id, etiqueta }, i) => (
        <button
          key={id}
          id={`pestana-${id}`}
          role="tab"
          aria-selected={i === actual}
          aria-controls={i === actual ? `panel-${id}` : undefined}
          tabIndex={i === (pestanas[actual] ? actual : 0) ? 0 : -1} // en Perfil no hay ninguna activa
          onClick={() => alCambiar(i)}
          className={`relative grow px-1 py-3 text-[13px] font-medium whitespace-nowrap transition-colors min-[360px]:text-[15px] md:px-4 md:text-base lg:px-6 apaisado:px-[clamp(0.25rem,1.6vw,0.75rem)] apaisado:py-2.5 ${i === actual ? 'text-hueso' : 'text-polvo hover:text-hueso'}`}
        >
          {etiqueta}
          {i === actual && (
            <motion.span
              layoutId="pestana-activa"
              className="absolute inset-x-0 -bottom-0.5 h-[3px] rounded-full bg-laton"
              transition={{ type: 'spring', stiffness: 700, damping: 48 }}
            />
          )}
        </button>
      ))}
    </div>
  )
}
