import { Capacitor } from '@capacitor/core'
import { useRef, useState } from 'react'
import { idiomaActual, useTranslation } from '../../i18n'
import { CANCIONES_GRATIS, huecos, importarArchivos, useCanciones } from '../../lib/cancionero'
import { useCompra } from '../../lib/compras'
import { Boton } from '../Boton'
import { Flecha } from '../entrenador/piezas'
import { CAMPO } from '../practica/estilos'

/** El selector de Android no conoce estas extensiones y dejaría los archivos en gris: allí se elige entre todos. */
const TIPOS = Capacitor.getPlatform() === 'android' ? undefined : '.cho,.chordpro,.chopro,.crd,.pro,.txt,text/plain'
/** Con menos no hace falta buscar. */
const CON_BUSCADOR = 8

const plano = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

export function Lista({ alAbrir, alEscribir, alBloqueo }: { alAbrir: (id: string) => void; alEscribir: () => void; alBloqueo: () => void }) {
  const { t } = useTranslation()
  const lista = useCanciones()
  const { completo } = useCompra()
  const archivos = useRef<HTMLInputElement>(null)
  const [busca, setBusca] = useState('')
  const [resultado, setResultado] = useState<Omit<Awaited<ReturnType<typeof importarArchivos>>, 'anadidas'> & { anadidas: number } | 'sinEspacio' | null>(null)
  const orden = new Intl.Collator(idiomaActual(), { numeric: true, sensitivity: 'base' })
  const vistas = lista.filter((c) => plano(`${c.titulo} ${c.artista}`).includes(plano(busca.trim()))).sort((a, b) => orden.compare(a.titulo, b.titulo))

  /** Sin hueco, los dos botones explican qué añade la compra. */
  const siCabe = (accion: () => void) => () => (huecos() ? accion() : alBloqueo())
  const importar = async (elegidos: File[]) => {
    if (!elegidos.length) return
    setResultado(null)
    try {
      const { anadidas, sinHueco, ilegibles } = await importarArchivos(elegidos)
      if (anadidas.length === 1 && !sinHueco && !ilegibles) return alAbrir(anadidas[0].id)
      setResultado({ anadidas: anadidas.length, sinHueco, ilegibles })
    } catch {
      setResultado('sinEspacio')
    }
  }

  return (
    <div className="flex grow flex-col gap-5">
      <div className="flex flex-col gap-2">
        <div className="grid grid-cols-2 gap-2">
          <Boton variante="principal" className="min-h-14 !rounded-2xl !px-2" onClick={siCabe(() => archivos.current!.click())}>{t.canciones.importar}</Boton>
          <Boton className="min-h-14 !rounded-2xl !px-2" onClick={siCabe(alEscribir)}>{t.canciones.escribir}</Boton>
        </div>
        <p className="text-sm text-polvo">{t.canciones.formatos}</p>
        <input
          ref={archivos}
          type="file"
          accept={TIPOS}
          multiple
          hidden
          onChange={(e) => {
            void importar([...(e.target.files ?? [])])
            e.target.value = '' // permite volver a elegir el mismo archivo
          }}
        />
      </div>

      {resultado && (
        <div role="status" className="flex flex-col gap-1 rounded-xl border border-costura px-4 py-3 text-sm">
          {resultado === 'sinEspacio' ? <p className="text-alto">{t.canciones.sinEspacio}</p> : (
            <>
              {resultado.anadidas > 0 && <p className="text-afinado">{t.canciones.importadas(resultado.anadidas)}</p>}
              {resultado.ilegibles > 0 && <p className="text-alto">{t.canciones.ilegibles(resultado.ilegibles)}</p>}
              {resultado.sinHueco > 0 && (
                <>
                  <p>{t.canciones.sinHueco(resultado.sinHueco)}</p>
                  <Boton className="mt-2" aria-haspopup="dialog" onClick={alBloqueo}>{t.entrenador.completo.ver}</Boton>
                </>
              )}
            </>
          )}
        </div>
      )}

      {lista.length > CON_BUSCADOR && (
        <input type="search" aria-label={t.canciones.buscar} placeholder={t.canciones.buscar} value={busca} onChange={(e) => setBusca(e.target.value)} className={`${CAMPO} shrink-0`} />
      )}
      {vistas.length ? (
        <ul className="flex flex-col gap-2 apaisado:grid apaisado:grid-cols-2">
          {vistas.map((c) => (
            <li key={c.id}>
              <button type="button" onClick={() => alAbrir(c.id)} className="flex min-h-16 w-full items-center gap-3 rounded-2xl bg-felpa px-4 py-2.5 text-left transition-colors active:bg-felpa-2">
                <span className="min-w-0 grow">
                  <span className="block truncate text-lg leading-snug">{c.titulo}</span>
                  {c.artista && <span className="block truncate text-sm text-polvo">{c.artista}</span>}
                </span>
                <Flecha />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="py-6 text-center text-balance text-polvo">{lista.length ? t.canciones.sinResultados : t.canciones.vacio}</p>
      )}
      {!completo && lista.length > 0 && <p className="text-center text-sm text-polvo">{t.canciones.gratis(Math.min(lista.length, CANCIONES_GRATIS), CANCIONES_GRATIS)}</p>}
    </div>
  )
}
