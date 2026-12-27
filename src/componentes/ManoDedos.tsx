import { DEDOS } from '../datos/dedos'
import { useTranslation } from '../i18n'
import { useAjustesLocales } from '../lib/ajustesLocales'

/** Eje de cada dedo, de la base a la yema: palma izquierda, pulgar a la izquierda. */
const TRAZOS = [
  { base: [64, 112], yema: [55, 42], ancho: 27 },
  { base: [94, 108], yema: [92, 24], ancho: 27 },
  { base: [123, 112], yema: [128, 38], ancho: 27 },
  { base: [148, 122], yema: [162, 68], ancho: 24 },
]

/** La mano de los trastes, izquierda o, para zurdos, derecha; atenúa los dedos que el acorde no usa. */
export function ManoDedos({ usados }: { usados: number[] }) {
  const { t } = useTranslation()
  const zurdo = useAjustesLocales().leftHanded
  const lado = (x: number) => (zurdo ? 182 - x : x) // se refleja la mano, no los números
  return (
    <div className="mx-auto flex w-fit items-center gap-7">
      <svg viewBox="0 0 182 200" aria-hidden="true" className="w-[clamp(6rem,30vw,8rem)] shrink-0 md:w-32 apaisado:w-20">
        <line x1={lado(68)} y1={160} x2={lado(22)} y2={108} stroke="var(--costura)" strokeWidth={27} strokeLinecap="round" />
        {TRAZOS.map(({ base, yema, ancho }, i) => {
          const { numero, color } = DEDOS[i]
          const usado = usados.includes(numero)
          const linea = { x1: lado(base[0]), y1: base[1], x2: lado(yema[0]), y2: yema[1], strokeWidth: ancho, strokeLinecap: 'round' as const }
          return (
            <g key={numero}>
              <line {...linea} stroke="var(--costura)" />
              <line {...linea} stroke={color} style={{ opacity: usado ? 1 : 0.15, transition: 'opacity .25s' }} />
              <text
                x={lado(yema[0])}
                y={yema[1] + 7}
                textAnchor="middle"
                fontSize={20}
                fontWeight={700}
                style={{ fill: usado ? 'var(--palisandro)' : 'var(--polvo)', transition: 'fill .25s' }}
              >
                {numero}
              </text>
            </g>
          )
        })}
        <path
          d="M50 112Q50 100 64 100H148Q161 102 160 118L154 164Q150 196 122 196H92Q70 196 60 176Q50 156 50 136Z"
          fill="var(--costura)"
          transform={zurdo ? 'translate(182 0) scale(-1 1)' : undefined}
        />
      </svg>

      {/* En el teléfono basta con los números de la mano. */}
      <div className="max-md:sr-only apaisado:sr-only">
        <h3 className="mb-1.5 text-polvo">{zurdo ? t.acordes.manoDerecha : t.acordes.manoIzquierda}</h3>
        <ul>
          {DEDOS.map(({ numero, color }) => {
            const usado = usados.includes(numero)
            return (
              <li
                key={numero}
                className="flex items-center gap-2.5 leading-7 font-medium transition-opacity duration-250"
                style={{ opacity: usado ? 1 : 0.45 }}
              >
                <span className="size-3 rounded-full" style={{ backgroundColor: color }} />
                {numero} {t.acordes.dedos[numero - 1]}
                {!usado && <span className="sr-only">{t.acordes.noSeUsa}</span>}
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}
