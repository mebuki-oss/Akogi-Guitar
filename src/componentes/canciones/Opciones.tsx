import { useState } from 'react'
import { useTranslation } from '../../i18n'
import { borrarCancion, exportarCancion, type Guardada } from '../../lib/cancionero'
import { Boton } from '../Boton'

/** Editar, exportar o borrar la canción que se está viendo. */
export function Opciones({ guardada, alEditar, alBorrar }: { guardada: Guardada; alEditar: () => void; alBorrar: () => void }) {
  const { t } = useTranslation()
  const [aviso, setAviso] = useState<'exportada' | 'errorExportar' | null>(null)
  const [borrando, setBorrando] = useState(false)

  const exportar = async (formato: 'cho' | 'txt') => {
    setAviso(null)
    try {
      if (await exportarCancion(guardada, formato)) setAviso('exportada')
    } catch {
      setAviso('errorExportar')
    }
  }
  const borrar = () => {
    alBorrar()
    borrarCancion(guardada.id)
  }

  if (borrando)
    return (
      <div className="flex flex-col gap-4">
        <p role="alert">{t.canciones.confirmarBorrar(guardada.titulo)}</p>
        <div className="grid grid-cols-2 gap-2">
          <Boton autoFocus onClick={() => setBorrando(false)}>{t.respaldo.cancelar}</Boton>
          <Boton className="!text-alto" onClick={borrar}>{t.canciones.borrar}</Boton>
        </div>
      </div>
    )
  return (
    <div className="flex flex-col gap-2">
      <Boton onClick={alEditar}>{t.canciones.editar}</Boton>
      <div className="grid grid-cols-2 gap-2">
        <Boton className="!px-2" onClick={() => void exportar('cho')}>{t.canciones.exportar('cho')}</Boton>
        <Boton className="!px-2" onClick={() => void exportar('txt')}>{t.canciones.exportar('txt')}</Boton>
      </div>
      {aviso && <p role={aviso === 'exportada' ? 'status' : 'alert'} className={`text-sm ${aviso === 'exportada' ? 'text-afinado' : 'text-alto'}`}>{t.canciones[aviso]}</p>}
      <Boton className="!text-alto" onClick={() => setBorrando(true)}>{t.canciones.borrar}</Boton>
    </div>
  )
}
