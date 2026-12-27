import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { useAcordes } from '../../hooks/useAcordes'
import { usePulso } from '../../hooks/usePulso'
import { useRegistroAutomatico } from '../../hooks/useRegistroAutomatico'
import { useTranslation } from '../../i18n'
import { partesDe } from '../../lib/cancion'
import { ajustarCancion, montar, type Guardada } from '../../lib/cancionero'
import { retenerPantalla } from '../../lib/pantalla'
import { Boton } from '../Boton'
import { PantallaCompleta } from '../PantallaCompleta'
import { Pulsos } from '../Pulsos'
import { Tempo } from '../Tempo'
import { Acorde } from './Acordes'
import { useNombreParte } from './Partes'
import { Rasgueo } from './Rasgueo'
import { Duracion } from './Ritmo'

/** Los acordes de una sección, en bucle y con el metrónomo. El tempo de aquí es para practicar: no cambia el de la canción. */
export function PracticaParte({ guardada, parte, alVolver }: { guardada: Guardada; parte: number; alVolver: () => void }) {
  const { t } = useTranslation()
  const acorde = useAcordes()
  const nombre = useNombreParte()
  const dialogo = useRef<HTMLDialogElement>(null)
  const { cancion, bpm: suyo, compas, pulsos } = useMemo(() => montar(guardada), [guardada])
  const partes = useMemo(() => partesDe(cancion), [cancion])
  const { acordes, ...cual } = partes[parte]
  const [bpm, setBpm] = useState(suyo)
  const { activo, paso, pulso, fallo, alternar } = usePulso({ bpm, acentos: compas.acentos, entrada: compas.acentos.length })
  const indice = paso === null || paso < 0 ? 0 : Math.floor(paso / pulsos) % acordes.length
  const cambia = paso !== null && paso >= 0 && paso % pulsos === pulsos - 1
  useEffect(retenerPantalla, [])
  useRegistroAutomatico('Canción', activo)

  return (
    <PantallaCompleta dialogo={dialogo} cierra={false} seguida alVolver={alVolver} titulo={nombre(cual, partes.length === 1)}>
      <div className="entrar flex grow flex-col gap-5 apaisado:grid apaisado:grid-cols-[1fr_1.2fr] apaisado:gap-x-6 apaisado:gap-y-3" style={{ '--desde': '16px' } as CSSProperties}>
        <div className="grid grid-cols-2 items-stretch gap-3 apaisado:row-span-3 apaisado:self-start">
          <Acorde acorde={acordes[indice]} etiqueta={t.canciones.ahora} className="w-full" />
          <Acorde acorde={acordes[(indice + 1) % acordes.length]} etiqueta={t.canciones.sigue} className={`w-full transition-opacity ${cambia ? '' : 'opacity-50'}`} />
        </div>
        <ol className="flex max-h-32 flex-wrap justify-center gap-1.5 overflow-y-auto apaisado:max-h-16">
          {acordes.map((a, i) => (
            <li key={i} aria-current={paso !== null && i === indice ? 'step' : undefined} className={`rounded-lg px-3 py-1 font-semibold ${paso !== null && i === indice ? 'bg-laton text-palisandro' : 'bg-felpa'}`}>{acorde(a)}</li>
          ))}
        </ol>
        {cancion.rasgueo.trim() && <div className="flex justify-center text-laton"><Rasgueo patron={cancion.rasgueo} /></div>}
        <div className="mt-auto flex flex-col gap-4 apaisado:gap-2">
          <div className="flex flex-col gap-4 apaisado:flex-row apaisado:items-center apaisado:justify-between">
            <Pulsos acentos={compas.acentos} pulso={pulso} />
            <p className="text-center">
              <span className="font-partitura text-5xl leading-none font-bold tabular-nums apaisado:text-3xl">{bpm}</span> <span className="text-sm text-polvo">{t.metronomo.unidades[compas.unidad]}</span>
            </p>
          </div>
          <Tempo bpm={bpm} alCambiar={setBpm} />
          <div className="apaisado:flex apaisado:items-center apaisado:gap-4 apaisado:[&>div]:grow">
            <h3 className="mb-1.5 text-sm text-polvo apaisado:mb-0">{t.canciones.duracion}</h3>
            <Duracion compas={compas} valor={guardada.duracion} alCambiar={(duracion) => ajustarCancion(guardada.id, { duracion })} />
          </div>
          {fallo && <p role="alert" className="text-center text-sm text-alto">{t.entrenador.sinSonido}</p>}
          <Boton variante="principal" className="min-h-14 !rounded-2xl apaisado:min-h-12" onClick={() => void alternar()}>{activo ? t.metronomo.detener : t.metronomo.iniciar}</Boton>
        </div>
      </div>
    </PantallaCompleta>
  )
}
