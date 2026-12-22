import { memo, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { textoTarea, useTranslation, type Textos } from '../../i18n'
import { aFecha, agruparPorDia, formatearMinutos, minutosDelDia, sumarDias, type Sesion } from '../../lib/practiceStore'
import { TITULO } from './estilos'

const SEMANAS = 12
const COLORES = [0, 1, 2, 3, 4].map((n) => `var(--calor-${n})`)
const ANCHO_AVISO = 220

const nivel = (min: number) => (min <= 0 ? 0 : min < 10 ? 1 : min < 20 ? 2 : min < 40 ? 3 : 4)

/** Qué se practicó, sin repetidos: la tarea o la categoría, con su nota si la hay. */
const resumir = (sesiones: Sesion[], t: Textos) => [
  ...new Set(sesiones.map((s) => {
    const categoria = t.practica.categorias[s.categoria]
    return s.origen === 'rutina' ? textoTarea(t, s.nota) : s.nota ? `${categoria}: ${s.nota}` : categoria
  })),
]

export const MapaCalor = memo(function MapaCalor({ sesiones, hoy }: { sesiones: Sesion[]; hoy: string }) {
  const { t, idioma } = useTranslation()
  const fechaLarga = useMemo(() => new Intl.DateTimeFormat(idioma, { weekday: 'long', day: 'numeric', month: 'long' }), [idioma])
  const marco = useRef<HTMLDivElement>(null)
  const [aviso, setAviso] = useState<{ fecha: string; x: number; y: number } | null>(null)
  const [enfocable, setEnfocable] = useState(hoy)
  const porDia = useMemo(() => agruparPorDia(sesiones), [sesiones])

  const { fechas, meses } = useMemo(() => {
    const lunes = sumarDias(hoy, -((aFecha(hoy).getDay() + 6) % 7))
    const inicio = sumarDias(lunes, -7 * (SEMANAS - 1))
    const fechas = Array.from({ length: SEMANAS * 7 }, (_, i) => sumarDias(inicio, i)).filter((f) => f <= hoy)
    const mesCorto = new Intl.DateTimeFormat(idioma, { month: 'short' })
    const meses: { semana: number; nombre: string }[] = []
    for (let s = 0; s < SEMANAS; s++) {
      const f = fechas[s * 7]
      if (s === 0 || f.slice(0, 7) !== fechas[(s - 1) * 7].slice(0, 7))
        meses.push({ semana: s, nombre: mesCorto.format(aFecha(f)) })
    }
    if (meses[1]?.semana < 2) meses.shift() // no cabe junto al siguiente
    return { fechas, meses }
  }, [hoy, idioma])

  const celda = (fecha: string) => marco.current?.querySelector<HTMLElement>(`[data-fecha="${fecha}"]`)
  const fechaDe = (e: { target: EventTarget }) => (e.target as HTMLElement).dataset.fecha

  const mostrar = (fecha?: string) => {
    const el = fecha && celda(fecha)
    if (!el || !marco.current) return setAviso(null)
    const c = el.getBoundingClientRect()
    const m = marco.current.getBoundingClientRect()
    const x = Math.max(0, Math.min(m.width - ANCHO_AVISO, c.left - m.left + (c.width - ANCHO_AVISO) / 2))
    setAviso({ fecha, x, y: c.top - m.top - 8 })
  }

  const navegar = (e: KeyboardEvent) => {
    if (e.key === 'Escape') return setAviso(null)
    const paso = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1 }[e.key]
    const actual = fechaDe(e)
    if (!paso || !actual) return
    e.preventDefault()
    const destino = sumarDias(actual, paso)
    if (destino < fechas[0] || destino > hoy) return
    setEnfocable(destino)
    celda(destino)?.focus()
  }

  const delDia = aviso ? (porDia.get(aviso.fecha) ?? []) : []
  const resumen = resumir(delDia, t)

  return (
    <section>
      <h2 className={TITULO}>{t.practica.ultimasSemanas}</h2>

      <div ref={marco} className="relative mt-3 grid grid-cols-[auto_1fr] gap-x-2.5 gap-y-1.5">
        <div className="relative col-start-2 h-5 text-sm text-polvo" aria-hidden="true">
          {meses.map((m) => (
            <span key={m.semana} className="absolute top-0" style={{ left: `${(m.semana / SEMANAS) * 100}%` }}>{m.nombre}</span>
          ))}
        </div>
        <div className="col-start-1 grid grid-rows-7 gap-[5px] text-xs text-polvo" aria-hidden="true">
          {t.practica.diasSemana.map((d, i) => <span key={i} className="flex w-3 items-center">{d}</span>)}
        </div>
        <div
          role="group"
          aria-label={t.practica.mapa}
          className="grid grid-flow-col grid-rows-7 gap-[5px]"
          style={{ gridTemplateColumns: `repeat(${SEMANAS}, minmax(0, 1fr))` }}
          onPointerOver={(e) => e.pointerType === 'mouse' && fechaDe(e) && mostrar(fechaDe(e))}
          onPointerLeave={(e) => e.pointerType === 'mouse' && setAviso(null)}
          onClick={(e) => mostrar(fechaDe(e))}
          onFocus={(e) => mostrar(fechaDe(e))}
          onBlur={() => setAviso(null)}
          onKeyDown={navegar}
        >
          {fechas.map((f) => {
            const min = minutosDelDia(porDia.get(f))
            return (
              <button
                key={f}
                type="button"
                data-fecha={f}
                tabIndex={f === enfocable ? 0 : -1}
                aria-label={`${fechaLarga.format(aFecha(f))}: ${min ? formatearMinutos(min, t) : t.practica.sinPractica}`}
                className={`aspect-square rounded-md transition-colors hover:ring-2 hover:ring-hueso ${f === hoy ? 'ring-[1.5px] ring-hueso' : ''}`}
                style={{ backgroundColor: COLORES[nivel(min)] }}
              />
            )
          })}
        </div>

        {aviso && (
          <div
            role="status"
            className="pointer-events-none absolute z-10 rounded-xl bg-hueso px-4 py-2.5 text-sm text-palisandro"
            style={{ left: aviso.x, top: aviso.y, width: ANCHO_AVISO, transform: 'translateY(-100%)' }}
          >
            <p className="first-letter:uppercase">{fechaLarga.format(aFecha(aviso.fecha))}</p>
            <p className="font-semibold">{delDia.length ? formatearMinutos(minutosDelDia(delDia), t) : t.practica.sinPractica}</p>
            {resumen.length > 0 && (
              <ul className="mt-1">
                {resumen.slice(0, 4).map((r) => <li key={r} className="truncate">{r}</li>)}
                {resumen.length > 4 && <li>{t.practica.yMas(resumen.length - 4)}</li>}
              </ul>
            )}
          </div>
        )}
      </div>

      <div className="mt-3 flex items-center justify-end gap-1 text-xs text-polvo">
        <span className="mr-1">{t.practica.menos}</span>
        {COLORES.map((c) => <span key={c} className="size-2.5 rounded-[3px]" style={{ backgroundColor: c }} />)}
        <span className="ml-1">{t.practica.mas}</span>
      </div>
    </section>
  )
})
