import { useMemo } from 'react'
import { PAR_GRATIS, PROGRESIONES } from '../../datos/cambios'
import { useTranslation } from '../../i18n'
import { BPM_INICIAL, planDe, type Cambio } from '../../lib/entrenador'
import { aFecha } from '../../lib/practiceStore'
import { Boton } from '../Boton'
import { TITULO } from '../practica/estilos'
import { Aro, Candado, useNombres } from './piezas'

interface Props {
  plan: string[]
  hechos: Set<string>
  cambios: Cambio[]
  completo: boolean
  hoy: string
  alPracticar: (par: string) => void
  alElegir: () => void
  /** Se tocó algo que solo tiene Akogi PRO. */
  alBloqueo: () => void
}

const FILA = 'flex min-h-16 w-full items-center gap-4 rounded-2xl px-4 py-2.5 text-left transition-colors hover:bg-felpa-2 active:bg-felpa-2 apaisado:min-h-12 apaisado:py-1.5'
const LISTA = 'flex flex-col gap-2 apaisado:grid apaisado:grid-cols-2'

/** Lo de hoy y lo demás que se practica. Sin comprar, enseña con candado lo que añade Akogi PRO. */
export function Plan({ plan, hechos, cambios, completo, hoy, alPracticar, alElegir, alBloqueo }: Props) {
  const { t, idioma } = useTranslation()
  const { cambio, hablado } = useNombres()
  const corta = useMemo(() => new Intl.DateTimeFormat(idioma, { day: 'numeric', month: 'long' }), [idioma])
  const pendiente = plan.find((par) => !hechos.has(par))
  const cuantos = plan.filter((par) => hechos.has(par)).length
  const de = (par: string) => cambios.find((c) => c.par === par)
  const otros = completo ? cambios.filter((c) => !plan.includes(c.par)) : []
  const cerrados = completo ? [] : planDe([], hoy).filter((par) => par !== PAR_GRATIS)

  const situacion = (c?: Cambio) =>
    !c ? t.entrenador.nuevo
    : c.ultima === 'mal' ? t.entrenador.costo
    : c.dominado ? t.entrenador.dominado
    : c.mejor ? t.entrenador.marca(c.mejor)
    : t.entrenador.aMedias

  const fila = (par: string, detalle: string, hecho?: boolean) => (
    <li key={par}>
      <button type="button" onClick={() => alPracticar(par)} className={`${FILA} ${hecho ? 'bg-medio' : 'bg-felpa'}`}>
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
  const conCandado = (clave: string, texto: string, leido = texto) => (
    <li key={clave}>
      <button type="button" aria-haspopup="dialog" onClick={alBloqueo} className={`${FILA} border border-costura text-polvo`}>
        <span className="flex size-8 shrink-0 items-center justify-center text-laton"><Candado /></span>
        <span className="sr-only">{t.entrenador.bloqueado}: {leido}</span>
        <span className="min-w-0 grow text-lg leading-tight font-medium" aria-hidden="true">{texto}</span>
      </button>
    </li>
  )

  return (
    <div className="flex grow flex-col gap-8 apaisado:gap-5">
      <section>
        <div className="mb-3 flex items-baseline justify-between gap-4">
          <h3 className={TITULO}>{t.entrenador.hoy}</h3>
          {plan.length > 1 && <p className="text-polvo tabular-nums">{t.entrenador.llevas(cuantos, plan.length)}</p>}
        </div>
        <ul className={LISTA}>{plan.map((par) => fila(par, situacion(de(par)), hechos.has(par)))}</ul>
        {!pendiente && <p className="mt-4 text-center text-polvo">{completo ? t.entrenador.terminado : t.entrenador.terminadoLibre}</p>}
        {completo && <Boton className="mt-3 w-full !rounded-2xl" onClick={alElegir}>{t.entrenador.elegir}</Boton>}
      </section>

      {otros.length > 0 && (
        <section>
          <h3 className={`mb-3 ${TITULO}`}>{t.entrenador.siguientes}</h3>
          <ul className={LISTA}>
            {otros.map((c) => fila(c.par, c.toca > hoy ? t.entrenador.vuelve(corta.format(aFecha(c.toca))) : situacion(c)))}
          </ul>
        </section>
      )}

      {!completo && (
        <section>
          <h3 className="mb-3 text-polvo">{t.entrenador.conPro}</h3>
          <ul className={LISTA}>
            {cerrados.map((par) => conCandado(par, cambio(par), hablado(par)))}
            {conCandado('progresion', cambio(PROGRESIONES[0]), hablado(PROGRESIONES[0]))}
            {conCandado('elegir', t.entrenador.elegir)}
          </ul>
          <Boton className="mt-3 w-full !rounded-2xl" aria-haspopup="dialog" onClick={alBloqueo}>{t.pro.ver}</Boton>
        </section>
      )}

      {/* Siempre al alcance del pulgar, aunque la lista sea larga. */}
      {pendiente && (
        <div className="sticky bottom-0 mt-auto -mb-[max(1.25rem,env(safe-area-inset-bottom))] bg-estuche pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] apaisado:-mb-3 apaisado:pt-2 apaisado:pb-3">
          <Boton variante="principal" className="min-h-14 w-full !rounded-2xl apaisado:min-h-12" onClick={() => alPracticar(pendiente)}>
            {t.entrenador.practicar(cambio(pendiente))}
          </Boton>
        </div>
      )}
    </div>
  )
}
