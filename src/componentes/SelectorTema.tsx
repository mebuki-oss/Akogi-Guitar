import { useSyncExternalStore } from 'react'
import { useTranslation } from '../i18n'
import { cambiarTema, suscribirTema, temaActual, TEMAS } from '../lib/tema'

export function SelectorTema() {
  const { t } = useTranslation()
  const tema = useSyncExternalStore(suscribirTema, temaActual)

  return (
    <div>
      <p className="mb-2 text-polvo">{t.ajustes.tema}</p>
      <div role="group" aria-label={t.ajustes.tema} className="grid grid-cols-5 gap-1.5">
        {TEMAS.map((id) => (
          <button
            key={id}
            type="button"
            aria-label={`${t.ajustes.temas[id].nombre}: ${t.ajustes.temas[id].detalle}`}
            aria-pressed={id === tema}
            onClick={() => cambiarTema(id)}
            className={`flex min-h-18 flex-col items-center justify-center gap-1.5 rounded-lg border text-[clamp(12px,3.9vw,14px)] font-medium transition-colors ${id === tema ? 'border-laton bg-medio' : 'border-transparent text-polvo hover:bg-medio hover:text-hueso'}`}
          >
            {/* La muestra toma los colores de su propio tema. */}
            <span data-theme={id} className="flex size-8 items-center justify-center rounded-full border border-costura bg-estuche">
              <span className="size-3.5 rounded-full bg-laton" />
              <span className="-ml-1 size-2.5 rounded-full bg-laton-2" />
            </span>
            {t.ajustes.temas[id].nombre}
          </button>
        ))}
      </div>
      <p className="mt-2 text-sm text-polvo">{t.ajustes.temas[tema].detalle}</p>
    </div>
  )
}
