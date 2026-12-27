import { useTranslation } from '../../i18n'
import { RASGUEO_MAX } from '../../lib/cancion'
import { Boton } from '../Boton'

const GOLPES = ['D', 'U', 'x', '-'] as const
type Golpe = (typeof GOLPES)[number]
const TRAZOS: Record<Golpe, string> = { D: 'M8 2V18M3 13L8 18L13 13', U: 'M8 18V2M3 7L8 2L13 7', x: 'M4 6L12 14M12 6L4 14', '-': 'M4 10H12' }

const Dibujo = ({ golpe, className }: { golpe: Golpe; className: string }) => (
  <svg viewBox="0 0 16 20" className={className} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={TRAZOS[golpe]} />
  </svg>
)

/** El patrón dibujado: flechas abajo y arriba, aspa para apagado y raya para silencio. */
export function Rasgueo({ patron }: { patron: string }) {
  const { t } = useTranslation()
  const golpes = [...patron].filter((g) => g !== ' ') as Golpe[]
  return (
    <span role="img" aria-label={golpes.map((g) => t.canciones.golpes[g]).join(', ')} className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
      {patron.trim().split(' ').map((grupo, i) => (
        <span key={i} className="flex gap-0.5">
          {([...grupo] as Golpe[]).map((g, j) => <Dibujo key={j} golpe={g} className={`h-5 w-4 ${g === 'D' || g === 'U' ? '' : 'text-polvo'}`} />)}
        </span>
      ))}
    </span>
  )
}

export function EditorRasgueo({ patron, alCambiar }: { patron: string; alCambiar: (patron: string) => void }) {
  const { t } = useTranslation()
  return (
    <div role="group" aria-label={t.canciones.rasgueo}>
      <div className="mb-2 flex min-h-12 items-center rounded-xl border border-costura px-4 py-2.5">
        {patron.trim() ? <Rasgueo patron={patron} /> : <span className="text-sm text-polvo">{t.canciones.sinRasgueo}</span>}
      </div>
      <div className="grid grid-cols-5 gap-1.5">
        {GOLPES.map((g) => (
          <Boton key={g} aria-label={t.canciones.golpes[g]} className="flex items-center justify-center !px-0" disabled={patron.length >= RASGUEO_MAX} onClick={() => alCambiar(patron + g)}>
            <Dibujo golpe={g} className="h-5 w-4" />
          </Boton>
        ))}
        <Boton aria-label={t.canciones.quitarGolpe} className="flex items-center justify-center !px-0" disabled={!patron} onClick={() => alCambiar(patron.slice(0, -1).trimEnd())}>
          <svg viewBox="0 0 24 20" className="h-5 w-6" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M8 3H21V17H8L2 10ZM11.500 7L17 13M17 7L11.500 13" />
          </svg>
        </Boton>
      </div>
    </div>
  )
}
