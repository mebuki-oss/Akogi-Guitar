import { motion } from 'motion/react'
import { useMemo } from 'react'
import { estaAfinada, MARGEN_AFINADO } from '../datos/afinacion'
import { useCuerdas } from '../hooks/useCuerdas'
import { useNotas } from '../hooks/useNotas'
import { useTranslation } from '../i18n'

const MARCAS = Array.from({ length: 21 }, (_, i) => (i - 10) * 5)
const VERDE = 'var(--afinado)'
const ORO = 'var(--por-afinar)'

interface Props {
  /** Cuerda detectada o fijada. */
  indice: number | null
  cents: number | null
  frecuencia: number | null
  /** Texto cuando no hay lectura. */
  espera: string
}

/** Medidor horizontal de −50 a +50 cents. */
export function MedidorTono({ indice, cents, frecuencia, espera }: Props) {
  const { t, idioma } = useTranslation()
  const { principal } = useNotas()
  const cuerdas = useCuerdas()
  const hercios = useMemo(() => new Intl.NumberFormat(idioma, { minimumFractionDigits: 1, maximumFractionDigits: 1 }), [idioma]) // crearlo en cada lectura costaba más que dibujarla
  const afinada = cents !== null && estaAfinada(cents)
  const redondeo = Math.round(cents ?? 0)
  /** Desde el centro, en porcentaje del ancho: un cent es un 1 %. */
  const posicion = Math.max(-50, Math.min(50, cents ?? 0))
  const color = afinada ? VERDE : ORO
  const pista = cents === null ? espera : afinada ? t.afinador.afinada : cents < 0 ? t.afinador.aprieta : t.afinador.afloja

  return (
    // En horizontal ocupa el alto libre, en su propio panel y con la nota más grande.
    <div className="apaisado:row-start-4 apaisado:flex apaisado:flex-col apaisado:justify-center apaisado:rounded-3xl apaisado:bg-felpa apaisado:px-5 apaisado:py-2">
      <div className="flex items-center gap-4 text-sm text-polvo">
        <span>{t.afinador.grave}</span>
        <div className="relative h-10 grow" aria-hidden="true">
          {/* La zona de «afinada»: hay que llevar el punto hasta ella. */}
          <div
            className="absolute inset-y-1.5 transform-[translateX(-50%)] rounded-full bg-afinado transition-[opacity,box-shadow] duration-200"
            style={{
              left: '50%',
              width: `${MARGEN_AFINADO * 2 + 2}%`,
              opacity: afinada ? 0.5 : 0.25,
              boxShadow: `0 0 ${afinada ? 22 : 10}px ${VERDE}`,
            }}
          />
          {MARCAS.map((m) => (
            <span
              key={m}
              className={`absolute top-1/2 w-0.5 transform-[translate(-50%,-50%)] rounded-full ${m === 0 ? 'h-7 bg-afinado' : m % 25 === 0 ? 'h-4 bg-polvo' : 'h-2 bg-costura'}`}
              style={{ left: `${50 + m}%` }}
            />
          ))}
          {/* Se mueve hasta 20 veces por segundo: con `transform`, porque `left` recolocaría la página cada vez. */}
          <motion.span
            data-punto
            className="absolute inset-0"
            initial={false}
            animate={{ x: `${posicion}%`, opacity: cents === null ? 0 : 1 }}
            transition={{ x: { type: 'spring', stiffness: 170, damping: 22 }, default: { duration: 0.2 } }}
          >
            <span className="absolute top-1/2 left-1/2 -mt-2.5 -ml-2.5 size-5 rounded-full border-2 border-estuche transition-colors duration-200" style={{ backgroundColor: color }} />
          </motion.span>
        </div>
        <span>{t.afinador.aguda}</span>
      </div>

      <div className="mt-1 flex h-[72px] apaisado:h-24 flex-col items-center justify-center text-center">
        {indice !== null && (
          <div className="grid w-full grid-cols-[1fr_auto_1fr] items-baseline gap-4 text-polvo tabular-nums apaisado:gap-2 apaisado:text-sm">
            <span className="text-right">
              {cents !== null && `${redondeo > 0 ? '+' : redondeo < 0 ? '−' : ''}${Math.abs(redondeo)} ${t.afinador.cents}`}
            </span>
            <span className="font-partitura text-4xl leading-none font-bold text-hueso apaisado:text-5xl">{principal(cuerdas[indice].nota)}</span>
            <span className="text-left">{frecuencia !== null && `${hercios.format(frecuencia)} Hz`}</span>
          </div>
        )}
        <p
          className={`mt-1 transition-colors ${cents === null ? 'text-polvo' : 'text-lg leading-7 font-semibold'}`}
          style={{ color: cents === null ? undefined : color }}
        >
          {pista}
        </p>
      </div>
    </div>
  )
}
