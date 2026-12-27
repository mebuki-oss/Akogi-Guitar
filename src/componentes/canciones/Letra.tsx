import { useAcordes } from '../../hooks/useAcordes'
import { useTranslation } from '../../i18n'
import { palabras, type Linea, type Trozo } from '../../lib/cancion'

/** Lo que ocupa un acorde sobre la letra, descontando la que puede tapar sin chocar con el siguiente. */
const ancho = (nombre: string, resto: number) => `${Math.max(0, nombre.length * 1.3 + 1 - resto) / 2}em`

function Renglon({ trozos }: { trozos: Trozo[] }) {
  const nombre = useAcordes()
  const conLetra = trozos.some((t) => t.letra.trim())
  return (
    <p className={`flex flex-wrap items-end ${trozos.some((t) => t.acorde) ? 'mt-1.5' : ''}`}>
      {palabras(trozos).map((palabra, i) => (
        <span key={i} className="flex max-w-full items-end [overflow-wrap:anywhere] whitespace-pre-wrap">
          {palabra.map(({ acorde, letra, resto }, j) => (
            <span key={j} className="flex flex-col">
              {acorde && <span className="font-semibold whitespace-nowrap text-laton" style={conLetra ? { width: ancho(nombre(acorde), resto) } : { paddingRight: '1rem' }}>{nombre(acorde)}</span>}
              {conLetra && <span>{letra || '\u200b'}</span>}
            </span>
          ))}
        </span>
      ))}
    </p>
  )
}

/** La letra con los acordes encima de cada palabra. */
export function Letra({ lineas }: { lineas: Linea[] }) {
  const { t } = useTranslation()
  return (
    <div className="text-lg leading-snug">
      {lineas.map((l, i) => {
        if (l.tipo === 'letra') return <Renglon key={i} trozos={l.trozos} />
        if (l.tipo === 'vacia') return <div key={i} className="h-4" />
        if (l.tipo === 'seccion') return <h3 key={i} className="pt-3 text-base font-semibold text-polvo first:pt-0">{l.texto || (t.canciones.secciones[l.clase] ?? l.clase)}</h3>
        if (l.tipo === 'comentario') return <p key={i} className="text-base text-polvo italic">{l.texto}</p>
        if (lineas[i - 1]?.tipo === 'tablatura') return null
        const fin = lineas.findIndex((otra, n) => n > i && otra.tipo !== 'tablatura')
        const bloque = lineas.slice(i, fin < 0 ? undefined : fin)
        return <pre key={i} className="my-2 overflow-x-auto rounded-xl bg-felpa p-3 text-xs leading-normal">{bloque.map((b) => 'texto' in b && b.texto).join('\n')}</pre>
      })}
    </div>
  )
}
