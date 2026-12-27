import { animate, mix, useReducedMotion } from 'motion/react'
import { useEffect, useRef, type CSSProperties } from 'react'

interface Props {
  desde: [number, number]
  hasta: [number, number]
  grosor: number
  color: string
  /** Al aumentar, la cuerda vibra. */
  pulsaciones: number
  amplitud?: number
  duracion?: number
}

/** Cuerda SVG que oscila perpendicular a su eje y se amortigua. */
export function CuerdaVibrante({ desde, hasta, grosor, color, pulsaciones, amplitud = 10, duracion = 2 }: Props) {
  const ref = useRef<SVGPathElement>(null)
  const quieta = useReducedMotion()
  const [x1, y1] = desde
  const [x2, y2] = hasta

  const trazo = (d: number) => {
    const largo = Math.hypot(x2 - x1, y2 - y1)
    const cx = (x1 + x2) / 2 - ((y2 - y1) / largo) * d * 2
    const cy = (y1 + y2) / 2 + ((x2 - x1) / largo) * d * 2
    return `M${x1} ${y1}Q${cx} ${cy} ${x2} ${y2}`
  }

  useEffect(() => {
    if (!pulsaciones) return
    const estilo = getComputedStyle(ref.current!)
    const tono = mix(estilo.getPropertyValue('--cuerda').trim(), estilo.getPropertyValue('--laton').trim())
    const control = animate(0, 1, {
      duration: duracion,
      ease: 'linear',
      onUpdate: (t) => {
        const energia = Math.exp(-4 * t) * (1 - t)
        const d = quieta ? 0 : amplitud * energia * Math.sin(t * duracion * 2 * Math.PI * 14)
        ref.current?.setAttribute('d', trazo(d))
        if (ref.current) ref.current.style.stroke = tono(energia)
      },
    })
    return () => control.stop()
  }, [pulsaciones, quieta])

  return (
    <path
      ref={ref}
      d={trazo(0)}
      fill="none"
      strokeWidth={grosor}
      strokeLinecap="round"
      vectorEffect="non-scaling-stroke"
      style={{ '--cuerda': color, stroke: 'var(--cuerda)' } as CSSProperties}
    />
  )
}
