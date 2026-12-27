import { useAcordes } from '../../hooks/useAcordes'
import { useTranslation } from '../../i18n'
import type { Parte } from '../../lib/cancion'

export function useNombreParte() {
  const { t } = useTranslation()
  return ({ clase, texto }: Pick<Parte, 'clase' | 'texto'>, sola = false) =>
    texto || t.canciones.secciones[clase] || clase || (sola ? t.canciones.entera : t.canciones.inicio)
}

/** La progresión de cada sección. Tocar una lleva a practicarla. */
export function Partes({ partes, alPracticar }: { partes: Parte[]; alPracticar: (parte: number) => void }) {
  const { t } = useTranslation()
  const acorde = useAcordes()
  const nombre = useNombreParte()
  return (
    <section className="mb-5">
      <h3 className="mb-1.5 text-sm text-polvo">{t.canciones.partes}</h3>
      <ul className="-mx-5 flex gap-2 overflow-x-auto px-5 [scrollbar-width:none]">
        {partes.map((p, i) => (
          <li key={i} className="max-w-64 shrink-0">
            <button type="button" onClick={() => alPracticar(i)} className="min-h-14 w-full rounded-2xl bg-felpa px-4 py-2 text-left leading-snug transition-colors active:bg-felpa-2">
              <span className="block truncate text-sm">{nombre(p, partes.length === 1)}</span>
              <span className="block truncate font-semibold text-laton">{p.acordes.map(acorde).join(' – ')}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
