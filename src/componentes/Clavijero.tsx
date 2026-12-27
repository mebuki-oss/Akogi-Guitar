import { useCuerdas } from '../hooks/useCuerdas'
import { useTranslation } from '../i18n'
import { Clavija } from './Clavija'
import { CuerdaVibrante } from './CuerdaVibrante'

const CEJUELA_Y = 290
const FIN_MASTIL = 350
/** Altura de cada clavija, de la 6ª a la 1ª cuerda. */
const ALTURAS = [216, 138, 60, 60, 138, 216]
const posteX = (i: number) => (i < 3 ? 138 : 242)
const ranuraX = (i: number) => 155 + i * 14

interface Props {
  pulsaciones: number[]
  /** Cuerda detectada o fijada. */
  activa: number | null
  midiendo: boolean
  afinada: boolean
  fijada: number | null
  alTocar: (indice: number) => void
  alMover: (paso: number) => void
}

/** Pala de guitarra 3+3 con clavijas pulsables y cuerdas que vibran. */
export function Clavijero({ pulsaciones, activa, midiendo, afinada, fijada, alTocar, alMover }: Props) {
  const { t } = useTranslation()
  const cuerdas = useCuerdas()
  const color = afinada ? 'var(--afinado)' : 'var(--por-afinar)'
  const resalte = (i: number) => (i === activa ? color : null)

  return (
    // El ancho depende de la altura libre para que todo quepa sin desplazarse.
    <div
      className="relative mx-auto aspect-[380/350] w-[max(240px,min(100%,440px,(100vh-412px)*1.086))] apaisado:col-start-2 apaisado:row-span-4 apaisado:row-start-1 apaisado:w-[min(100%,(100vh-5rem)*1.086)]"
    >
      <svg viewBox="0 0 380 350" role="group" aria-label={t.afinador.clavijero} className="block size-full">
        {cuerdas.map((c, i) => (
          <Clavija
            key={c.numero}
            indice={i}
            lado={i < 3 ? 'izquierda' : 'derecha'}
            y={ALTURAS[i]}
            resalte={midiendo ? resalte(i) : null}
            fijada={fijada === null ? undefined : fijada === i}
            pulsaciones={pulsaciones[i]}
            alTocar={() => alTocar(i)}
          />
        ))}

        <g pointerEvents="none">
          <path
            d="M148 290C148 262 113 264 111 232L101 36Q99 12 122 10Q160 8 190 22Q220 8 258 10Q281 12 279 36L269 232C267 264 232 262 232 290Z"
            fill="var(--felpa)"
            stroke="var(--costura)"
            strokeWidth={2}
          />
          <rect x={148} y={CEJUELA_Y} width={84} height={FIN_MASTIL - CEJUELA_Y} fill="var(--palisandro)" />
          <line x1={148} x2={232} y1={334} y2={334} stroke="var(--costura)" strokeWidth={3} />
          <rect x={144} y={CEJUELA_Y - 4} width={92} height={9} rx={2} fill="var(--hueso)" />

          {cuerdas.map((c, i) => {
            const comun = {
              grosor: c.grosor * 0.75,
              color: resalte(i) ?? 'var(--polvo)',
              pulsaciones: pulsaciones[i],
              duracion: 2.6,
              amplitud: 4,
            }
            const nudo: [number, number] = [ranuraX(i), CEJUELA_Y]
            return (
              <g key={c.numero}>
                <CuerdaVibrante {...comun} desde={[posteX(i), ALTURAS[i]]} hasta={nudo} />
                <CuerdaVibrante {...comun} desde={nudo} hasta={[ranuraX(i), FIN_MASTIL]} />
                <circle
                  cx={posteX(i)}
                  cy={ALTURAS[i]}
                  r={8}
                  stroke="var(--palisandro)"
                  strokeWidth={2}
                  style={{ fill: resalte(i) ?? 'var(--hueso)', transition: 'fill .2s' }}
                />
              </g>
            )
          })}
        </g>
      </svg>

      {fijada !== null &&
        ([-1, 1] as const).map((paso) => (
          <button
            key={paso}
            type="button"
            aria-label={paso < 0 ? t.afinador.cuerdaAnterior : t.afinador.cuerdaSiguiente}
            onClick={() => alMover(paso)}
            className={`absolute bottom-0 flex size-11 items-center justify-center rounded-full text-polvo transition-colors hover:bg-felpa hover:text-hueso ${paso < 0 ? 'left-[22%]' : 'right-[22%]'}`}
          >
            <svg viewBox="0 0 20 20" className="size-5" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d={paso < 0 ? 'M12.500 4L6.500 10L12.500 16' : 'M7.500 4L13.500 10L7.500 16'} />
            </svg>
          </button>
        ))}
    </div>
  )
}
