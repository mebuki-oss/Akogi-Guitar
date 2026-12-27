import { useRef, useState, useSyncExternalStore } from 'react'
import { useTranslation } from '../../i18n'
import { anotarFallo } from '../../lib/diagnostics'
import { borrarTodoRastro } from '../../lib/respaldo'
import { eliminarCuenta, estadoNube, suscribirNube } from '../../lib/sync'
import { Boton } from '../Boton'

/** Borra la cuenta, la copia de la nube y lo local. Solo aparece con la sesión de Google iniciada. */
export function EliminarCuenta() {
  const { t } = useTranslation()
  const { conSesion } = useSyncExternalStore(suscribirNube, estadoNube)
  const dialogo = useRef<HTMLDialogElement>(null)
  const [ocupado, setOcupado] = useState(false)
  const [fallo, setFallo] = useState(false)

  if (!conSesion && !ocupado) return null

  const eliminar = async () => {
    setOcupado(true)
    setFallo(false)
    try {
      await eliminarCuenta()
      borrarTodoRastro() // recarga la aplicación, que empieza de cero
    } catch (e) {
      anotarFallo(e, 'cloud')
      setFallo(true)
      setOcupado(false)
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => { setFallo(false); dialogo.current!.showModal() }}
        className="min-h-11 self-center rounded-full px-4 text-sm text-alto underline underline-offset-4"
      >
        {t.nube.eliminar}
      </button>
      <dialog
        ref={dialogo}
        aria-labelledby="eliminar-titulo"
        aria-describedby="eliminar-texto"
        onCancel={(e) => {
          // El botón Atrás de Android también llega aquí, y ese evento no cierra el diálogo por sí solo.
          e.preventDefault()
          e.stopPropagation()
          if (!ocupado) dialogo.current!.close()
        }}
        className="m-auto w-[min(26rem,calc(100%-2.5rem))] rounded-2xl border border-costura bg-estuche p-6 text-hueso backdrop:bg-velo"
      >
        <h3 id="eliminar-titulo" className="font-partitura text-xl font-semibold">{t.nube.eliminar}</h3>
        <p id="eliminar-texto" className="mt-3 text-pretty">{t.nube.eliminarConfirmar}</p>
        {fallo && <p role="alert" className="mt-3 text-sm text-alto">{t.nube.eliminarFallo}</p>}
        <div className="mt-5 flex flex-col gap-2">
          <Boton autoFocus disabled={ocupado} onClick={() => dialogo.current!.close()}>{t.respaldo.cancelar}</Boton>
          <Boton className="!text-alto" disabled={ocupado} onClick={eliminar}>
            {ocupado ? t.nube.eliminando : t.nube.eliminarAceptar}
          </Boton>
        </div>
      </dialog>
    </>
  )
}
