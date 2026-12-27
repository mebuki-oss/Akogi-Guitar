/** Barras de nivel, de 0 a 4: se ve de un vistazo que el micrófono oye algo. */
export const Nivel = ({ nivel, className = 'size-5' }: { nivel: number; className?: string }) => (
  <span className={`flex shrink-0 items-end justify-between ${className}`} aria-hidden="true">
    {[1, 2, 3, 4].map((n) => (
      <span key={n} className={`w-[17%] rounded-full transition-colors duration-100 ${n <= nivel ? 'bg-afinado' : 'bg-polvo opacity-35'}`} style={{ height: `${n * 25}%` }} />
    ))}
  </span>
)
