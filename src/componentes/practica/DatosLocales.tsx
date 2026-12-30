import { useRef, useState } from 'react'
import { useTranslation } from '../../i18n'
import { borrarDatosLocales, exportarRespaldo, leerRespaldo, restaurarRespaldo, type Respaldo } from '../../lib/respaldo'
import { Boton } from '../Boton'

function Confirmar({ texto, aceptar, alAceptar, alCancelar }: { texto: string; aceptar: string; alAceptar: () => void; alCancelar: () => void }) {
  const { t } = useTranslation()
  return (
    <div role="group" aria-label={aceptar} className="flex flex-col gap-3 rounded-xl border border-costura p-4">
      <p role="alert" className="text-sm">{texto}</p>
      <div className="grid grid-cols-2 gap-2">
        <Boton autoFocus onClick={alCancelar}>{t.respaldo.cancelar}</Boton>
        <Boton className="!text-alto" onClick={alAceptar}>{aceptar}</Boton>
      </div>
    </div>
  )
}

/** Exportar, importar y borrar lo que hay en este dispositivo. */
export function DatosLocales() {
  const { t } = useTranslation()
  const archivo = useRef<HTMLInputElement>(null)
  const [pendiente, setPendiente] = useState<Respaldo | null>(null)
  const [borrando, setBorrando] = useState(false)
  const [aviso, setAviso] = useState<'exportado' | 'importado' | 'errorExportar' | 'errorArchivo' | 'errorGuardar' | null>(null)

  const bien = aviso === 'exportado' || aviso === 'importado'

  const exportar = async () => {
    setAviso(null)
    try {
      if (await exportarRespaldo()) setAviso('exportado')
    } catch {
      setAviso('errorExportar')
    }
  }
  const elegir = async (f?: File) => {
    if (!f) return
    setAviso(null)
    setBorrando(false)
    try {
      setPendiente(await leerRespaldo(f))
    } catch {
      setPendiente(null)
      setAviso('errorArchivo')
    }
  }
  const importar = () => {
    try {
      restaurarRespaldo(pendiente!)
      setAviso('importado')
    } catch {
      setAviso('errorGuardar')
    }
    setPendiente(null)
  }

  return (
    <>
      <p className="-mb-2 text-sm text-pretty text-polvo">{t.respaldo.detalle}</p>
      <div className="grid grid-cols-2 gap-2">
        <Boton className="!px-2" onClick={exportar}>{t.respaldo.exportar}</Boton>
        <Boton className="!px-2" onClick={() => archivo.current?.click()}>{t.respaldo.importar}</Boton>
      </div>
      <input
        ref={archivo}
        type="file"
        accept=".json,application/json"
        hidden
        onChange={(e) => {
          void elegir(e.target.files?.[0])
          e.target.value = '' // permite volver a elegir el mismo archivo
        }}
      />
      {pendiente && (
        <Confirmar
          texto={t.respaldo.confirmarImportar(pendiente.practica.sesiones.length, pendiente.practica.rutina.length)}
          aceptar={t.respaldo.reemplazar}
          alAceptar={importar}
          alCancelar={() => setPendiente(null)}
        />
      )}
      {aviso && (
        <p role={bien ? 'status' : 'alert'} className={`text-sm ${bien ? 'text-afinado' : 'text-alto'}`}>
          {t.respaldo[aviso]}
        </p>
      )}
      {borrando ? (
        <Confirmar texto={t.respaldo.confirmarBorrar} aceptar={t.respaldo.borrarTodo} alAceptar={borrarDatosLocales} alCancelar={() => setBorrando(false)} />
      ) : (
        <button
          type="button"
          onClick={() => { setPendiente(null); setAviso(null); setBorrando(true) }}
          className="min-h-11 self-center rounded-full px-4 text-sm text-polvo underline underline-offset-4 transition-colors hover:text-alto"
        >
          {t.respaldo.borrar}
        </button>
      )}
    </>
  )
}
