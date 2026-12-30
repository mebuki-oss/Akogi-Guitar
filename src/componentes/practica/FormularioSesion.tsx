import { useRef, useState, type FormEvent } from 'react'
import { useTranslation } from '../../i18n'
import { CATEGORIAS, MINUTOS_MAX, type Categoria } from '../../lib/practiceStore'
import { Boton } from '../Boton'
import { Selector } from '../Selector'

export function FormularioSesion({ alRegistrar }: { alRegistrar: (categoria: Categoria, minutos: number) => void }) {
  const { t } = useTranslation()
  const opciones = CATEGORIAS.map((c) => ({ clave: c, valor: c, contenido: t.practica.categorias[c] }))
  const [categoria, setCategoria] = useState<Categoria>('Acordes')
  const [minutos, setMinutos] = useState('15')
  const enviado = useRef(false) // el panel tarda un instante en cerrarse: un segundo toque no debe repetirla
  const valor = Number(minutos)
  const valido = Number.isInteger(valor) && valor >= 1 && valor <= MINUTOS_MAX

  const enviar = (e: FormEvent) => {
    e.preventDefault()
    if (!valido || enviado.current) return
    enviado.current = true
    alRegistrar(categoria, valor)
  }
  // Los botones van de cinco en cinco; el campo admite cualquier minuto.
  const restar = () => setMinutos(String(Math.max(1, Math.ceil(valor / 5) * 5 - 5)))
  const sumar = () => setMinutos(String(Math.min(MINUTOS_MAX, Math.floor(valor / 5) * 5 + 5)))

  return (
    <form onSubmit={enviar} className="flex flex-col gap-6 apaisado:gap-3">
      <p className="-mb-2 text-sm text-polvo apaisado:mb-0">{t.practica.registrarDetalle}</p>
      <Selector
        etiqueta={t.practica.categoria}
        opciones={opciones}
        valor={categoria}
        alCambiar={setCategoria}
        className="grid-cols-3 [&>button]:bg-medio [&>button]:px-1 [&>button]:text-[clamp(13px,4vw,16px)] apaisado:grid-cols-5"
      />
      <div className="flex items-center justify-center gap-5">
        <Boton aria-label={t.practica.quitarCinco} className="size-14 !rounded-full !bg-estuche !px-0 !text-2xl" onClick={restar}>−</Boton>
        <label className="flex w-32 flex-col items-center">
          <input
            type="number"
            inputMode="numeric"
            aria-label={t.practica.etiquetaMinutos}
            min={1}
            max={MINUTOS_MAX}
            required
            value={minutos}
            onChange={(e) => setMinutos(e.target.value)}
            className="w-full rounded-lg bg-transparent text-center font-partitura text-6xl leading-tight font-bold apaisado:text-5xl [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
          />
          <span className="text-polvo" aria-hidden="true">{t.practica.etiquetaMinutos}</span>
        </label>
        <Boton aria-label={t.practica.anadirCinco} className="size-14 !rounded-full !bg-estuche !px-0 !text-2xl" onClick={sumar}>+</Boton>
      </div>
      <Boton type="submit" variante="principal" disabled={!valido} className="min-h-14 !rounded-2xl">{t.practica.registrar}</Boton>
    </form>
  )
}
