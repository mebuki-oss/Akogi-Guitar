import type { EstadoMicro } from '../hooks/useAfinador'
import { useTranslation } from '../i18n'
import { Boton } from './Boton'
import { Nivel } from './Nivel'

interface Props {
  estado: EstadoMicro
  /** Nivel de entrada, de 0 a 4. */
  nivel: number
  encender: () => void
  apagar: () => void
}

export function BotonMicrofono({ estado, nivel, encender, apagar }: Props) {
  const { t } = useTranslation()
  const apagado = estado === 'apagado'
  return (
    <Boton
      variante={apagado ? 'principal' : 'secundario'}
      aria-label={t.afinador.microEtiqueta[estado]}
      className="flex items-center gap-2 !rounded-full !px-4"
      onClick={apagado ? encender : apagar}
    >
      {estado === 'escuchando' ? (
        <Nivel nivel={nivel} />
      ) : (
        <svg viewBox="0 0 20 20" className="size-5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" aria-hidden="true">
          <rect x={7} y={2} width={6} height={10} rx={3} fill="currentColor" />
          <path d="M4 9.500a6 6 0 0 0 12 0M10 15.500V18" />
        </svg>
      )}
      {t.afinador.micro[estado]}
    </Boton>
  )
}
