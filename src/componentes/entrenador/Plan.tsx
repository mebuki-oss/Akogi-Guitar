import { useMemo } from 'react'
import { useTranslation } from '../../i18n'
import { BPM_INICIAL, type Cambio } from '../../lib/entrenador'
import { aFecha } from '../../lib/practiceStore'
import { Boton } from '../Boton'
import { TITULO } from '../practica/estilos'
import { Aro, useNombres } from './piezas'

interface Props {
  plan: string[]
  hechos: Set<string>
  cambios: Cambio[]
  hoy: string
  alPracticar: (par: string) => void
  alElegir: () => void
}

const FILA = 'flex min-h-16 w-full items-center gap-4 rounded-2xl px-4 py-2.5 text-left transition-colors hover:bg-felpa-2 active:bg-felpa-2 apaisado:min-h-12 apaisado:py-1.5'
const LISTA = 'flex flex-col gap-2 apaisado:grid apaisado:grid-cols-2'

/** Lo de hoy y lo demás que se practica. */
export function Plan({ plan, hechos, cambios, hoy, alPracticar, alElegir }: Props) {
  const { t, idioma } = useTranslation()
  const { cambio, hablado } = useNombres()
  const corta = useMemo(() => new Intl.DateTimeFormat(idioma, { day: 'numeric', month: 'long' }), [idioma])
  const pendiente = plan.find((par) => !hechos.has(par))
  const cuantos = plan.filter((par) => hechos.has(par)).length
  const de = (par: string) => cambios.find((c) => c.par === par)
  const otros = cambios.filter((c) => !plan.includes(c.par))

  const situacion = (c?: Cambio) =>
    !c ? t.entrenador.nuevo
    : c.ultima === 'mal' ? t.entrenador.costo
    : c.dominado ? t.entrenador.dominado
    : c.mejor ? t.entrenador.marca(c.mejor)
    : t.entrenador.aMedias

  const fila = (par: string, detalle: string, hecho?: boolean) => (
    <li key={par}>
      <button type="button" aria-haspopup="dialog" onClick={() => alPracticar(par)} className={`${FILA} ${hecho ? 'bg-medio' : 'bg-felpa'}`}>
        {hecho !== undefined && <><Aro parte={hecho ? 1 : 0} />{hecho && <span className="sr-only">{t.entrenador.hecho}.</span>}</>}
        <span className="min-w-0 grow">
          <span className={`block text-xl leading-tight font-semibold ${hecho ? 'text-polvo' : ''}`} aria-hidden="true">{cambio(par)}</span>
          <span className="sr-only">{hablado(par)}. </span>
          <span className="block text-sm text-polvo">{detalle}</span>
        </span>
        <span className="shrink-0 text-sm text-polvo tabular-nums">{t.entrenador.bpm(de(par)?.bpm ?? BPM_INICIAL)}</span>
      </button>
    </li>
  )

  return (
    <div className="flex grow flex-col gap-8 apaisado:gap-5">
      <section>
        <div className="mb-3 flex items-baseline justify-between gap-4">
          <h2 className={TITULO}>{t.entrenador.hoy}</h2>
          <p className="text-polvo tabular-nums">{t.entrenador.llevas(cuantos, plan.length)}</p>
        </div>
        {/* Con el teléfono girado, «Elegir» ocupa el hueco que dejan tres cambios en dos columnas. */}
        <ul className={LISTA}>
          {plan.map((par) => fila(par, situacion(de(par)), hechos.has(par)))}
          <li><Boton className="size-full !rounded-2xl" aria-haspopup="dialog" onClick={alElegir}>{t.entrenador.elegir}</Boton></li>
        </ul>
        {!pendiente && <p className="mt-4 text-center text-polvo">{t.entrenador.terminado}</p>}
      </section>

      {otros.length > 0 && (
        <section>
          <h2 className={`mb-3 ${TITULO}`}>{t.entrenador.siguientes}</h2>
          <ul className={LISTA}>
            {otros.map((c) => fila(c.par, c.toca > hoy ? t.entrenador.vuelve(corta.format(aFecha(c.toca))) : situacion(c)))}
          </ul>
        </section>
      )}

      {/* Siempre al alcance del pulgar, aunque la lista sea larga. */}
      {pendiente && (
        <div className="sticky bottom-0 -mt-5 bg-estuche pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] apaisado:-mt-3 apaisado:pt-2 apaisado:pb-3">
          <Boton variante="principal" aria-haspopup="dialog" className="min-h-14 w-full !rounded-2xl apaisado:min-h-12" onClick={() => alPracticar(pendiente)}>
            {t.entrenador.practicar(cambio(pendiente))}
          </Boton>
        </div>
      )}
    </div>
  )
}
