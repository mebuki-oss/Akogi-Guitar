import { useEffect, useRef, useState, type RefObject } from 'react'
import { cifrasDe, consejoDe } from '../../datos/cambios'
import { useEjercicio } from '../../hooks/useEjercicio'
import { useEscucha } from '../../hooks/useEscucha'
import { useRegistroAutomatico } from '../../hooks/useRegistroAutomatico'
import { useTranslation } from '../../i18n'
import { cambiarAjuste, useAjustesLocales } from '../../lib/ajustesLocales'
import {
  BPM_INICIAL, BPM_MAXIMO, BPM_MINIMO, compasesDe, limitarBpm, notaSegun, porMinuto, PULSOS, resumirEscucha, type Cambio, type Oido,
} from '../../lib/entrenador'
import type { Nota } from '../../lib/practiceStore'
import type { Acento } from '../../datos/compases'
import { Boton } from '../Boton'
import { Interruptor } from '../practica/Interruptor'
import { Pulsos } from '../Pulsos'
import { Compases } from './Compases'
import { Grafica } from './Grafica'
import { Oyendo } from './Oyendo'
import { Acorde, Enlace, Microfono, useNombres } from './piezas'

const ACENTOS: Acento[] = ['fuerte', ...Array<Acento>(PULSOS - 1).fill('debil')]
const NOTAS = ['bien', 'regular', 'mal'] as const

interface Props {
  par: string
  cambio?: Cambio
  /** Lo que hace «atrás» mientras suena: parar, en vez de salir. */
  frenar: RefObject<(() => void) | null>
  /** Con lo que se oyó, si el micrófono estaba encendido y oyó algo. */
  alValorar: (bpm: number, nota: Nota, oido: Oido | null) => void
  alQuitar?: () => void
}

/** Los dos diagramas no se mueven en ningún momento; debajo cambian los controles: preparar, tocar y decir cómo salió. */
export function Practica({ par, cambio, frenar, alValorar, alQuitar }: Props) {
  const { t, idioma } = useTranslation()
  const { corto } = useNombres()
  const cifras = cifrasDe(par)
  const [bpm, setBpm] = useState(cambio?.bpm ?? BPM_INICIAL)
  const [valorando, setValorando] = useState(false)
  const [fallo, setFallo] = useState(false)
  const desde = useRef(Infinity) // las respuestas salen donde estaba «Detener»: un toque que llegaba tarde no debe responder
  const { estado, empezar, parar } = useEjercicio({ bpm, alAcabar: () => { desde.current = performance.now() + 500; setValorando(true) }, alFallar: () => setFallo(true) })
  const quieto = estado.fase === 'quieto'
  const sonando = estado.fase === 'cuenta' || estado.fase === 'tocando' ? estado : null
  const { escuchar } = useAjustesLocales()
  const { estado: micro, error: errorMicro, compases, nivel, suena, encender, apagar } = useEscucha(
    sonando?.fase === 'tocando' ? { n: sonando.compas, esperado: cifras[sonando.acorde], otro: cifras[1 - sonando.acorde] } : null,
  )
  const enMarcha = !quieto || micro !== 'apagado'
  useRegistroAutomatico('Acordes', !quieto)

  // El micrófono se suelta en cuanto acaba el minuto o se detiene.
  useEffect(() => {
    if (!quieto) return apagar
  }, [quieto, apagar])

  const arrancar = async () => {
    setFallo(false)
    if (escuchar) {
      const respuesta = await encender()
      if (respuesta === 'cancelada') return
      if (document.hidden) return apagar() // se fue a otra aplicación mientras se pedía el permiso
      // Si no se pudo, se practica igual y al final se dice por qué.
    }
    void empezar()
  }

  useEffect(() => {
    frenar.current = enMarcha ? () => { parar(); apagar() } : null
    return () => void (frenar.current = null)
  }, [enMarcha, frenar, parar, apagar])

  const total = compasesDe(bpm)
  const ultimoCompas = sonando?.compas === total - 1
  const avisa = sonando?.fase === 'tocando' && sonando.pulso === PULSOS - 1 && !ultimoCompas
  const texto =
    micro === 'pidiendo' ? t.entrenador.escucha.permiso
    : !sonando ? t.entrenador.preparando
    : sonando.fase === 'cuenta' ? t.entrenador.coloca(corto(cifras[0]))
    : avisa ? t.entrenador.cambia(corto(cifras[1 - sonando.acorde]))
    : t.entrenador.toca(corto(cifras[sonando.acorde]))

  const oido = valorando ? resumirEscucha(compases, total) : null
  const propuesta = oido && notaSegun(oido)

  const consejo = consejoDe(par)
  const lista = new Intl.ListFormat(idioma)
  const textoConsejo =
    consejo.tipo === 'quietos' || consejo.tipo === 'deslizan'
      ? t.entrenador.consejos[consejo.tipo](lista.format(consejo.dedos.map((dedo) => t.acordes.dedos[dedo - 1].toLocaleLowerCase(idioma))))
      : t.entrenador.consejos[consejo.tipo]

  return (
    <div className="flex grow flex-col gap-4 apaisado:grid apaisado:grid-cols-[1.1fr_1fr] apaisado:items-center apaisado:gap-x-6">
      <div className="grid grid-cols-2 gap-3 apaisado:self-start">
        {cifras.map((cifra, i) => (
          <Acorde key={cifra} cifra={cifra} quieto={enMarcha} marcado={sonando?.acorde === i} suena={suena && sonando?.acorde === i} activo={!sonando || sonando.acorde === i || (avisa && sonando.acorde !== i)} />
        ))}
      </div>

      <div className="flex grow flex-col">
        {enMarcha ? (
          <div className="flex grow flex-col items-center justify-end gap-5 apaisado:gap-3">
            <p className={`text-center font-partitura font-semibold text-balance ${micro === 'pidiendo' ? 'text-2xl' : 'text-3xl'} ${avisa ? 'text-laton' : ''}`} aria-hidden={micro !== 'pidiendo'}>{texto}</p>
            <Pulsos acentos={ACENTOS} pulso={sonando?.pulso ?? null} />
            <div
              role="progressbar"
              aria-label={t.entrenador.avance}
              aria-valuemin={0}
              aria-valuemax={total}
              aria-valuenow={sonando?.compas ?? 0}
              className="w-full"
            >
              {micro === 'escuchando' ? (
                <>
                  <div className="mb-4 apaisado:mb-3"><Oyendo nivel={nivel} suena={suena && sonando ? cifras[sonando.acorde] : null} mudo={errorMicro === 'mudo'} /></div>
                  <Compases cifras={cifras} compases={compases} total={total} actual={sonando?.fase === 'tocando' ? sonando.compas : undefined} />
                </>
              ) : (
                <div className="h-1.5 overflow-hidden rounded-full bg-felpa-2">
                  <div
                    className="h-full origin-left rounded-full bg-laton transition-transform duration-200"
                    style={{ transform: `scaleX(${sonando?.fase === 'tocando' ? (sonando.compas * PULSOS + sonando.pulso + 1) / (total * PULSOS) : 0})` }}
                  />
                </div>
              )}
            </div>
            <Boton className="min-h-14 w-full !rounded-2xl" onClick={() => { parar(); apagar() }}>{t.entrenador.detener}</Boton>
          </div>
        ) : valorando ? (
          <div className="mt-auto flex flex-col gap-2">
            <h3 ref={(el) => el?.focus()} tabIndex={-1} className="mb-1 text-center font-partitura text-2xl font-semibold outline-none">{t.entrenador.pregunta}</h3>
            {oido ? (
              <div className="mb-3 flex flex-col gap-3 text-center apaisado:mb-1 apaisado:text-sm">
                <p>{t.entrenador.escucha.oidos(oido.bien, oido.total)}. <span className="text-polvo">{t.entrenador.escucha.decide}</span></p>
                {/* En pantallas bajas sobra: ya se vio durante el minuto, y las tres respuestas deben caber. */}
                <div className="[@media(max-height:680px)]:hidden"><Compases cifras={cifras} compases={compases} total={total} /></div>
              </div>
            ) : escuchar && (
              <p className="mb-3 text-center text-sm text-balance text-polvo">{errorMicro ? t.afinador.errores[errorMicro] : t.entrenador.escucha.sinOir}</p>
            )}
            {NOTAS.map((nota) => (
              <button
                key={nota}
                type="button"
                onClick={() => {
                  if (performance.now() < desde.current) return
                  desde.current = Infinity // un doble toque no cuenta dos veces
                  alValorar(bpm, nota, oido)
                }}
                className={`flex min-h-16 items-center gap-3 rounded-2xl border-2 bg-felpa px-5 py-2.5 text-left transition-colors hover:bg-felpa-2 active:bg-felpa-2 apaisado:min-h-12 apaisado:py-1 ${nota === propuesta ? 'border-laton' : 'border-transparent'}`}
              >
                <span className="min-w-0 grow">
                  <span className="block text-lg leading-tight font-semibold">{t.entrenador.notas[nota].titulo}</span>
                  <span className="block text-sm text-polvo">{t.entrenador.notas[nota].detalle}</span>
                </span>
                {nota === propuesta && <span className="flex shrink-0 items-center gap-1.5 text-sm text-laton"><Microfono />{t.entrenador.escucha.propuesta}</span>}
              </button>
            ))}
          </div>
        ) : (
          <div className="flex grow flex-col gap-4 apaisado:gap-2">
            <p className="my-auto text-center text-balance">{textoConsejo}</p>
            <div className="flex items-center justify-between gap-3">
              <Boton aria-label={t.entrenador.bajar} className="size-14 shrink-0 !rounded-full !px-0 !text-2xl" disabled={bpm <= BPM_MINIMO} onClick={() => setBpm((v) => limitarBpm(v - 2))}>−</Boton>
              <p className="text-center" aria-live="polite">
                <span className="font-partitura text-5xl leading-none font-bold tabular-nums apaisado:text-4xl">{bpm}</span> <span className="text-polvo">BPM</span>
                <span className="mt-1 block text-sm text-polvo tabular-nums">{t.entrenador.porMinuto(porMinuto(bpm))}</span>
              </p>
              <Boton aria-label={t.entrenador.subir} className="size-14 shrink-0 !rounded-full !px-0 !text-2xl" disabled={bpm >= BPM_MAXIMO} onClick={() => setBpm((v) => limitarBpm(v + 2))}>+</Boton>
            </div>
            <p className="text-center text-sm text-balance text-polvo">{t.entrenador.instrucciones}</p>
            <Interruptor
              etiqueta={t.entrenador.escucha.opcion}
              detalle={t.entrenador.escucha.detalle}
              activo={escuchar}
              alCambiar={(si) => cambiarAjuste({ escuchar: si })}
            />
            {fallo && <p role="alert" className="text-center text-sm text-alto">{t.entrenador.sinSonido}</p>}
            <Boton variante="principal" className="min-h-14 w-full !rounded-2xl" onClick={() => void arrancar()}>{t.entrenador.empezar}</Boton>
            {cambio && cambio.intentos.length > 1 && <Grafica intentos={cambio.intentos} />}
            {alQuitar && <Enlace onClick={alQuitar}>{t.entrenador.quitar}</Enlace>}
          </div>
        )}
      </div>
    </div>
  )
}
