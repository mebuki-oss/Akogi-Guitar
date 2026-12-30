import { lazy, Suspense, useState, type CSSProperties, type ReactNode } from 'react'
import { useAjustesLocales, cambiarAjuste, A4_MAX, A4_MIN } from '../../lib/ajustesLocales'
import { cambiarIdioma, IDIOMAS, idiomaDelDispositivo, nombreVisible, useTranslation, type Idioma, type Preferencia } from '../../i18n'
import { CREDITO, NOMBRE, POLITICA, VERSION } from '../../lib/app'
import { abrirOnboarding } from '../../lib/onboarding'
import { pantallaDisponible } from '../../lib/pantalla'
import { cambiarMeta, cambiarNombre, cambiarRegistroAutomatico, METAS, type DatosPractica } from '../../lib/practiceStore'
import { vibracionDisponible } from '../../lib/vibracion'
import { Selector } from '../Selector'
import { SelectorTema } from '../SelectorTema'
import { DatosLocales } from './DatosLocales'
import { EliminarCuenta } from './EliminarCuenta'
import { CAMPO } from './estilos'
import { Interruptor } from './Interruptor'
import { Notificaciones } from './Notificaciones'
import { Reportar } from './Reporte'

const PanelDev = __PANEL__ ? lazy(() => import('../../dev/PanelDev')) : null

const nombreDe = (idioma: Idioma) => IDIOMAS.find((i) => i.id === idioma)!.nombre
const OPCIONES = METAS.map((m) => ({ clave: String(m), valor: m, contenido: m }))

const Seccion = ({ titulo, children }: { titulo: string; children: ReactNode }) => (
  <section className="flex flex-col gap-5 border-t border-costura py-6 first:border-0 first:pt-0 last:pb-2">
    <h3 className="font-partitura text-xl font-semibold text-laton">{titulo}</h3>
    {children}
  </section>
)

export function Ajustes({ datos }: { datos: DatosPractica }) {
  const { t, idioma, preferencia } = useTranslation()
  const { notacion, a4, pantallaEncendida, vibracion, leftHanded } = useAjustesLocales()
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
        <div>
          <p className="mb-2 text-polvo">{t.ajustes.idioma}</p>
          <Selector<Preferencia>
            etiqueta={t.ajustes.idioma}
            opciones={[
              { clave: 'auto', valor: 'auto', contenido: `${t.ajustes.automatico} · ${nombreDe(idiomaDelDispositivo())}` },
              ...IDIOMAS.map(({ id, nombre }) => ({ clave: id, valor: id, contenido: <span lang={id}>{nombre}</span> })),
            ]}
            valor={preferencia}
            alCambiar={cambiarIdioma}
            className="grid-cols-2 [&>button]:bg-medio [&>button:first-child]:col-span-2"
          />
        </div>
        {pantallaDisponible && (
          <Interruptor
            etiqueta={t.ajustes.pantalla}
            detalle={t.ajustes.pantallaDetalle}
            activo={pantallaEncendida}
            alCambiar={(v) => cambiarAjuste({ pantallaEncendida: v })}
          />
        )}
      </Seccion>

      <Seccion titulo={t.ajustes.practica}>
        <div>
          <p className="mb-2 text-polvo">{t.ajustes.meta}</p>
          <Selector
            etiqueta={t.ajustes.meta}
            opciones={OPCIONES}
            valor={datos.meta}
            alCambiar={cambiarMeta}
            className="grid-cols-5 [&>button]:bg-medio"
          />
          <p className="mt-2 text-sm text-pretty text-polvo">{t.ajustes.metaDetalle}</p>
        </div>
        <Interruptor
          etiqueta={t.ajustes.registro}
          detalle={t.ajustes.registroDetalle}
          activo={datos.registroAutomatico}
          alCambiar={cambiarRegistroAutomatico}
        />
      </Seccion>

      <Seccion titulo={t.ajustes.notificaciones}>
        <Notificaciones />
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
            className="grid-cols-2 [&>button]:bg-medio"
          />
        </div>
        <Interruptor
          etiqueta={t.ajustes.zurdo}
          detalle={t.ajustes.zurdoDetalle}
          activo={leftHanded}
          alCambiar={(v) => cambiarAjuste({ leftHanded: v })}
        />
        <div>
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
          <p className="text-sm text-pretty text-polvo">{t.ajustes.referenciaDetalle}</p>
        </div>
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
        <EliminarCuenta />
      </Seccion>

      <Seccion titulo={t.ajustes.ayuda}>
        <button
          type="button"
          onClick={abrirOnboarding}
          className="min-h-11 self-start text-sm text-polvo underline underline-offset-4 transition-colors hover:text-hueso"
        >
          {t.bienvenida.repetir}
        </button>
        <p className="text-pretty text-polvo">{t.ajustes.privacidad}</p>
        <Reportar />
      </Seccion>

      {PanelDev && (
        <Seccion titulo="Panel de desarrollo">
          <Suspense>
            <PanelDev datos={datos} />
          </Suspense>
        </Seccion>
      )}

      <footer className="border-t border-costura pt-5 pb-2 text-center text-sm text-polvo">
        <p className="font-semibold text-hueso">{NOMBRE}</p>
        <p>{t.ajustes.version(VERSION)}</p>
        <a href={`${POLITICA}#${idioma}`} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center underline underline-offset-4 transition-colors hover:text-hueso">
          {t.ajustes.politica}
        </a>
        <p className="text-xs" lang="en">{CREDITO}</p>
      </footer>
    </div>
  )
}
