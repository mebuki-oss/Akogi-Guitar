import type { ReactNode } from 'react'
import { PAR_GRATIS } from '../../datos/cambios'
import { useTranslation } from '../../i18n'
import { cambiarAjuste, useAjustesLocales } from '../../lib/ajustesLocales'
import { CANCIONES_GRATIS } from '../../lib/cancionero'
import { useCompra } from '../../lib/compras'
import { useNombres } from '../entrenador/piezas'
import { Interruptor } from '../practica/Interruptor'
import { ICONOS, type Paso } from './pasos'

const Icono = ({ trazo }: { trazo: string }) => (
  <svg viewBox="0 0 24 24" className="size-6 apaisado:size-5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={trazo} />
  </svg>
)
/** El punto de los acordes que se elige aquí mismo. */
const ZURDO = 2
const FICHA = 'flex shrink-0 items-center justify-center rounded-xl bg-felpa text-laton'

/** Un icono, un título y una frase: así se cuenta todo en la bienvenida. */
const Punto = ({ trazo, children }: { trazo: string; children: ReactNode }) => (
  <li className="flex items-center gap-4 apaisado:gap-3">
    <span className={`${FICHA} size-11 apaisado:size-9`}><Icono trazo={trazo} /></span>
    <div className="min-w-0 grow leading-snug">{children}</div>
  </li>
)

/** Las cuatro pestañas que son de todos. */
export function Herramientas() {
  const { t } = useTranslation()
  return (
    <ul className="mt-8 grid grid-cols-4 gap-2 text-xs text-polvo apaisado:mt-4 [@media(max-height:640px)]:mt-5">
      {(['metronomo', 'afinador', 'acordes', 'rutina'] as const).map((id, i) => (
        <li key={id} className="flex min-w-0 flex-col items-center gap-2">
          <span className={`${FICHA} size-12 apaisado:size-10`}><Icono trazo={ICONOS.inicio[i]} /></span>
          {t.pestanas[id]}
        </li>
      ))}
    </ul>
  )
}

export function Puntos({ paso }: { paso: Exclude<Paso, 'inicio'> }) {
  const { t } = useTranslation()
  const { leftHanded } = useAjustesLocales()
  return (
    <ul className="mt-6 flex flex-col gap-4 apaisado:mt-3 apaisado:gap-2 [@media(max-height:640px)]:mt-4 [@media(max-height:640px)]:gap-3">
      {t.bienvenida[paso].puntos.map(({ titulo, texto }, i) => {
        const nombre = <strong className="block font-semibold">{titulo}</strong>
        return (
          <Punto key={titulo} trazo={ICONOS[paso][i]}>
            {paso === 'acordes' && i === ZURDO ? (
              <Interruptor etiqueta={nombre} detalle={texto} activo={leftHanded} alCambiar={(v) => cambiarAjuste({ leftHanded: v })} />
            ) : (
              <>
                {nombre}
                <span className="block text-sm text-pretty text-polvo">{texto}</span>
              </>
            )}
          </Punto>
        )
      })}
    </ul>
  )
}

/** Debajo de los puntos de PRO: dónde probarlo gratis o, si ya se tiene, dónde está. */
export function PieDePro() {
  const { t } = useTranslation()
  const { completo } = useCompra()
  const { cambio } = useNombres()
  return (
    <p className="mt-4 text-sm text-pretty apaisado:mt-2 apaisado:text-xs">
      {completo ? t.pro.donde : t.bienvenida.pro.gratis(cambio(PAR_GRATIS), CANCIONES_GRATIS)}
    </p>
  )
}
