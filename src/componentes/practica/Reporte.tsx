import { useState } from 'react'
import { useTranslation } from '../../i18n'
import { CORREO } from '../../lib/app'
import { componerReporte, enlaceCorreo, informeTecnico } from '../../lib/diagnostics'
import { Boton } from '../Boton'
import { CAMPO } from './estilos'
import { Hoja } from './Hoja'
import { Interruptor } from './Interruptor'

function Formulario({ alCerrar }: { alCerrar: () => void }) {
  const { t } = useTranslation()
  const [descripcion, setDescripcion] = useState('')
  const [incluir, setIncluir] = useState(false)
  const [tecnicos] = useState(informeTecnico) // se toman al abrir: lo que se enseña es lo que se manda
  const [aviso, setAviso] = useState<'copiado' | 'errorCopiar' | null>(null)
  const texto = componerReporte(descripcion, incluir ? tecnicos : null)

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(texto)
      setAviso('copiado')
    } catch {
      setAviso('errorCopiar')
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <p className="text-pretty text-polvo">{t.reporte.intro}</p>
      <label>
        <span className="mb-2 block">{t.reporte.descripcion}</span>
        <textarea
          className={`${CAMPO} min-h-28 resize-none py-3 apaisado:min-h-20`}
          placeholder={t.reporte.ejemplo}
          maxLength={1000}
          value={descripcion}
          onChange={(e) => { setDescripcion(e.target.value); setAviso(null) }}
        />
      </label>
      <Interruptor
        etiqueta={t.reporte.tecnicos}
        detalle={t.reporte.tecnicosDetalle}
        activo={incluir}
        alCambiar={(v) => { setIncluir(v); setAviso(null) }}
      />
      <details>
        <summary className="cursor-pointer py-2.5 text-polvo transition-colors hover:text-hueso">{t.reporte.ver}</summary>
        {texto
          ? <pre className="max-h-64 overflow-y-auto rounded-xl border border-costura p-3 text-xs break-words whitespace-pre-wrap select-text">{texto}</pre>
          : <p className="text-sm text-polvo">{t.reporte.vacio}</p>}
      </details>
      <div className="flex flex-col gap-2">
        {CORREO && (
          <Boton variante="principal" disabled={!texto} onClick={() => { location.href = enlaceCorreo(texto) }}>{t.reporte.correo}</Boton>
        )}
        <div className="grid grid-cols-2 gap-2">
          <Boton className="!px-3" onClick={alCerrar}>{t.reporte.noEnviar}</Boton>
          <Boton className="!px-3" disabled={!texto} onClick={() => void copiar()}>{t.reporte.copiar}</Boton>
        </div>
      </div>
      {aviso && (
        <p role={aviso === 'copiado' ? 'status' : 'alert'} className={`text-sm ${aviso === 'copiado' ? 'text-afinado' : 'text-alto'}`}>{t.reporte[aviso]}</p>
      )}
      {CORREO && <p className="text-sm text-pretty text-polvo">{t.reporte.nota(CORREO)}</p>}
    </div>
  )
}

/** El botón y su panel. Abrirlo, mirarlo y cerrarlo no manda nada. */
export function Reportar() {
  const { t } = useTranslation()
  const [abierto, setAbierto] = useState(false)
  return (
    <>
      <Boton aria-haspopup="dialog" onClick={() => setAbierto(true)}>{t.reporte.titulo}</Boton>
      <Hoja titulo={t.reporte.titulo} abierta={abierto} alCerrar={() => setAbierto(false)}>
        <Formulario alCerrar={() => setAbierto(false)} />
      </Hoja>
    </>
  )
}
