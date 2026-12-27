import { useTranslation } from '../../i18n'
import { Nivel } from '../Nivel'
import { Marca, useNombres } from './piezas'

/** Lo que el micrófono oye ahora mismo: si llega la guitarra y si ya suena el acorde que toca. */
export function Oyendo({ nivel, suena, mudo }: {
  /** De 0 a 4. */
  nivel: number
  /** El acorde que ya se reconoce en este compás. */
  suena: string | null
  /** Está abierto, pero no llega nada. */
  mudo: boolean
}) {
  const { t } = useTranslation()
  const { corto } = useNombres()
  if (mudo) return <p role="alert" className="text-center text-sm text-balance text-alto">{t.afinador.errores.mudo}</p>
  return (
    <div className="flex min-h-12 items-center gap-3 rounded-2xl bg-felpa px-4 apaisado:min-h-10">
      <Nivel nivel={nivel} className="size-6" />
      <p className={`min-w-0 grow truncate text-lg transition-colors duration-100 ${suena ? 'font-semibold text-afinado' : nivel ? '' : 'text-polvo'}`}>
        {suena ? t.entrenador.escucha.suena(corto(suena)) : nivel ? t.entrenador.escucha.oye : t.entrenador.escucha.activa}
      </p>
      {suena && <span className="shrink-0 text-afinado"><Marca /></span>}
    </div>
  )
}
