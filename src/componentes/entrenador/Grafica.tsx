import { useState, type KeyboardEvent, type PointerEvent } from 'react'
import { useTranslation } from '../../i18n'
import { BPM_META, BPM_MINIMO } from '../../lib/entrenador'
import type { Intento } from '../../lib/practiceStore'

const ANCHO = 320
const ALTO = 112
const X0 = 8
const X1 = ANCHO - 8
const VECES = 20

/** Tempo de los últimos intentos (hacen falta dos). Punto lleno: salió; hueco: todavía no. */
export function Grafica({ intentos }: { intentos: Intento[] }) {
  const { t, idioma } = useTranslation()
  const lista = intentos.slice(-VECES)
  const ultimo = lista.length - 1
  const [elegido, setElegido] = useState<number | null>(null)
  const actual = Math.min(elegido ?? ultimo, ultimo)

  const techo = Math.max(BPM_META, ...lista.map((i) => i.bpm))
  const suelo = Math.min(BPM_MINIMO + 10, ...lista.map((i) => i.bpm))
  const y = (bpm: number) => 22 + (1 - (bpm - suelo) / (techo - suelo)) * (ALTO - 32)
  const x = (i: number) => X0 + (i / ultimo) * (X1 - X0)
  const dia = new Intl.DateTimeFormat(idioma, { day: 'numeric', month: 'short' })

  const tocar = (e: PointerEvent<SVGSVGElement>) => {
    const caja = e.currentTarget.getBoundingClientRect()
    const donde = ((e.clientX - caja.left) / caja.width) * ANCHO
    setElegido(Math.min(ultimo, Math.max(0, Math.round(((donde - X0) / (X1 - X0)) * ultimo))))
  }
  const teclas = (e: KeyboardEvent) => {
    const paso = { ArrowLeft: -1, ArrowRight: 1 }[e.key]
    if (!paso) return
    e.preventDefault()
    setElegido(Math.min(ultimo, Math.max(0, actual + paso)))
  }
  const { bpm, nota, momento } = lista[actual]

  return (
    <figure className="w-full">
      <svg
        viewBox={`0 0 ${ANCHO} ${ALTO}`}
        role="img"
        tabIndex={0}
        aria-label={t.entrenador.grafica(lista[0].bpm, lista[ultimo].bpm, lista.length)}
        onPointerDown={tocar}
        onPointerMove={(e) => (e.pointerType === 'mouse' || e.buttons) && tocar(e)}
        onPointerLeave={() => setElegido(null)}
        onKeyDown={teclas}
        className="block w-full touch-pan-y rounded-lg"
      >
        <line x1={0} x2={ANCHO} y1={y(BPM_META)} y2={y(BPM_META)} stroke="var(--costura)" strokeWidth={1.500} />
        <text x={0} y={y(BPM_META) - 6} fontSize={12} fill="var(--polvo)">{t.entrenador.objetivo}: {t.entrenador.bpm(BPM_META)}</text>
        <polyline
          points={lista.map((i, n) => `${x(n)},${y(i.bpm)}`).join(' ')}
          fill="none" stroke="var(--laton)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round"
        />
        {lista.map((i, n) => (
          <circle
            key={i.momento}
            cx={x(n)} cy={y(i.bpm)} r={n === actual ? 5.500 : 4}
            fill={i.nota === 'bien' ? 'var(--laton)' : 'var(--estuche)'}
            stroke={i.nota === 'bien' ? 'var(--estuche)' : 'var(--laton)'}
            strokeWidth={2}
          />
        ))}
      </svg>
      <figcaption className="mt-1 text-center text-sm text-polvo tabular-nums" aria-live="polite">
        {dia.format(momento)}: {t.entrenador.bpm(bpm)}, {nota !== 'fuera' && t.entrenador.notas[nota].titulo.toLocaleLowerCase(idioma)}
      </figcaption>
    </figure>
  )
}
