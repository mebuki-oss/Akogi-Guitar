import type { ReactNode } from 'react'

interface Props {
  etiqueta: ReactNode
  detalle?: string
  activo: boolean
  alCambiar: (activo: boolean) => void
}

export function Interruptor({ etiqueta, detalle, activo, alCambiar }: Props) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 active:opacity-65">
      <span>
        {etiqueta}
        {detalle && <span className="block text-sm text-polvo">{detalle}</span>}
      </span>
      <input type="checkbox" role="switch" className="peer sr-only" checked={activo} onChange={(e) => alCambiar(e.target.checked)} />
      <span
        aria-hidden="true"
        className={`flex h-7 w-12 shrink-0 rounded-full p-1 outline-offset-2 transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-foco ${activo ? 'bg-laton' : 'bg-costura'}`}
      >
        <span className={`size-5 rounded-full bg-hueso transition-transform ${activo ? 'transform-[translateX(1.25rem)]' : ''}`} />
      </span>
    </label>
  )
}
