import { useEffect, useMemo, useState, type FormEvent, type RefObject } from 'react'
import { useTranslation } from '../../i18n'
import { leerCancion } from '../../lib/cancion'
import { anadirCanciones, cambiarCancion, TEXTO_MAX, type Guardada } from '../../lib/cancionero'
import { Boton } from '../Boton'
import { CAMPO } from '../practica/estilos'
import { Hoja } from '../practica/Hoja'

/** Pegar, escribir o corregir una canción. Si el texto trae el título o el artista, no hace falta ponerlos. */
export function Editor({ guardada, frenar, alGuardar, alSalir }: {
  guardada?: Guardada
  /** Con cambios sin guardar, «atrás» pregunta antes de salir. */
  frenar: RefObject<(() => void) | null>
  alGuardar: (id: string) => void
  alSalir: () => void
}) {
  const { t } = useTranslation()
  const [titulo, setTitulo] = useState(guardada?.titulo ?? '')
  const [artista, setArtista] = useState(guardada?.artista ?? '')
  const [texto, setTexto] = useState(guardada?.texto ?? '')
  const [saliendo, setSaliendo] = useState(false)
  const [lleno, setLleno] = useState(false)
  const leida = useMemo(() => leerCancion(texto), [texto])
  const cambiada = titulo !== (guardada?.titulo ?? '') || artista !== (guardada?.artista ?? '') || texto !== (guardada?.texto ?? '')

  useEffect(() => {
    frenar.current = cambiada ? () => setSaliendo(true) : null
    return () => void (frenar.current = null)
  }, [cambiada, frenar])

  const guardar = (e: FormEvent) => {
    e.preventDefault()
    if (!texto.trim()) return
    const cancion = { titulo: titulo.trim() || leida.titulo || t.canciones.sinTitulo, artista: artista.trim() || leida.artista, texto }
    try {
      if (guardada) cambiarCancion(guardada.id, cancion)
      const id = guardada?.id ?? anadirCanciones([cancion])[0]?.id
      if (id) alGuardar(id)
    } catch {
      setLleno(true)
    }
  }

  return (
    <form onSubmit={guardar} className="flex grow flex-col gap-3">
      <div className="grid grid-cols-2 gap-2">
        <input className={CAMPO} aria-label={t.canciones.nombre} placeholder={leida.titulo || t.canciones.nombre} maxLength={120} value={titulo} onChange={(e) => setTitulo(e.target.value)} />
        <input className={CAMPO} aria-label={t.canciones.artista} placeholder={leida.artista || t.canciones.artista} maxLength={120} value={artista} onChange={(e) => setArtista(e.target.value)} />
      </div>
      <textarea
        className={`${CAMPO} min-h-72 grow resize-none overflow-x-auto py-3 font-mono !text-sm leading-relaxed whitespace-pre apaisado:min-h-40`}
        aria-label={t.canciones.texto}
        placeholder={t.canciones.ejemplo}
        spellCheck={false}
        autoCapitalize="sentences"
        maxLength={TEXTO_MAX}
        value={texto}
        onChange={(e) => { setTexto(e.target.value); setLleno(false) }}
      />
      {lleno && <p role="alert" className="text-sm text-alto">{t.canciones.sinEspacio}</p>}
      <Boton type="submit" variante="principal" disabled={!texto.trim()} className="min-h-14 shrink-0 !rounded-2xl">{t.canciones.guardar}</Boton>

      <Hoja titulo={guardada ? t.canciones.editar : t.canciones.nueva} abierta={saliendo} alCerrar={() => setSaliendo(false)}>
        <p className="mb-4">{t.canciones.descartar}</p>
        <div className="flex flex-col gap-2">
          <Boton variante="principal" onClick={() => setSaliendo(false)}>{t.canciones.seguir}</Boton>
          <Boton className="!text-alto" onClick={alSalir}>{t.canciones.salir}</Boton>
        </div>
      </Hoja>
    </form>
  )
}
