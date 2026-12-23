import { AnimatePresence, motion } from 'motion/react'
import { useRef, useState, type FormEvent } from 'react'
import { textoTarea, useTranslation } from '../../i18n'
import {
  alternarTarea, anadirTarea, borrarTarea, MINUTOS_MAX, tareasHechas, type DatosPractica, type Tarea,
} from '../../lib/practiceStore'
import { Boton } from '../Boton'
import { BotonBorrar } from './BotonBorrar'
import { CAMPO, TITULO } from './estilos'

function Tarjeta({ tarea, hecha, editando }: { tarea: Tarea; hecha: boolean; editando: boolean }) {
  const { t } = useTranslation()
  const texto = textoTarea(t, tarea.texto)
  return (
    <div className={`flex items-center rounded-2xl transition-colors ${hecha ? 'bg-felpa/50' : 'bg-felpa'}`}>
      <label className="flex min-h-16 min-w-0 grow cursor-pointer items-center gap-4 px-4 py-3 apaisado:min-h-12 apaisado:py-2">
        <input type="checkbox" className="peer sr-only" checked={hecha} onChange={() => alternarTarea(tarea)} />
        <motion.span
          className={`flex size-8 shrink-0 items-center justify-center rounded-full border-2 outline-offset-2 transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-foco ${hecha ? 'border-laton bg-laton' : 'border-costura'}`}
          initial={false}
          animate={{ scale: hecha ? [0.8, 1.15, 1] : 1 }}
          transition={{ duration: 0.2 }}
        >
          <svg viewBox="0 0 20 20" className="size-5" aria-hidden="true">
            <motion.path
              d="M4.500 10.500L8.500 14.500L15.500 6"
              fill="none"
              stroke="var(--palisandro)"
              strokeWidth={2.6}
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={false}
              animate={{ pathLength: hecha ? 1 : 0, opacity: hecha ? 1 : 0 }}
              transition={{ pathLength: { duration: 0.16, delay: hecha ? 0.04 : 0 }, opacity: { duration: 0.05 } }}
            />
          </svg>
        </motion.span>
        <span className={`min-w-0 grow text-lg leading-snug break-words transition-colors ${hecha ? 'text-polvo' : ''}`}>{texto}</span>
        <span className="shrink-0 text-sm text-polvo tabular-nums">{t.minutos(tarea.minutos)}</span>
      </label>
      {editando && <BotonBorrar etiqueta={t.practica.eliminar(texto)} alBorrar={() => borrarTarea(tarea.id)} />}
    </div>
  )
}

function NuevaTarea() {
  const { t } = useTranslation()
  const [texto, setTexto] = useState('')
  const [minutos, setMinutos] = useState('5')
  const anadida = useRef('') // un doble toque llega antes de que el campo se vacíe

  const enviar = (e: FormEvent) => {
    e.preventDefault()
    if (!texto.trim() || anadida.current === texto) return
    anadida.current = texto
    anadirTarea(texto, Number(minutos))
    setTexto('')
  }

  return (
    <form onSubmit={enviar} className="grid grid-cols-[1fr_5.5rem] gap-2 p-1">
      <input autoFocus className={CAMPO} aria-label={t.practica.nuevaTarea} placeholder={t.practica.nuevaTarea} maxLength={60} value={texto} onChange={(e) => { anadida.current = ''; setTexto(e.target.value) }} />
      <span className="relative block">
        <input
          type="number"
          inputMode="numeric"
          required
          min={1}
          max={MINUTOS_MAX}
          aria-label={t.practica.minutosTarea}
          value={minutos}
          onChange={(e) => setMinutos(e.target.value)}
          className={`${CAMPO} pr-11 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none`}
        />
        <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-polvo">{t.unidadMinutos}</span>
      </span>
      <Boton type="submit" disabled={!texto.trim()} className="col-span-2 !rounded-xl">{t.practica.anadirTarea}</Boton>
    </form>
  )
}

export function Rutina({ datos, hoy }: { datos: DatosPractica; hoy: string }) {
  const { t } = useTranslation()
  const { rutina, sesiones } = datos
  const hechas = tareasHechas(sesiones, hoy)
  const [editando, setEditando] = useState(false)

  return (
    <section>
      <div className="flex items-center justify-between gap-4">
        <h2 className={TITULO}>{t.practica.rutina}</h2>
        <button
          type="button"
          aria-expanded={editando}
          onClick={() => setEditando((v) => !v)}
          className="-mr-3 min-h-11 rounded-full px-3 font-medium text-laton transition-colors hover:bg-felpa"
        >
          {editando ? t.practica.listo : t.practica.anadir}
        </button>
      </div>

      <AnimatePresence initial={false}>
        {editando && (
          <motion.div
            className="-mx-1 overflow-hidden"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.14 }}
          >
            <NuevaTarea />
          </motion.div>
        )}
      </AnimatePresence>

      <ul className="mt-1">
        <AnimatePresence initial={false}>
          {rutina.map((tarea) => (
            <motion.li
              key={tarea.id}
              className="overflow-hidden"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.14 }}
            >
              <div className="py-1.5 apaisado:py-1">
                <Tarjeta tarea={tarea} hecha={hechas.has(tarea.id)} editando={editando} />
              </div>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
      {!rutina.length && <p className="mt-2 text-polvo">{t.practica.rutinaVacia}</p>}
    </section>
  )
}
