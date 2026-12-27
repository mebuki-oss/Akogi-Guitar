import { AnimatePresence, motion } from 'motion/react'
import type { Posicion } from '../datos/acordes'
import { CUERDAS } from '../datos/afinacion'
import { colorDedo } from '../datos/dedos'
import { useTranslation } from '../i18n'
import { useAjustesLocales } from '../lib/ajustesLocales'
import { CuerdaVibrante } from './CuerdaVibrante'

const TRASTES = 5
const LIENZO = 330
const X0 = 60
const Y0 = 58
const PASO_X = 44
const PASO_Y = 62
const ANCHO = PASO_X * 5
const ALTO = PASO_Y * TRASTES
const y = (traste: number) => Y0 + (traste - 0.5) * PASO_Y
const muelle = { type: 'spring', stiffness: 320, damping: 28 } as const

interface Props {
  posicion: Posicion
  pulsaciones: number[]
  descripcion: string
}

/** Para zurdos se refleja la posición de cada pieza, no el dibujo: los números y las letras se leen igual. */
export function Diapason({ posicion, pulsaciones, descripcion }: Props) {
  const { t } = useTranslation()
  const { trastes, dedos, cejillas, trasteBase } = posicion
  const zurdo = useAjustesLocales().leftHanded
  const lado = (v: number) => (zurdo ? LIENZO - v : v)
  const x = (cuerda: number) => lado(X0 + cuerda * PASO_X)
  const borde = x(zurdo ? 5 : 0) - 14

  return (
    <svg viewBox={`0 0 ${LIENZO} 392`} role="img" aria-label={descripcion} className="mx-auto block w-full max-w-[350px]">
      <rect x={borde} y={Y0} width={ANCHO + 28} height={ALTO + 14} rx={3} fill="var(--palisandro)" />
      {Array.from({ length: TRASTES }, (_, i) => (
        <line key={i} x1={borde} x2={borde + ANCHO + 28} y1={Y0 + (i + 1) * PASO_Y} y2={Y0 + (i + 1) * PASO_Y} stroke="var(--costura)" strokeWidth={3} />
      ))}
      <motion.rect
        x={borde}
        width={ANCHO + 28}
        rx={2}
        fill="var(--hueso)"
        initial={false}
        animate={{ height: trasteBase === 1 ? 9 : 2, y: Y0 - (trasteBase === 1 ? 9 : 2) }}
      />
      <AnimatePresence mode="wait" initial={false}>
        <motion.text
          key={`${trasteBase} ${zurdo}`}
          x={lado(X0 - 24)}
          y={y(1) + 6}
          textAnchor={zurdo ? 'start' : 'end'}
          fontSize={18}
          fontWeight={600}
          fill="var(--polvo)"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.1 }}
        >
          {t.acordes.marcaTraste(trasteBase)}
        </motion.text>
      </AnimatePresence>

      {CUERDAS.map((c, i) => (
        <g key={c.numero} style={{ opacity: trastes[i] < 0 ? 0.35 : 1, transition: 'opacity .25s' }}>
          <CuerdaVibrante
            desde={[x(i), Y0]}
            hasta={[x(i), Y0 + ALTO + 14]}
            grosor={c.grosor * 0.8}
            color="var(--polvo)"
            pulsaciones={pulsaciones[i]}
            amplitud={7}
          />
        </g>
      ))}

      <AnimatePresence>
        {cejillas.map((traste) => {
          const primera = trastes.indexOf(traste)
          const ultima = trastes.lastIndexOf(traste)
          const inicio = Math.min(x(primera), x(ultima)) - 17
          const color = colorDedo(dedos[primera])
          return (
            <motion.rect
              key="cejilla"
              height={34}
              rx={17}
              style={{ fill: color, transition: 'fill .25s' }}
              initial={{ opacity: 0, x: inicio, y: y(traste) - 17, width: 34 }}
              animate={{ opacity: 1, x: inicio, y: y(traste) - 17, width: (ultima - primera) * PASO_X + 34 }}
              exit={{ opacity: 0 }}
              transition={muelle}
            />
          )
        })}
      </AnimatePresence>

      {trastes.map((traste, i) => (
        <g key={i}>
          <AnimatePresence mode="wait" initial={false}>
            {traste <= 0 && (
              <motion.text
                key={traste}
                x={x(i)}
                y={Y0 - 22}
                textAnchor="middle"
                fontSize={20}
                fontWeight={600}
                fill={traste < 0 ? 'var(--alto)' : 'var(--hueso)'}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.12 }}
              >
                {traste < 0 ? 'X' : 'O'}
              </motion.text>
            )}
          </AnimatePresence>
          <motion.g
            initial={false}
            animate={{ x: x(i), y: traste > 0 ? y(traste) : Y0 - 6, opacity: traste > 0 ? 1 : 0 }}
            transition={muelle}
          >
            <circle r={17} style={{ fill: colorDedo(dedos[i]), transition: 'fill .25s' }} />
            <text y={6} textAnchor="middle" fontSize={17} fontWeight={700} fill="var(--palisandro)">
              {dedos[i] || ''}
            </text>
          </motion.g>
        </g>
      ))}
    </svg>
  )
}
