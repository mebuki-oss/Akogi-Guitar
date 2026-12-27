import { useEffect, useRef, useState } from 'react'
import { cargarSonido } from '../audio/carga'
import { BotonMicrofono } from '../componentes/BotonMicrofono'
import { Clavijero } from '../componentes/Clavijero'
import { MedidorTono } from '../componentes/MedidorTono'
import { ModoAfinador, type Modo } from '../componentes/ModoAfinador'
import { AvisoAfinada } from '../componentes/pro/AvisoAfinada'
import { Selector } from '../componentes/Selector'
import { CUERDAS, desviacion, estaAfinada } from '../datos/afinacion'
import { IDS_AFINACION } from '../datos/afinaciones'
import { useTranslation } from '../i18n'
import { useAfinador } from '../hooks/useAfinador'
import { useRegistroAutomatico } from '../hooks/useRegistroAutomatico'
import { usePulsaciones } from '../hooks/usePulsaciones'
import { cambiarAjuste, useAjustesLocales } from '../lib/ajustesLocales'

/** Mientras suena la referencia no se mide: el micrófono oiría al altavoz. */
const PAUSA_REFERENCIA = 2500

export function Afinador({ tapada, alPro }: { tapada: boolean; alPro: () => void }) {
  const { t } = useTranslation()
  const { pulsaciones, alPulsar } = usePulsaciones()
  const { selectedTuning } = useAjustesLocales()
  const { estado, lectura, nivel, error, encender, apagar } = useAfinador()
  useRegistroAutomatico('Afinador', estado === 'escuchando', true)
  const [modo, setModo] = useState<Modo>('auto')
  const [objetivo, setObjetivo] = useState(0)
  const [referencia, setReferencia] = useState(false)
  const pausa = useRef(0)
  useEffect(() => () => clearTimeout(pausa.current), [])
  useEffect(() => { if (tapada) apagar() }, [tapada, apagar]) // el entrenador necesita el micrófono

  const manual = modo === 'manual'
  const medida = referencia ? null : lectura
  const indice = manual ? objetivo : (medida?.indice ?? null)
  const cents = medida && (manual ? desviacion(medida.frecuencia, objetivo) : medida.cents)

  const cambiarModo = (nuevo: Modo) => {
    if (nuevo === 'manual' && medida) setObjetivo(medida.indice)
    setModo(nuevo)
  }
  const tocarClavija = (i: number) => {
    if (manual) setObjetivo(i)
    setReferencia(true)
    clearTimeout(pausa.current)
    pausa.current = window.setTimeout(() => setReferencia(false), PAUSA_REFERENCIA)
    void cargarSonido().then((s) => s.tocarCuerda(i, alPulsar)).catch(() => {})
  }
  const mover = (paso: number) => setObjetivo((i) => (i + paso + CUERDAS.length) % CUERDAS.length)

  const espera =
    estado === 'apagado' ? t.afinador.esperaApagado
    : estado === 'pidiendo' ? t.afinador.esperaPermiso
    : referencia ? t.afinador.esperaReferencia
    : manual ? t.afinador.esperaCuerda(CUERDAS[objetivo].numero)
    : t.afinador.esperaCualquiera

  return (
    <div className="mx-auto flex w-full max-w-[480px] flex-col gap-3 max-sm:-my-4 apaisado:my-0 apaisado:grid apaisado:max-w-[860px] apaisado:grid-cols-[1.15fr_1fr] apaisado:grid-rows-[auto_auto_auto_1fr] apaisado:gap-x-6 apaisado:gap-y-1.5">
      <div className="flex items-center justify-between gap-3">
        <ModoAfinador modo={modo} alCambiar={cambiarModo} />
        <BotonMicrofono estado={estado} nivel={nivel} encender={encender} apagar={apagar} />
      </div>
      <Selector
        etiqueta={t.afinador.afinacion}
        opciones={IDS_AFINACION.map((id) => ({ clave: id, valor: id, contenido: t.afinador.afinaciones[id] }))}
        valor={selectedTuning}
        alCambiar={(id) => cambiarAjuste({ selectedTuning: id })}
        className="grid-cols-3 [&>button]:min-h-11 [&>button]:px-1 [&>button]:text-sm"
      />
      {error && <p role="alert" className="text-sm text-alto">{t.afinador.errores[error]}</p>}
      <MedidorTono indice={indice} cents={cents} frecuencia={medida?.frecuencia ?? null} espera={espera} />
      <Clavijero
        pulsaciones={pulsaciones}
        activa={manual || medida ? indice : null}
        midiendo={cents !== null}
        afinada={cents !== null && estaAfinada(cents)}
        fijada={manual ? objetivo : null}
        alTocar={tocarClavija}
        alMover={mover}
      />
      <AvisoAfinada key={selectedTuning} lectura={medida} alVer={alPro} />
    </div>
  )
}
