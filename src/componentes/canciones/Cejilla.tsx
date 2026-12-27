import { cejillasPara } from '../../datos/formas'
import { useAcordes } from '../../hooks/useAcordes'
import { useTranslation } from '../../i18n'
import { moverTono, nombreTono, type Tono } from '../../lib/acordeTexto'

/** Elegir el traste de la cejilla: cada uno dice con qué acordes se toca y cuántos quedan fáciles. */
export function Cejilla({ tono, suenan, valor, alCambiar }: { tono: Tono; suenan: string[]; valor: number; alCambiar: (cejilla: number) => void }) {
  const { t } = useTranslation()
  const nombre = useAcordes()
  return (
    <div>
      <p className="mb-4 text-sm text-polvo">{t.canciones.cejillaDetalle}</p>
      <div role="group" aria-label={t.canciones.cejilla} className="flex flex-col gap-1.5">
        {cejillasPara(suenan).map(({ cejilla, faciles, recomendada }) => (
          <button
            key={cejilla}
            type="button"
            aria-pressed={cejilla === valor}
            onClick={() => alCambiar(cejilla)}
            className={`flex min-h-14 items-center gap-3 rounded-xl border px-4 py-2 text-left transition-colors ${cejilla === valor ? 'border-laton bg-felpa-2' : 'border-costura hover:bg-felpa-2'}`}
          >
            <span className="grow">
              <span className="block font-medium">{cejilla ? t.canciones.traste(cejilla) : t.canciones.sinCejilla}</span>
              <span className="block text-sm text-polvo">{t.canciones.formas(nombre(nombreTono(moverTono(tono, -cejilla))))} · {t.canciones.abiertos(faciles, suenan.length)}</span>
            </span>
            {recomendada && <span className="shrink-0 text-sm font-semibold text-laton">{t.canciones.recomendada}</span>}
          </button>
        ))}
      </div>
    </div>
  )
}
