import { useEffect, useState, type RefObject } from 'react'

/** Píxeles por segundo de cada punto de velocidad. */
const PASO = 2
/** Lo que espera tras soltar el dedo antes de seguir. */
const ESPERA = 500

/** Desplaza la pantalla poco a poco. Si se mueve con el dedo, espera y sigue desde ahí; al llegar al final se para. */
export function useAvance(caja: RefObject<HTMLElement | null>, velocidad: number) {
  const [activo, setActivo] = useState(false)
  useEffect(() => {
    if (!activo) return
    const c = caja.current!
    let y = c.scrollTop
    let antes = performance.now()
    let tocando = false
    let sigue = 0
    let marco = requestAnimationFrame(function avanzar(ahora) {
      const segundos = Math.min(Math.max(0, ahora - antes), 250) / 1000
      antes = ahora
      if (tocando || ahora < sigue || Math.abs(c.scrollTop - y) > 1.5) y = c.scrollTop
      else {
        y += velocidad * PASO * segundos
        c.scrollTop = y
      }
      if (!tocando && c.scrollTop + c.clientHeight >= c.scrollHeight - 1) setActivo(false)
      else marco = requestAnimationFrame(avanzar)
    })
    const tocar = (e: Event) => void (tocando = !(e.target as Element).closest('footer')) // los controles no lo frenan
    const soltar = () => {
      if (tocando) sigue = performance.now() + ESPERA
      tocando = false
    }
    c.addEventListener('touchstart', tocar, { passive: true })
    c.addEventListener('touchend', soltar)
    c.addEventListener('touchcancel', soltar)
    return () => {
      cancelAnimationFrame(marco)
      c.removeEventListener('touchstart', tocar)
      c.removeEventListener('touchend', soltar)
      c.removeEventListener('touchcancel', soltar)
    }
  }, [activo, caja, velocidad])
  return [activo, setActivo] as const
}
