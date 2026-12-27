import { cargarSonido } from '../../audio/carga'
import { formaDe } from '../../datos/formas'
import { useAcordes } from '../../hooks/useAcordes'
import { usePulsaciones } from '../../hooks/usePulsaciones'
import { useTranslation } from '../../i18n'
import { Diapason } from '../Diapason'

const CAJA = 'flex shrink-0 flex-col items-center rounded-2xl bg-felpa px-1 pt-2 pb-1'

/** Un diagrama que suena al tocarlo; si no hay postura, solo el nombre. */
export function Acorde({ acorde, etiqueta, className = 'w-28 apaisado:w-24' }: { acorde: string; etiqueta?: string; className?: string }) {
  const { t } = useTranslation()
  const nombre = useAcordes()(acorde)
  const { pulsaciones, alPulsar } = usePulsaciones()
  const posicion = formaDe(acorde)
  const titulo = (
    <>
      {etiqueta && <span className="text-sm text-polvo">{etiqueta}</span>}
      <span className="max-w-full truncate px-1 font-partitura text-xl leading-tight font-bold">{nombre}</span>
    </>
  )
  if (!posicion) return <div className={`${CAJA} justify-center ${className}`}>{titulo}</div>
  return (
    <button
      type="button"
      aria-label={`${etiqueta ? `${etiqueta}: ` : ''}${t.entrenador.escuchar(nombre)}`}
      onClick={() => void cargarSonido().then((s) => s.rasguear(posicion, alPulsar)).catch(() => {})}
      className={`${CAJA} transition-colors active:bg-felpa-2 ${className}`}
    >
      {titulo}
      <span className="mt-1 block w-full" aria-hidden="true"><Diapason posicion={posicion} pulsaciones={pulsaciones} descripcion="" /></span>
    </button>
  )
}

/** Los diagramas de la canción en una fila que se desliza. Tocar uno lo hace sonar. */
export function Acordes({ acordes }: { acordes: string[] }) {
  const { t } = useTranslation()
  return (
    <ul aria-label={t.canciones.acordes} className="-mx-5 mb-5 flex gap-2 overflow-x-auto px-5 [scrollbar-width:none]">
      {acordes.map((a) => <li key={a} className="flex shrink-0"><Acorde acorde={a} /></li>)}
    </ul>
  )
}
