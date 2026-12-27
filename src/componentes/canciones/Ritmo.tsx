import { useId, type ReactNode } from 'react'
import type { Compas } from '../../datos/compases'
import { useTranslation } from '../../i18n'
import { ajustarCancion, DURACIONES, type Guardada } from '../../lib/cancionero'
import { Interruptor } from '../practica/Interruptor'
import { Selector } from '../Selector'
import { SelectorCompas, Tempo } from '../Tempo'
import { EditorRasgueo } from './Rasgueo'

/** Cuántos compases dura cada acorde. Un compás de tres pulsos no se puede partir por la mitad. */
export function Duracion({ compas, valor, alCambiar }: { compas: Compas; valor: number; alCambiar: (duracion: number) => void }) {
  const { t } = useTranslation()
  const posibles = DURACIONES.filter((d) => d >= 1 || compas.acentos.length % 2 === 0)
  const opciones = posibles.map((d) => ({ clave: String(d), valor: d, contenido: <span className="font-partitura text-xl font-bold">{d < 1 ? '½' : d}</span> }))
  return <Selector etiqueta={t.canciones.duracion} opciones={opciones} valor={Math.max(posibles[0], valor)} alCambiar={alCambiar} className={opciones.length > 2 ? 'grid-cols-3' : 'grid-cols-2'} />
}

function Apartado({ titulo, children }: { titulo: string; children: ReactNode }) {
  const id = useId()
  return (
    <section aria-labelledby={id}>
      <h3 id={id} className="mb-1.5 text-sm text-polvo">{titulo}</h3>
      {children}
    </section>
  )
}

/** El ritmo de la canción. Lo que se cambia aquí se guarda y se exporta con ella. */
export function Ritmo({ guardada, bpm, compas, rasgueo, conAcordes }: { guardada: Guardada; bpm: number; compas: Compas; rasgueo: string; conAcordes: boolean }) {
  const { t } = useTranslation()
  const ajustar = (cambio: Parameters<typeof ajustarCancion>[1]) => ajustarCancion(guardada.id, cambio)
  return (
    <div className="flex flex-col gap-5">
      <div>
        <p className="mb-1 text-center">
          <span className="font-partitura text-5xl leading-none font-bold tabular-nums">{bpm}</span> <span className="text-sm text-polvo">{t.metronomo.unidades[compas.unidad]}</span>
        </p>
        <Tempo bpm={bpm} alCambiar={(n) => ajustar({ bpm: n })} />
      </div>
      <Apartado titulo={t.metronomo.compas}><SelectorCompas valor={compas} alCambiar={(c) => ajustar({ compas: c.nombre })} /></Apartado>
      <Apartado titulo={t.canciones.rasgueo}><EditorRasgueo patron={rasgueo} alCambiar={(p) => ajustar({ rasgueo: p })} /></Apartado>
      {conAcordes && (
        <>
          <Apartado titulo={t.canciones.duracion}><Duracion compas={compas} valor={guardada.duracion} alCambiar={(duracion) => ajustar({ duracion })} /></Apartado>
          <Interruptor etiqueta={t.canciones.alRitmo} detalle={t.canciones.alRitmoDetalle} activo={guardada.alRitmo} alCambiar={(alRitmo) => ajustar({ alRitmo })} />
        </>
      )}
    </div>
  )
}
