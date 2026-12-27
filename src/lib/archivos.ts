/** Guardar un archivo: en Android se elige dónde; en la web lo descarga el navegador. */
import { Capacitor, registerPlugin } from '@capacitor/core'

const Archivos = registerPlugin<{
  elegir(o: { nombre: string; tipo: string }): Promise<{ elegido: boolean }>
  escribir(o: { contenido: string }): Promise<void>
}>('Archivos')

/** Devuelve si se guardó. En la web siempre false: del aviso se encarga el navegador. */
export async function guardarArchivo(nombre: string, contenido: string, tipo: string): Promise<boolean> {
  if (Capacitor.getPlatform() === 'android') {
    if (!(await Archivos.elegir({ nombre, tipo })).elegido) return false
    await Archivos.escribir({ contenido })
    return true
  }
  const url = URL.createObjectURL(new Blob([contenido], { type: tipo }))
  const enlace = document.createElement('a')
  enlace.href = url
  enlace.download = nombre
  enlace.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
  return false
}
