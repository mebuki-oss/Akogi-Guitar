import { motion } from 'motion/react'
import { useEffect, useEffectEvent, useRef, useState, type RefObject } from 'react'
import { cifrasDe, consejoDe } from '../../datos/cambios'
import { useEjercicio } from '../../hooks/useEjercicio'
import { useEscucha } from '../../hooks/useEscucha'
import { useRegistroAutomatico } from '../../hooks/useRegistroAutomatico'
import { useTranslation } from '../../i18n'
import { cambiarAjuste, SUBIDAS, useAjustesLocales } from '../../lib/ajustesLocales'
import {
  BPM_INICIAL, BPM_MAXIMO, BPM_MINIMO, compasesDe, limitarBpm, notaSegun, porMinuto, PULSOS, resumirEscucha, type Cambio, type Oido,
} from '../../lib/entrenador'
import type { Nota } from '../../lib/practiceStore'
import type { Acento } from '../../datos/compases'
import { Boton } from '../Boton'
import { Interruptor } from '../practica/Interruptor'
import { Pulsos } from '../Pulsos'
import { Selector } from '../Selector'
import { Compases } from './Compases'
import { Grafica } from './Grafica'
import { Oyendo } from './Oyendo'
import { Cadena, Candado, Enlace, Marca, Microfono, useNombres } from './piezas'

const ACENTOS: Acento[] = ['fuerte', ...Array<Acento>(PULSOS - 1).fill('debil')]
const NOTAS = ['bien', 'regular', 'mal'] as const
/** Siempre al alcance del pulgar, aunque no quepa todo. */
const FIJO = 'sticky bottom-0 -mt-2 w-full bg-estuche pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] apaisado:mt-0 apaisado:pt-1 apaisado:pb-2'

interface Props {
  par: string
  cambio?: Cambio
  /** Con Akogi PRO, el tempo puede subir solo. */
  completo: boolean
  alBloqueo: () => void
  /** Lo que hace «atrás» mientras suena: parar, en vez de salir. */
  frenar: RefObject<(() => void) | null>
  /** Con lo que se oyó, si el micrófono estaba encendido y oyó algo. Devuelve si toca seguir aquí, `salto` BPM más rápido. */
  alValorar: (bpm: number, nota: Nota, oido: Oido | null, salto?: number) => boolean
  alQuitar?: () => void
}

/**
 * Los dos diagramas no se mueven en ningún momento; debajo cambian los controles: preparar, tocar y decir cómo salió.
 * Con la subida automática, tras un minuto limpio empieza otro más rápido; si el micrófono lo oyó bien, sin tocar nada.
 */
export function Practica({ par, cambio, completo, alBloqueo, frenar, alValorar, alQuitar }: Props) {
  const { t, idioma } = useTranslation()
  const { corto } = useNombres()
  const cifras = cifrasDe(par)
  const cuantos = cifras.length
  const [bpm, setBpm] = useState(cambio?.bpm ?? BPM_INICIAL)
  const [valorando, setValorando] = useState(false)
  const [subio, setSubio] = useState(false) // este minuto empezó solo, más rápido que el anterior
  const [mirando, setMirando] = useState(0) // antes de empezar, el acorde de la progresión que se enseña
  const [fallo, setFallo] = useState(false)
  const desde = useRef(Infinity) // las respuestas salen donde estaba «Detener»: un toque que llegaba tarde no debe responder
  const { estado, empezar, parar } = useEjercicio({ bpm, cuantos, alAcabar: () => { desde.current = performance.now() + 500; setValorando(true) }, alFallar: () => setFallo(true) })
  const quieto = estado.fase === 'quieto'
  const sonando = estado.fase === 'cuenta' || estado.fase === 'tocando' ? estado : null
  const siguiente = sonando ? cifras[(sonando.acorde + 1) % cuantos] : cifras[0]
  const { escuchar, speedTrainerStep } = useAjustesLocales()
  const salto = completo ? speedTrainerStep : 0
  const { estado: micro, error: errorMicro, compases, nivel, suena, encender, apagar } = useEscucha(
    sonando?.fase === 'tocando' ? { n: sonando.compas, esperado: cifras[sonando.acorde], otro: cifras[(sonando.acorde + cuantos - 1) % cuantos] } : null,
  )
  const enMarcha = !quieto || micro !== 'apagado'
  useRegistroAutomatico('Acordes', !quieto)

  // El micrófono se suelta en cuanto acaba el minuto o se detiene.
  useEffect(() => {
    if (!quieto) return apagar
  }, [quieto, apagar])

  const arrancar = async (tempo = bpm) => {
    setFallo(false)
    setSubio(tempo !== bpm)
    if (escuchar) {
      const respuesta = await encender()
      if (respuesta === 'cancelada') return
      if (document.hidden) return apagar() // se fue a otra aplicación mientras se pedía el permiso
      // Si no se pudo, se practica igual y al final se dice por qué.
    }
    void empezar(tempo)
  }

  useEffect(() => {
    frenar.current = enMarcha ? () => { parar(); apagar() } : null
    return () => void (frenar.current = null)
  }, [enMarcha, frenar, parar, apagar])

  const total = compasesDe(bpm, cuantos)
  const ultimoCompas = sonando?.compas === total - 1
  const avisa = sonando?.fase === 'tocando' && sonando.pulso === PULSOS - 1 && !ultimoCompas
  const recien = subio && !(sonando?.fase === 'tocando' && sonando.compas > 0) // la subida se anuncia hasta el segundo acorde
  const texto =
    micro === 'pidiendo' && !subio ? t.entrenador.escucha.permiso
    : !sonando ? t.entrenador.preparando
    : sonando.fase === 'cuenta' ? t.entrenador.coloca(corto(cifras[0]))
    : avisa ? t.entrenador.cambia(corto(siguiente))
    : t.entrenador.toca(corto(cifras[sonando.acorde]))

  const oido = valorando && escuchar ? resumirEscucha(compases, total, cuantos) : null
  const propuesta = oido && notaSegun(oido)
  const responder = (nota: Exclude<Nota, 'fuera'>) => {
    desde.current = Infinity // un doble toque no cuenta dos veces
    if (!alValorar(bpm, nota, oido, nota === 'bien' && salto ? salto : undefined)) return
    const nuevo = limitarBpm(bpm + salto)
    setBpm(nuevo)
    setValorando(false)
    void arrancar(nuevo)
  }
  // Un minuto que el micrófono oyó limpio no necesita respuesta: las manos siguen en la guitarra.
  const subeSolo = salto > 0 && propuesta === 'bien'
  const subir = useEffectEvent(() => responder('bien'))
  useEffect(() => {
    if (subeSolo) subir()
  }, [subeSolo])

  const consejo = consejoDe(par)
  const lista = new Intl.ListFormat(idioma)
  const textoConsejo =
    consejo.tipo === 'quietos' || consejo.tipo === 'deslizan'
      ? t.entrenador.consejos[consejo.tipo](lista.format(consejo.dedos.map((dedo) => t.acordes.dedos[dedo - 1].toLocaleLowerCase(idioma))))
      : t.entrenador.consejos[consejo.tipo]

  return (
    <div className="flex grow flex-col gap-4 apaisado:grid apaisado:grid-cols-[1.1fr_1fr] apaisado:items-center apaisado:gap-x-6">
      <div className="apaisado:self-start">
        <Cadena
          cifras={cifras}
          paso={sonando?.compas ?? (enMarcha ? 0 : mirando)}
          marcado={sonando !== null || (cuantos > 2 && !enMarcha)}
          activo={(actual) => !sonando || actual || avisa}
          suena={suena}
          quieto={enMarcha}
          alTocar={cuantos > 2 ? setMirando : undefined}
        />
      </div>

      <div className="flex grow flex-col">
        {enMarcha || subeSolo ? (
          <div className={`flex grow flex-col items-center justify-end ${cuantos > 2 ? 'gap-3' : 'gap-5'} apaisado:gap-3`}>
            <p className={`text-center font-partitura font-semibold text-balance ${micro === 'pidiendo' ? 'text-2xl' : 'text-3xl'} ${avisa ? 'text-laton' : ''}`} aria-hidden={micro !== 'pidiendo'}>{texto}</p>
            {salto > 0 && (
              <p role="status" className="-my-2 flex h-6 items-center text-sm tabular-nums apaisado:-my-1">
                {recien ? (
                  <motion.span key={bpm} className="flex items-center gap-1.5 font-semibold text-afinado" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
                    <Marca />{t.entrenador.subes(bpm)}
                  </motion.span>
                ) : <span className="text-polvo">{t.entrenador.bpm(bpm)}</span>}
              </p>
            )}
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
            <div className={FIJO}>
              <Boton className="min-h-14 w-full !rounded-2xl apaisado:min-h-12" onClick={() => { parar(); apagar() }}>{t.entrenador.detener}</Boton>
            </div>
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
                onClick={() => performance.now() >= desde.current && responder(nota)}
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
          <div className="flex grow flex-col gap-3 apaisado:gap-2">
            <p className="my-auto text-center text-balance">{textoConsejo}</p>
            <div className="flex items-center justify-between gap-3">
              <Boton aria-label={t.entrenador.bajar} className="size-14 shrink-0 !rounded-full !px-0 !text-2xl" disabled={bpm <= BPM_MINIMO} onClick={() => setBpm((v) => limitarBpm(v - 2))}>−</Boton>
              <p className="text-center" aria-live="polite">
                <span className="font-partitura text-5xl leading-none font-bold tabular-nums apaisado:text-4xl">{bpm}</span> <span className="text-polvo">BPM</span>
                <span className="mt-1 block text-sm text-polvo tabular-nums">{t.entrenador.porMinuto(porMinuto(bpm))}</span>
              </p>
              <Boton aria-label={t.entrenador.subir} className="size-14 shrink-0 !rounded-full !px-0 !text-2xl" disabled={bpm >= BPM_MAXIMO} onClick={() => setBpm((v) => limitarBpm(v + 2))}>+</Boton>
            </div>
            {cuantos === 2 && <p className="text-center text-sm text-balance text-polvo">{t.entrenador.instrucciones}</p>}
            <Interruptor
              etiqueta={t.entrenador.escucha.opcion}
              detalle={t.entrenador.escucha.detalle}
              activo={escuchar}
              alCambiar={(si) => cambiarAjuste({ escuchar: si })}
            />
            {completo ? (
              <div className="flex items-center justify-between gap-4">
                <span>
                  {t.entrenador.subida.opcion}
                  <span className="block text-sm text-polvo">{t.entrenador.subida.detalle}</span>
                </span>
                <Selector
                  etiqueta={t.entrenador.subida.opcion}
                  opciones={SUBIDAS.map((n) => ({ clave: String(n), valor: n, contenido: n ? <>+{n}<span className="sr-only"> BPM</span></> : t.entrenador.subida.no }))}
                  valor={speedTrainerStep}
                  alCambiar={(n) => cambiarAjuste({ speedTrainerStep: n })}
                  className="shrink-0 grid-cols-3 !gap-0.5 rounded-lg bg-felpa [&>button]:min-h-11 [&>button]:min-w-11"
                />
              </div>
            ) : (
              <button type="button" aria-haspopup="dialog" onClick={alBloqueo} className="flex min-h-11 items-center justify-between gap-4 text-left">
                <span>
                  <span className="sr-only">{t.entrenador.bloqueado}: </span>{t.entrenador.subida.opcion}
                  <span className="block text-sm text-polvo">{t.entrenador.subida.detalle}</span>
                </span>
                <span className="flex w-12 shrink-0 justify-center text-laton"><Candado /></span>
              </button>
            )}
            {fallo && <p role="alert" className="text-center text-sm text-alto">{t.entrenador.sinSonido}</p>}
            <div className={FIJO}>
              <Boton variante="principal" className="min-h-14 w-full !rounded-2xl apaisado:min-h-12" onClick={() => void arrancar()}>{t.entrenador.empezar}</Boton>
            </div>
            {cambio && cambio.intentos.length > 1 && <Grafica intentos={cambio.intentos} />}
            {alQuitar && <Enlace onClick={alQuitar}>{t.entrenador.quitar}</Enlace>}
          </div>
        )}
      </div>
    </div>
  )
}
