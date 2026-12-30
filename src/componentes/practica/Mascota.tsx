import { motion } from 'motion/react'

export type Animo = 'dormida' | 'contenta' | 'celebra'

const TINTA = 'var(--tinta)'

const DESTELLOS = [
  { x: 34, y: 52, t: 9 },
  { x: 168, y: 40, t: 11 },
  { x: 180, y: 108, t: 7 },
  { x: 24, y: 118, t: 7 },
]
const estrella = (t: number) => `M0 ${-t}Q0 0 ${t} 0Q0 0 0 ${t}Q0 0 ${-t} 0Q0 0 0 ${-t}Z`

function Cara({ animo }: { animo: Animo }) {
  const trazo = { fill: 'none', stroke: TINTA, strokeWidth: 4.5, strokeLinecap: 'round' as const }
  if (animo === 'dormida')
    return (
      <>
        <path d="M70 84Q78 91 86 84M114 84Q122 91 130 84" {...trazo} />
        <path d="M95 104Q100 107 105 104" {...trazo} strokeWidth={3.5} />
      </>
    )
  if (animo === 'celebra')
    return (
      <>
        <path d="M69 86Q78 73 87 86M113 86Q122 73 131 86" {...trazo} />
        <path d="M86 100H114Q113 119 100 119Q87 119 86 100Z" fill={TINTA} />
        <path d="M93 114Q100 108 107 114Q104 119 100 119Q96 119 93 114Z" fill="var(--alto)" />
      </>
    )
  return (
    <>
      <g className="parpadeo">
        <circle cx={78} cy={82} r={7.5} fill={TINTA} />
        <circle cx={122} cy={82} r={7.5} fill={TINTA} />
        <circle cx={80.500} cy={79} r={2.4} fill="var(--brillo)" />
        <circle cx={124.500} cy={79} r={2.4} fill="var(--brillo)" />
      </g>
      <path d="M88 101Q100 113 112 101" {...trazo} />
    </>
  )
}

function Pua({ animo }: { animo: Animo }) {
  return (
    <>
      <path
        d="M100 24C122 24 142 27 154 32.5C162 36.3 165 41 165 49C165 74 155 116 115 164C110 170 105.5 174 100 174C94.5 174 90 170 85 164C45 116 35 74 35 49C35 41 38 36.3 46 32.5C58 27 78 24 100 24Z"
        fill="var(--pua)"
      />
      <path d="M49 54Q53 42 74 39" fill="none" stroke="var(--brillo)" strokeWidth={6} strokeLinecap="round" opacity={0.75} />
      <ellipse cx={64} cy={99} rx={8} ry={5} fill="var(--alto)" opacity={0.7} />
      <ellipse cx={136} cy={99} rx={8} ry={5} fill="var(--alto)" opacity={0.7} />
      <Cara animo={animo} />
    </>
  )
}

/** La misma púa como logo: parpadea, y saluda una vez al abrir. */
export function Logo({ className }: { className?: string }) {
  return (
    <motion.svg
      viewBox="28 18 144 162"
      className={className}
      aria-hidden="true"
      style={{ transformOrigin: '50% 100%' }}
      animate={{ rotate: [0, -12, 10, -6, 0] }}
      transition={{ duration: 0.9, delay: 0.4, ease: 'easeOut' }}
    >
      <Pua animo="contenta" />
    </motion.svg>
  )
}

/** Púa de guitarra que reacciona al avance del día. No para de moverse, así que lo hace con CSS (.pua, en index.css): con motion ocupaba el procesador. */
export function Mascota({ animo }: { animo: Animo }) {
  return (
    <svg viewBox="0 0 200 190" className="mascota h-44 w-auto overflow-visible apaisado:h-28" aria-hidden="true">
      {/* Un degradado quieto: un desenfoque sobre algo que se mueve se recalcula en cada fotograma. */}
      {animo === 'celebra' && (
        <>
          <radialGradient id="brillo-pua">
            <stop offset="45%" stopColor="var(--pua)" stopOpacity={0.38} />
            <stop offset="100%" stopColor="var(--pua)" stopOpacity={0} />
          </radialGradient>
          <circle cx={100} cy={90} r={105} fill="url(#brillo-pua)" />
        </>
      )}
      <ellipse cx={100} cy={180} rx={30} ry={5} fill="var(--sombra)" />
      <g key={animo} className={`pua ${animo}`}>
        <g><Pua animo={animo} /></g>
      </g>

      {animo === 'dormida' &&
        [0, 1].map((i) => (
          <text
            key={i}
            x={160 + i * 14}
            y={36 - i * 16}
            fontSize={18 + i * 5}
            className="ronquido font-partitura font-bold"
            style={{ animationDelay: `${i * 0.7}s` }}
            fill="var(--polvo)"
          >
            z
          </text>
        ))}

      {animo === 'celebra' &&
        DESTELLOS.map(({ x, y, t }, i) => (
          <g key={i} transform={`translate(${x} ${y})`}>
            <path d={estrella(t)} className="destello" style={{ animationDelay: `${i * 0.35}s` }} fill={i % 2 ? 'var(--afinado)' : 'var(--hueso)'} />
          </g>
        ))}
    </svg>
  )
}
