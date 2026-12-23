import { motion, useReducedMotion } from 'motion/react'
import { useEffect, useRef } from 'react'
import { sonido } from '../audio/carga'
import { BPM_MAX, BPM_MIN } from '../datos/compases'

const EJE = { x: 200, y: 372 }
const AMPLITUD = 25
const MARCAS = [40, 60, 80, 100, 120, 144, 168, 208]

/** Como en un metrónomo real, la pesa sube cuando el tempo baja. */
const alturaPesa = (bpm: number) => 62 + ((bpm - BPM_MIN) / (BPM_MAX - BPM_MIN)) * 210

interface Props {
  bpm: number
  activo: boolean
  pulso: number | null
}

export function Pendulo({ bpm, activo, pulso }: Props) {
  const varilla = useRef<SVGGElement>(null)
  const angulo = useRef(0)
  const quieto = useReducedMotion()

  // El ángulo sale del reloj de audio: cada clic coincide con el paso por el centro.
  // Parado no pide fotogramas, para no gastar batería.
  useEffect(() => {
    const oscila = activo && !quieto
    let previo = performance.now()
    let id = 0
    const mover = (ahora: number) => {
      if (oscila) angulo.current = AMPLITUD * Math.sin(Math.PI * (sonido()?.pulsosTranscurridos() ?? 0))
      else angulo.current *= Math.exp(-(ahora - previo) / 90)
      previo = ahora
      varilla.current?.setAttribute('transform', `rotate(${angulo.current} ${EJE.x} ${EJE.y})`)
      if (oscila || Math.abs(angulo.current) > 0.01) id = requestAnimationFrame(mover)
    }
    id = requestAnimationFrame(mover)
    return () => cancelAnimationFrame(id)
  }, [activo, quieto])

  return (
    <svg viewBox="0 0 400 440" className="mx-auto block w-full max-w-[440px]" aria-hidden="true">
      <path d="M150 34 Q152 24 162 24 H238 Q248 24 250 34 L322 410 H78 Z" fill="var(--felpa)" />
      <path d="M172 48 H228 L262 340 H138 Z" fill="var(--palisandro)" />
      {MARCAS.map((m, i) => {
        const lado = i % 2 ? 1 : -1
        const y = alturaPesa(m)
        return (
          <g key={m}>
            <line x1={200} x2={200 + lado * 14} y1={y} y2={y} stroke="var(--costura)" strokeWidth={1.5} />
            <text
              x={200 + lado * 19}
              y={y + 4}
              textAnchor={lado > 0 ? 'start' : 'end'}
              fontSize={11}
              fill="var(--polvo)"
            >
              {m}
            </text>
          </g>
        )
      })}
      <g ref={varilla}>
        <line x1={200} x2={200} y1={EJE.y} y2={30} stroke="var(--hueso)" strokeWidth={4} strokeLinecap="round" />
        <motion.g initial={false} animate={{ y: alturaPesa(bpm) }} transition={{ type: 'spring', stiffness: 260, damping: 26 }}>
          <path
            d="M178 -15 H222 L215 15 H185 Z"
            fill="var(--laton)"
            stroke="var(--laton)"
            strokeWidth={3}
            strokeLinejoin="round"
          />
          {pulso !== null && (
            <motion.path
              key={pulso}
              d="M178 -15 H222 L215 15 H185 Z"
              fill="var(--hueso)"
              stroke="var(--hueso)"
              strokeWidth={3}
              strokeLinejoin="round"
              initial={{ opacity: 1 }}
              animate={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
            />
          )}
        </motion.g>
      </g>
      <path d="M131 340 H269 L282.500 410 H117.500 Z" fill="var(--felpa)" />
      <circle cx={EJE.x} cy={EJE.y} r={9} fill="var(--laton)" />
      <rect x={66} y={408} width={268} height={16} rx={4} fill="var(--costura)" />
    </svg>
  )
}
