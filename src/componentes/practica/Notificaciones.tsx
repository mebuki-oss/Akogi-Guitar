import type { ReactNode } from 'react'
import { useTranslation } from '../../i18n'
import { acotarRacha, cambiarAjuste, useAjustesLocales } from '../../lib/ajustesLocales'
import { abrirEnAndroid, avisosDisponibles, cambiarAvisos, permitirAvisos, useProblemasAvisos } from '../../lib/avisos'
import { Boton } from '../Boton'
import { Selector } from '../Selector'
import { CAMPO } from './estilos'
import { Interruptor } from './Interruptor'

/** De lunes a domingo, con los números de Android (1 = domingo). El 5 de enero de 2026 fue lunes. */
const SEMANA = [2, 3, 4, 5, 6, 7, 1].map((dia, n) => ({ dia, fecha: new Date(2026, 0, 5 + n) }))

function Hora({ valor, alCambiar }: { valor: string; alCambiar: (hora: string) => void }) {
  const { t } = useTranslation()
  return (
    <label className="flex items-center justify-between gap-4">
      <span className="text-polvo">{t.ajustes.recordatorioHora}</span>
      <input type="time" className={`${CAMPO} !w-auto tabular-nums`} value={valor} onChange={(e) => e.target.value && alCambiar(e.target.value)} />
    </label>
  )
}

function Dias({ valor }: { valor: number[] }) {
  const { t, idioma } = useTranslation()
  const nombre = (fecha: Date, weekday: 'narrow' | 'long') => new Intl.DateTimeFormat(idioma, { weekday }).format(fecha)
  const alternar = (dia: number) => {
    const dias = valor.includes(dia) ? valor.filter((d) => d !== dia) : [...valor, dia].sort((a, b) => a - b)
    if (dias.length) cambiarAjuste({ diasRecordatorio: dias }) // sin ningún día no habría recordatorio: para eso está su interruptor
  }
  return (
    <div role="group" aria-label={t.ajustes.recordatorioDias} className="grid grid-cols-7 gap-1.5">
      {SEMANA.map(({ dia, fecha }) => (
        <button
          key={dia}
          type="button"
          aria-pressed={valor.includes(dia)}
          aria-label={nombre(fecha, 'long')}
          onClick={() => alternar(dia)}
          className={`min-h-11 rounded-lg font-medium uppercase transition-colors ${valor.includes(dia) ? 'bg-hueso text-palisandro' : 'bg-medio text-polvo hover:bg-felpa hover:text-hueso'}`}
        >
          {nombre(fecha, 'narrow')}
        </button>
      ))}
    </div>
  )
}

function Fila({ etiqueta, detalle, boton, alPulsar }: { etiqueta: ReactNode; detalle?: string; boton: string; alPulsar: () => void }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <p>
        {etiqueta}
        {detalle && <span className="block text-sm text-polvo">{detalle}</span>}
      </p>
      <Boton className="shrink-0 !px-4 text-sm" onClick={alPulsar}>{boton}</Boton>
    </div>
  )
}

export function Notificaciones() {
  const { t } = useTranslation()
  const { avisos, recordatorio, modoRecordatorio, horaRecordatorio, diasRecordatorio, avisoRacha, horaRacha, avisoVuelta, avisoResumen } = useAjustesLocales()
  const { bloqueado, bateria } = useProblemasAvisos()

  return (
    <>
      <Interruptor
        etiqueta={t.ajustes.avisos}
        detalle={avisosDisponibles ? t.ajustes.avisosDetalle : t.ajustes.avisosWeb}
        activo={avisos}
        alCambiar={(v) => void cambiarAvisos(v)}
      />
      {avisos && (
        <>
          {bloqueado && (
            <div role="alert">
              <Fila etiqueta={<span className="text-alto">{t.ajustes.avisosBloqueados}</span>} boton={t.ajustes.permitir} alPulsar={() => void permitirAvisos()} />
            </div>
          )}
          <Interruptor
            etiqueta={t.ajustes.recordatorio}
            detalle={t.ajustes.recordatorioDetalle}
            activo={recordatorio}
            alCambiar={(v) => cambiarAjuste({ recordatorio: v })}
          />
          {recordatorio && (
            <>
              <div>
                <p className="mb-2 text-polvo">{t.ajustes.recordatorioModo}</p>
                <Selector
                  etiqueta={t.ajustes.recordatorioModo}
                  opciones={[
                    { clave: 'fija', valor: 'fija' as const, contenido: t.ajustes.modoFija },
                    { clave: 'inteligente', valor: 'inteligente' as const, contenido: t.ajustes.modoInteligente },
                  ]}
                  valor={modoRecordatorio}
                  alCambiar={(v) => cambiarAjuste({ modoRecordatorio: v })}
                  className="grid-cols-2 [&>button]:bg-medio"
                />
              </div>
              {modoRecordatorio === 'fija'
                ? <Hora valor={horaRecordatorio} alCambiar={(h) => cambiarAjuste({ horaRecordatorio: h })} />
                : <p className="text-sm text-polvo">{t.ajustes.modoInteligenteDetalle}</p>}
              <Dias valor={diasRecordatorio} />
            </>
          )}
          <Interruptor
            etiqueta={t.ajustes.avisoRacha}
            detalle={t.ajustes.avisoRachaDetalle}
            activo={avisoRacha}
            alCambiar={(v) => cambiarAjuste({ avisoRacha: v })}
          />
          {avisoRacha && <Hora valor={horaRacha} alCambiar={(h) => cambiarAjuste({ horaRacha: acotarRacha(h) })} />}
          <Interruptor
            etiqueta={t.ajustes.avisoVuelta}
            detalle={t.ajustes.avisoVueltaDetalle}
            activo={avisoVuelta}
            alCambiar={(v) => cambiarAjuste({ avisoVuelta: v })}
          />
          <Interruptor
            etiqueta={t.ajustes.avisoResumen}
            detalle={t.ajustes.avisoResumenDetalle}
            activo={avisoResumen}
            alCambiar={(v) => cambiarAjuste({ avisoResumen: v })}
          />
          {bateria && <Fila etiqueta={t.ajustes.bateria} detalle={t.ajustes.bateriaDetalle} boton={t.ajustes.abrir} alPulsar={() => abrirEnAndroid('ficha')} />}
          {avisosDisponibles && <Fila etiqueta={t.ajustes.sonido} detalle={t.ajustes.sonidoDetalle} boton={t.ajustes.abrir} alPulsar={() => abrirEnAndroid('notificaciones')} />}
        </>
      )}
    </>
  )
}
