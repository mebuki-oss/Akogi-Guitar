export function BotonBorrar({ etiqueta, alBorrar }: { etiqueta: string; alBorrar: () => void }) {
  return (
    <button
      type="button"
      aria-label={etiqueta}
      onClick={alBorrar}
      className="flex size-11 shrink-0 items-center justify-center rounded-lg text-polvo transition-colors hover:bg-costura hover:text-hueso"
    >
      <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden="true">
        <path d="M4 4L16 16M16 4L4 16" />
      </svg>
    </button>
  )
}
