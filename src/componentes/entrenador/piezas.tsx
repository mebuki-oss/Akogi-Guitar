import { motion } from 'motion/react'
import type { ReactNode } from 'react'
import { cargarSonido } from '../../audio/carga'
import { acordeDe, cifrasDe, posicionDe } from '../../datos/cambios'
import { RAICES } from '../../datos/acordes'
import { useNotas } from '../../hooks/useNotas'
import { usePulsaciones } from '../../hooks/usePulsaciones'
import { useTranslation } from '../../i18n'
import { Diapason } from '../Diapason'

/** Cómo se escriben los acordes según el idioma y la notación elegida. */
export function useNombres() {
  const { t } = useTranslation()
  const { principal, secundaria } = useNotas()
  const corto = (cifra: string) => principal(cifra)
  return {
    corto,
    /** «Do mayor», para leer en voz alta y explicar la cifra. */
    largo: (cifra: string) => {
      const { raiz, tipo } = acordeDe(cifra)
      return t.acordes.nombre(RAICES[raiz], secundaria(RAICES[raiz]), tipo)
    },
    cambio: (par: string) => cifrasDe(par).map(corto).join(' – '),
    hablado: (par: string) => { const [a, b] = cifrasDe(par).map(corto); return t.entrenador.y(a, b) },
  }
}

export const Marca = () => (
  <svg viewBox="0 0 20 20" className="size-5" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4.500 10.500L8.500 14.500L15.500 6" />
  </svg>
)

export const Flecha = () => (
  <svg viewBox="0 0 20 20" className="size-5 shrink-0 text-polvo" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M7.500 4L13.500 10L7.500 16" />
  </svg>
)

export const Microfono = () => (
  <svg viewBox="0 0 20 20" className="size-4 shrink-0" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" aria-hidden="true">
    <rect x={7} y={2} width={6} height={10} rx={3} fill="currentColor" />
    <path d="M4 9.500a6 6 0 0 0 12 0M10 15.500V18" />
  </svg>
)

export const Candado = ({ className = 'size-5' }: { className?: string }) => (
  <svg viewBox="0 0 20 20" className={`shrink-0 ${className}`} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x={4} y={9} width={12} height={8.5} rx={2.2} />
    <path d="M6.800 9V6.200a3.200 3.200 0 0 1 6.400 0V9" />
  </svg>
)

/** Aro que se va cerrando; completo, lleva la misma marca que las tareas de la rutina. */
export function Aro({ parte }: { parte: number }) {
  if (parte >= 1) return <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-laton text-palisandro"><Marca /></span>
  return (
    <svg viewBox="0 0 32 32" className="size-8 shrink-0 transform-[rotate(-90deg)]" fill="none" strokeWidth={3} aria-hidden="true">
      <circle cx={16} cy={16} r={14.500} stroke="var(--costura)" />
      {parte > 0 && <circle cx={16} cy={16} r={14.500} stroke="var(--laton)" strokeLinecap="round" pathLength={1} strokeDasharray={`${parte} 1`} />}
    </svg>
  )
}

/** Un acorde con su diagrama. Tocarlo lo hace sonar, o hace lo que diga `alTocar`. */
export function Acorde({ cifra, activo = true, marcado = false, suena = false, etiqueta, alTocar, quieto = false }: {
  cifra: string
  /** Apagado mientras suena el otro. */
  activo?: boolean
  marcado?: boolean
  /** El micrófono lo está oyendo. */
  suena?: boolean
  etiqueta?: string
  alTocar?: () => void
  /** Durante el ejercicio no responde al toque. */
  quieto?: boolean
}) {
  const { t } = useTranslation()
  const { corto, largo } = useNombres()
  const { pulsaciones, alPulsar } = usePulsaciones()
  const posicion = posicionDe(cifra)
  const sonar = () => void cargarSonido().then((s) => s.rasguear(posicion, alPulsar)).catch(() => {})

  return (
    <button
      type="button"
      aria-label={etiqueta ? `${etiqueta}: ${largo(cifra)}` : t.entrenador.escuchar(largo(cifra))}
      aria-pressed={alTocar && marcado}
      disabled={quieto}
      onClick={() => { alTocar?.(); sonar() }}
      className={`flex min-w-0 flex-col items-center rounded-2xl pt-2 pb-1 transition-[opacity,background-color] duration-75 disabled:cursor-default ${activo ? '' : 'opacity-35'} ${alTocar && marcado ? 'bg-felpa' : ''}`}
    >
      <span className="relative px-2 pb-1.5">
        <span className={`block font-partitura text-4xl leading-tight font-bold whitespace-nowrap transition-colors duration-75 [@media(max-height:640px)]:text-2xl ${suena ? 'text-afinado' : marcado ? 'text-laton' : ''}`}>{corto(cifra)}</span>
        {marcado && (
          <motion.span
            layoutId="acorde-marcado"
            className={`absolute inset-x-0 bottom-0 h-[3px] rounded-full transition-colors duration-75 ${suena ? 'bg-afinado' : 'bg-laton'}`}
            transition={{ type: 'spring', stiffness: 700, damping: 48 }}
          />
        )}
      </span>
      <span className="mt-1.5 mb-1 text-sm text-polvo [@media(max-height:640px)]:hidden">{largo(cifra)}</span>
      <span className="block w-full [@media(max-height:640px)]:[&>svg]:max-h-32 apaisado:[&>svg]:max-h-[calc(100vh-11rem)]" aria-hidden="true">
        <Diapason posicion={posicion} pulsaciones={pulsaciones} descripcion="" />
      </span>
    </button>
  )
}

export const Enlace = ({ children, ...resto }: { children: ReactNode; onClick: () => void; disabled?: boolean }) => (
  <button type="button" className="min-h-11 self-center rounded-full px-3 text-sm text-polvo underline underline-offset-4 transition-colors hover:text-hueso disabled:opacity-40" {...resto}>
    {children}
  </button>
)
