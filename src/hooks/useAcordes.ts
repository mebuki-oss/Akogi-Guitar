import { useNotas } from './useNotas'
import { partir } from '../lib/acordeTexto'

const signos = (texto: string) => texto.replace(/#/g, '♯').replace(/b(?=\d|$)/g, '♭')

/** Escribe los acordes de una canción según la notación elegida: «F♯m7» o «Fa♯m7». Lo que no es un acorde queda igual. */
export function useAcordes() {
  const { principal } = useNotas()
  return (acorde: string) => {
    const p = partir(acorde)
    if (!p) return acorde
    const [nota, bajo] = p.notas
    return principal(signos(nota)) + signos(p.sufijo) + (bajo ? `/${principal(signos(bajo))}` : '')
  }
}
