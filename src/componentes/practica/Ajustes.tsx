import { useState } from 'react'
import { cambiarIdioma, IDIOMAS, nombreVisible, useTranslation, type Preferencia } from '../../i18n'
import { cambiarMeta, cambiarNombre, cambiarRegistroAutomatico, METAS, type DatosPractica } from '../../lib/practiceStore'
import { Selector } from '../Selector'
import { SelectorTema } from '../SelectorTema'
import { CAMPO, TITULO } from './estilos'

const OPCIONES = METAS.map((m) => ({ clave: String(m), valor: m, contenido: m }))

export function Ajustes({ datos }: { datos: DatosPractica }) {
  const { t, preferencia } = useTranslation()
  const [borrador, setBorrador] = useState<string | null>(null) // null: sin tocar

  return (
    <section className="flex flex-col gap-6">
      <h2 className={TITULO}>{t.ajustes.titulo}</h2>
      <label>
        <span className="mb-2 block text-polvo">{t.ajustes.nombre}</span>
        <input
          className={CAMPO}
          value={borrador ?? nombreVisible(t, datos.nombre)}
          maxLength={24}
          autoComplete="off"
          spellCheck={false}
          onChange={(e) => { setBorrador(e.target.value); cambiarNombre(e.target.value) }}
        />
      </label>
      <div>
        <p className="mb-2 text-polvo">{t.ajustes.meta}</p>
        <Selector
          etiqueta={t.ajustes.meta}
          opciones={OPCIONES}
          valor={datos.meta}
          alCambiar={cambiarMeta}
          className="grid-cols-5 [&>button]:bg-felpa"
        />
      </div>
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
      <label className="flex cursor-pointer items-center justify-between gap-4">
        <span>
          {t.ajustes.registro}
          <span className="block text-sm text-polvo">{t.ajustes.registroDetalle}</span>
        </span>
        <input
          type="checkbox"
          role="switch"
          className="peer sr-only"
          checked={datos.registroAutomatico}
          onChange={(e) => cambiarRegistroAutomatico(e.target.checked)}
        />
        <span
          aria-hidden="true"
          className={`flex h-7 w-12 shrink-0 rounded-full p-1 outline-offset-2 transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-foco ${datos.registroAutomatico ? 'bg-laton' : 'bg-costura'}`}
        >
          <span className={`size-5 rounded-full bg-hueso transition-transform ${datos.registroAutomatico ? 'translate-x-5' : ''}`} />
        </span>
      </label>
    </section>
  )
}
