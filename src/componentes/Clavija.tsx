import { motion } from 'motion/react'
import type { KeyboardEvent } from 'react'
import { useCuerdas } from '../hooks/useCuerdas'
import { useNotas } from '../hooks/useNotas'
import { useTranslation } from '../i18n'

interface Props {
  indice: number
  lado: 'izquierda' | 'derecha'
  y: number
  /** Color de resalte cuando el micrófono detecta esta cuerda. */
  resalte: string | null
  /** Solo en modo manual: si esta es la cuerda fijada. */
  fijada?: boolean
  pulsaciones: number
  alTocar: () => void
}

const transicion = { transition: 'fill .2s, stroke .2s, filter .2s' }

/** Clavija del clavijero: toca la nota de referencia de su cuerda. */
export function Clavija({ indice, lado, y, resalte, fijada, pulsaciones, alTocar }: Props) {
  const { t } = useTranslation()
  const { nota, numero } = useCuerdas()[indice]
  const { principal, secundaria } = useNotas()
  const texto = principal(nota)
  const nombre = secundaria(nota).replace(/\d/, '')
  const x = lado === 'izquierda' ? 44 : 336
  const interior = lado === 'izquierda' ? 76 : 304
  const borde = lado === 'izquierda' ? 112 : 268

  const teclado = (e: KeyboardEvent) => {
    if (e.key !== 'Enter' && e.key !== ' ') return
    e.preventDefault()
    if (!e.repeat) alTocar()
  }

  return (
    <motion.g
      role="button"
      tabIndex={0}
      aria-pressed={fijada}
      aria-label={`${t.afinador.tocarCuerda(numero, nombre)} (${nota})`}
      className="group cursor-pointer outline-none"
      whileTap={{ scale: 0.94 }}
      onMouseDown={(e) => e.preventDefault()} // el ratón no deja anillo de foco
      onClick={alTocar}
      onKeyDown={teclado}
    >
      <rect x={x - 42} y={y - 30} width={84} height={78} fill="transparent" />
      <line x1={interior} x2={borde} y1={y} y2={y} strokeWidth={9} style={{ stroke: resalte ?? 'var(--costura)', ...transicion }} />
      <rect
        x={x - 37}
        y={y - 27}
        width={74}
        height={54}
        rx={19}
        fill="none"
        stroke="var(--foco)"
        strokeWidth={2}
        className="opacity-0 group-focus-visible:opacity-100"
      />
      {pulsaciones > 0 && (
        <motion.rect
          key={pulsaciones}
          x={x - 36}
          y={y - 26}
          width={72}
          height={52}
          rx={18}
          fill="none"
          stroke="var(--laton)"
          strokeWidth={3}
          initial={{ opacity: 1 }}
          animate={{ opacity: 0 }}
          transition={{ duration: 2, ease: 'easeOut' }}
        />
      )}
      <rect
        x={x - 32}
        y={y - 22}
        width={64}
        height={44}
        rx={14}
        className={resalte ? '' : 'fill-felpa group-hover:fill-costura'}
        style={{ fill: resalte ?? undefined, filter: resalte ? `drop-shadow(0 0 9px ${resalte})` : 'none', ...transicion }}
      />
      <text
        x={x}
        y={y + 8}
        textAnchor="middle"
        fontSize={texto.length > 4 ? 19 : 24} // «Sol♭3» también cabe
        className="font-partitura font-bold"
        style={{ fill: resalte ? 'var(--palisandro)' : 'var(--hueso)' }}
      >
        {texto}
      </text>
      {fijada && (
        <>
          <rect x={x - 32} y={y - 22} width={64} height={44} rx={14} fill="none" stroke={resalte ?? 'var(--laton)'} strokeWidth={2.5} />
          <g transform={`translate(${x + (lado === 'izquierda' ? -30 : 30)} ${y - 20})`}>
            <motion.g initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 520, damping: 18 }}>
              <circle r={12} fill="var(--hueso)" />
              <path d="M-3 -1V-3.500A3 3 0 0 1 3 -3.500V-1" fill="none" stroke="var(--palisandro)" strokeWidth={1.8} />
              <rect x={-5} y={-1.500} width={10} height={7.500} rx={1.500} fill="var(--palisandro)" />
            </motion.g>
          </g>
        </>
      )}
      <text x={x} y={y + 42} textAnchor="middle" fontSize={14} fill="var(--polvo)">
        {t.afinador.cuerda(numero, nombre)}
      </text>
    </motion.g>
  )
}
