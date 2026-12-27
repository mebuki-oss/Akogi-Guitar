/** Guardar un archivo: en Android se elige dónde; en la web lo descarga el navegador. */
import { Capacitor, registerPlugin } from '@capacitor/core'

const Archivos = registerPlugin<{
  preparar(o: { contenido: string }): Promise<void>
  elegir(o: { nombre: string; tipo: string }): Promise<{ elegido: boolean }>
}>('Archivos')

/** Devuelve si se guardó. En la web siempre false: del aviso se encarga el navegador. */
export async function guardarArchivo(nombre: string, contenido: string, tipo: string): Promise<boolean> {
  if (Capacitor.getPlatform() === 'android') {
    // El contenido va antes: mientras se elige, Android puede cerrar esta página, y quedaría un archivo vacío.
    await Archivos.preparar({ contenido })
    return (await Archivos.elegir({ nombre, tipo })).elegido
  }
  const url = URL.createObjectURL(new Blob([contenido], { type: tipo }))
  const enlace = document.createElement('a')
  enlace.href = url
  enlace.download = nombre
  enlace.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
  return false
}
