import { motion } from 'motion/react'
import { useEffect, useRef, type KeyboardEvent } from 'react'
import { RAYA } from '../lib/movimiento'

interface Props {
  etiqueta: string
  pestanas: { id: string; etiqueta: string }[]
  actual: number
  alCambiar: (indice: number) => void
}

/** Más de estas no caben en un teléfono: se separan un poco más y la barra se desplaza. */
const CABEN = 4
/** Lo que mide el margen de cada una: si solo falta eso, ya se ve entera. */
const MARGEN = 12

/** Difumina el lado por el que siguen las pestañas (.pestanas, en index.css). */
function difuminar(barra: HTMLElement) {
  const quedan = barra.scrollWidth - barra.clientWidth - barra.scrollLeft
  barra.style.setProperty('--izquierda', barra.scrollLeft > MARGEN ? '1.5rem' : '0px')
  barra.style.setProperty('--derecha', quedan > MARGEN ? '1.5rem' : '0px')
}

/** Deja la elegida en medio, y así asoman las de los lados. En Perfil no hay ninguna. */
function centrar(barra: HTMLElement) {
  const elegida = barra.querySelector<HTMLElement>('[aria-selected=true]')
  if (elegida) barra.scrollLeft = elegida.offsetLeft - (barra.clientWidth - elegida.offsetWidth) / 2
}

export function Pestanas({ etiqueta: grupo, pestanas, actual, alCambiar }: Props) {
  const barra = useRef<HTMLDivElement>(null)
  const cuantas = pestanas.length
  useEffect(() => centrar(barra.current!), [actual, cuantas])
  useEffect(() => {
    const b = barra.current!
    let ancho = b.clientWidth
    // Al girar el teléfono, al cambiar de idioma o al cargar la letra ya no ocupan lo mismo.
    const vigia = new ResizeObserver(() => {
      if (b.clientWidth !== ancho) centrar(b)
      ancho = b.clientWidth
      difuminar(b)
    })
    ;[b, ...b.children].forEach((e) => vigia.observe(e))
    // Con ratón, la rueda mueve la barra y no la página. React no deja evitar lo segundo.
    const rueda = (e: WheelEvent) => {
      if (e.deltaX || b.scrollWidth <= b.clientWidth) return
      e.preventDefault()
      b.scrollBy({ left: e.deltaY, behavior: 'instant' })
    }
    b.addEventListener('wheel', rueda, { passive: false })
    return () => {
      vigia.disconnect()
      b.removeEventListener('wheel', rueda)
    }
  }, [cuantas])

  const navegar = (e: KeyboardEvent<HTMLDivElement>) => {
    const paso = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
    if (!paso) return
    const nuevo = (actual + paso + cuantas) % cuantas
    alCambiar(nuevo)
    ;(e.currentTarget.children[nuevo] as HTMLElement).focus({ preventScroll: true })
  }

  return (
    <div className="min-w-0 grow border-b border-costura">
      {/* Baja 2 px para que la raya de la elegida tape el borde sin que la barra la recorte. */}
      <motion.div
        ref={barra}
        layoutScroll
        role="tablist"
        aria-label={grupo}
        onKeyDown={navegar}
        onScroll={(e) => difuminar(e.currentTarget)}
        className="pestanas relative -mb-0.5 flex overflow-x-auto overscroll-x-contain pb-0.5"
      >
        {pestanas.map(({ id, etiqueta }, i) => (
          <button
            key={id}
            id={`pestana-${id}`}
            role="tab"
            aria-selected={i === actual}
            aria-controls={i === actual ? `panel-${id}` : undefined}
            tabIndex={i === (pestanas[actual] ? actual : 0) ? 0 : -1} // en Perfil no hay ninguna activa
            onClick={() => alCambiar(i)}
            className={`relative shrink-0 grow py-3 -outline-offset-2 text-[clamp(13px,3.75vw,15px)] font-medium whitespace-nowrap transition-colors md:px-4 md:text-base lg:px-6 apaisado:px-[clamp(0.25rem,1.6vw,0.75rem)] apaisado:py-2.5 ${cuantas > CABEN ? 'px-3' : 'px-0.5'} ${i === actual ? 'text-hueso' : 'text-polvo hover:text-hueso'}`}
          >
            {etiqueta}
            {i === actual && (
              <motion.span
                layoutId="pestana-activa"
                layoutDependency={actual}
                className="absolute inset-x-0 -bottom-0.5 h-[3px] rounded-full bg-laton"
                transition={RAYA}
              />
            )}
          </button>
        ))}
      </motion.div>
    </div>
  )
}
