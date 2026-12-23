import { useState, type CSSProperties, type ReactNode } from 'react'
import { useAjustesLocales, cambiarAjuste, A4_MAX, A4_MIN } from '../../lib/ajustesLocales'
import { cambiarIdioma, IDIOMAS, nombreVisible, useTranslation, type Preferencia } from '../../i18n'
import { CREDITO, NOMBRE, VERSION } from '../../lib/app'
import { abrirOnboarding } from '../../lib/onboarding'
import { pantallaDisponible } from '../../lib/pantalla'
import { cambiarMeta, cambiarNombre, cambiarRegistroAutomatico, METAS, type DatosPractica } from '../../lib/practiceStore'
import { vibracionDisponible } from '../../lib/vibracion'
import { Selector } from '../Selector'
import { SelectorTema } from '../SelectorTema'
import { DatosLocales } from './DatosLocales'
import { CAMPO } from './estilos'
import { Interruptor } from './Interruptor'

const OPCIONES = METAS.map((m) => ({ clave: String(m), valor: m, contenido: m }))

const Seccion = ({ titulo, children }: { titulo: string; children: ReactNode }) => (
  <section className="flex flex-col gap-5 border-t border-costura py-6 first:border-0 first:pt-0 last:pb-2">
    <h3 className="font-partitura text-xl font-semibold text-laton">{titulo}</h3>
    {children}
  </section>
)

export function Ajustes({ datos }: { datos: DatosPractica }) {
  const { t, preferencia } = useTranslation()
  const { notacion, a4, pantallaEncendida, vibracion } = useAjustesLocales()
  const [borrador, setBorrador] = useState<string | null>(null) // null: no se está escribiendo
  const relleno = { '--relleno': `${((a4 - A4_MIN) / (A4_MAX - A4_MIN)) * 100}%` } as CSSProperties

  return (
    <div>
      <Seccion titulo={t.ajustes.general}>
        <label>
          <span className="mb-2 block text-polvo">{t.ajustes.nombre}</span>
          <input
            className={CAMPO}
            value={borrador ?? nombreVisible(t, datos.nombre)}
            maxLength={24}
            autoComplete="off"
            spellCheck={false}
            onChange={(e) => { setBorrador(e.target.value); cambiarNombre(e.target.value) }}
            onBlur={() => setBorrador(null)}
          />
        </label>
        <SelectorTema />
        <label>
          <span className="mb-2 block text-polvo">{t.ajustes.idioma}</span>
          <span className="relative block">
            <select
              className={`${CAMPO} cursor-pointer appearance-none pr-11`}
              value={preferencia}
              onChange={(e) => cambiarIdioma(e.target.value as Preferencia)}
            >
              <option value="auto">{t.ajustes.automatico}</option>
              {IDIOMAS.map(({ id, nombre }) => <option key={id} value={id} lang={id}>{nombre}</option>)}
            </select>
            <svg viewBox="0 0 20 20" className="pointer-events-none absolute top-1/2 right-4 size-4 -translate-y-1/2 text-polvo" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 7L10 13L16 7" />
            </svg>
          </span>
        </label>
        <button
          type="button"
          onClick={abrirOnboarding}
          className="min-h-11 self-start text-sm text-polvo underline underline-offset-4 transition-colors hover:text-hueso"
        >
          {t.bienvenida.repetir}
        </button>
      </Seccion>

      <Seccion titulo={t.ajustes.practica}>
        <div>
          <p className="mb-2 text-polvo">{t.ajustes.meta}</p>
          <Selector
            etiqueta={t.ajustes.meta}
            opciones={OPCIONES}
            valor={datos.meta}
            alCambiar={cambiarMeta}
            className="grid-cols-5 [&>button]:bg-estuche/50"
          />
        </div>
        <Interruptor
          etiqueta={t.ajustes.registro}
          detalle={t.ajustes.registroDetalle}
          activo={datos.registroAutomatico}
          alCambiar={cambiarRegistroAutomatico}
        />
        {pantallaDisponible && (
          <Interruptor
            etiqueta={t.ajustes.pantalla}
            detalle={t.ajustes.pantallaDetalle}
            activo={pantallaEncendida}
            alCambiar={(v) => cambiarAjuste({ pantallaEncendida: v })}
          />
        )}
      </Seccion>

      <Seccion titulo={t.ajustes.audio}>
        <div>
          <p className="mb-2 text-polvo">{t.ajustes.notacion}</p>
          <Selector
            etiqueta={t.ajustes.notacion}
            opciones={[
              { clave: 'cifrado', valor: 'cifrado' as const, contenido: 'C D E' },
              { clave: 'solfeo', valor: 'solfeo' as const, contenido: `${t.notas.C} ${t.notas.D} ${t.notas.E}` },
            ]}
            valor={notacion}
            alCambiar={(v) => cambiarAjuste({ notacion: v })}
            className="grid-cols-2 [&>button]:bg-estuche/50"
          />
        </div>
        <label>
          <span className="flex justify-between gap-4">
            <span className="text-polvo">{t.ajustes.referencia}</span>
            <span className="shrink-0 font-semibold tabular-nums">{a4} Hz</span>
          </span>
          <input
            type="range"
            className="deslizador"
            style={relleno}
            min={A4_MIN}
            max={A4_MAX}
            value={a4}
            aria-valuetext={`${a4} Hz`}
            onChange={(e) => cambiarAjuste({ a4: e.target.valueAsNumber })}
          />
        </label>
        {vibracionDisponible && (
          <Interruptor
            etiqueta={t.ajustes.vibracion}
            detalle={t.ajustes.vibracionDetalle}
            activo={vibracion}
            alCambiar={(v) => cambiarAjuste({ vibracion: v })}
          />
        )}
      </Seccion>

      <Seccion titulo={t.ajustes.datos}>
        <DatosLocales />
      </Seccion>

      <footer className="border-t border-costura pt-5 pb-2 text-center text-sm text-polvo">
        <p className="font-semibold text-hueso">{NOMBRE}</p>
        <p>{t.ajustes.version(VERSION)}</p>
        <p className="mt-2 text-xs" lang="en">{CREDITO}</p>
      </footer>
    </div>
  )
}
