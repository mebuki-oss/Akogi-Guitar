import { useEffect } from 'react'
import { registrarUso, type Categoria } from '../lib/practiceStore'

/** Anota cuánto tiempo estuvo en marcha una herramienta, si el usuario lo activó. */
export function useRegistroAutomatico(categoria: Categoria, enUso: boolean) {
  useEffect(() => {
    if (!enUso) return
    let inicio = Date.now()
    const anotar = () => {
      registrarUso(categoria, (Date.now() - inicio) / 1000)
      inicio = Date.now()
    }
    window.addEventListener('pagehide', anotar)
    return () => {
      window.removeEventListener('pagehide', anotar)
      anotar()
    }
  }, [categoria, enUso])
}
