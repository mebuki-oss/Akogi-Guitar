import type { CSSProperties } from 'react'
import { Boton } from '../componentes/Boton'
import { Pendulo } from '../componentes/Pendulo'
import { Pulsos } from '../componentes/Pulsos'
import { Selector } from '../componentes/Selector'
import { BPM_MAX, BPM_MIN, COMPASES, nombreTempo } from '../datos/compases'
import { useTranslation } from '../i18n'
import { useBarraEspaciadora } from '../hooks/useBarraEspaciadora'
import { useMetronomo } from '../hooks/useMetronomo'
import { useRegistroAutomatico } from '../hooks/useRegistroAutomatico'

const OPCIONES = COMPASES.map((c) => ({
  clave: c.nombre,
  valor: c,
  contenido: <span className="font-partitura text-xl font-bold">{c.nombre}</span>,
}))

export function Metronomo() {
  const { t } = useTranslation()
  const { bpm, compas, activo, pulso, alternar, cambiarBpm, cambiarCompas, marcarToque } = useMetronomo()
  useBarraEspaciadora(alternar)
  useRegistroAutomatico('Metrónomo', activo)
  const relleno = { '--relleno': `${((bpm - BPM_MIN) / (BPM_MAX - BPM_MIN)) * 100}%` } as CSSProperties

  return (
    <div className="grid items-center gap-8 md:grid-cols-2 md:gap-16 apaisado:grid-cols-[1fr_1fr_2.2fr] apaisado:gap-x-5 apaisado:gap-y-2.5">
      <div className="mx-auto w-full max-w-[250px] sm:max-w-[320px] md:max-w-none apaisado:contents">
        <div className="apaisado:row-span-2 apaisado:[&>svg]:max-h-[calc(100dvh-8rem)]">
          <Pendulo bpm={bpm} activo={activo} pulso={pulso} />
        </div>
        <div className="mt-5 apaisado:col-start-1 apaisado:row-start-3 apaisado:mt-0 apaisado:[&>div]:gap-2 apaisado:[&_span]:shrink-0">
          <Pulsos acentos={compas.acentos} pulso={pulso} />
        </div>
      </div>

      <div className="flex flex-col gap-7 apaisado:contents">
        <div className="apaisado:col-start-2 apaisado:row-span-2 apaisado:row-start-1 apaisado:text-center">
          <p className="font-partitura text-[clamp(6rem,16vw,10.5rem)] leading-[0.85] font-bold tabular-nums apaisado:text-[clamp(3.5rem,11vw,6rem)]">{bpm}</p>
          <p className="mt-4 text-lg text-polvo apaisado:mt-3 apaisado:text-sm">
            <span className="text-hueso">{nombreTempo(bpm / compas.pulsosPorTiempo)}</span>, {t.metronomo.unidades[compas.unidad]}
          </p>
        </div>

        <div className="flex items-center gap-4 apaisado:col-start-3 apaisado:row-start-1">
          <Boton aria-label={t.metronomo.bajar} className="w-12 shrink-0 !px-0 !text-2xl" disabled={bpm <= BPM_MIN} onClick={() => cambiarBpm((v) => v - 1)}>
            −
          </Boton>
          <input
            type="range"
            aria-label={t.metronomo.tempo}
            className="deslizador"
            style={relleno}
            min={BPM_MIN}
            max={BPM_MAX}
            value={bpm}
            onChange={(e) => cambiarBpm(e.target.valueAsNumber)}
          />
          <Boton aria-label={t.metronomo.subir} className="w-12 shrink-0 !px-0 !text-2xl" disabled={bpm >= BPM_MAX} onClick={() => cambiarBpm((v) => v + 1)}>
            +
          </Boton>
        </div>

        <Selector etiqueta={t.metronomo.compas} opciones={OPCIONES} valor={compas} alCambiar={cambiarCompas} className="grid-cols-4 apaisado:col-start-3 apaisado:row-start-2 apaisado:[&>button]:min-h-11" />

        <div className="grid grid-cols-2 gap-3 apaisado:col-start-3 apaisado:row-start-3 apaisado:[&>button]:min-h-12">
          <Boton variante="principal" className="min-h-14" aria-pressed={activo} onClick={alternar}>
            {activo ? t.metronomo.detener : t.metronomo.iniciar}
          </Boton>
          <Boton className="min-h-14" onPointerDown={marcarToque} onKeyDown={(e) => e.key === 'Enter' && !e.repeat && marcarToque()}>
            {t.metronomo.marcar}
          </Boton>
        </div>
        <p className="text-polvo apaisado:hidden">
          {t.metronomo.ayuda}
        </p>
      </div>
    </div>
  )
}
