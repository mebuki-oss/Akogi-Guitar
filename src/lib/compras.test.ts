import { beforeEach, expect, test, vi } from 'vitest'

const tienda = vi.hoisted(() => ({
  consultar: vi.fn(),
  comprar: vi.fn(),
  addListener: vi.fn(async (_evento: string, _alCambiar: () => void) => ({})),
}))
let plataforma = 'android'
vi.mock('@capacitor/core', () => ({ Capacitor: { getPlatform: () => plataforma }, registerPlugin: () => tienda }))

const CLAVE = 'seis-cuerdas:compra'
/** Vuelve a leer lo guardado, como al abrir la aplicación. */
const abrir = () => {
  vi.resetModules()
  return import('./compras')
}
beforeEach(() => {
  localStorage.clear()
  vi.clearAllMocks()
  plataforma = 'android'
  tienda.consultar.mockResolvedValue({ comprado: false, pendiente: false, precio: '3,99 US$' })
})

test('sin comprar enseña el precio de Google Play y sigue bloqueado', async () => {
  const { estadoCompra, revisarCompra } = await abrir()
  await revisarCompra()
  expect(estadoCompra()).toEqual({ completo: false, precio: '3,99 US$', pendiente: false })
})

test('comprado se desbloquea, y sin conexión sigue desbloqueado al volver a abrir', async () => {
  const { comprar, estadoCompra } = await abrir()
  tienda.comprar.mockResolvedValue({ comprado: true, pendiente: false })
  tienda.consultar.mockRejectedValue(new Error('sin conexión'))
  await comprar()
  expect(estadoCompra().completo).toBe(true)

  const otraVez = await abrir()
  await otraVez.revisarCompra()
  expect(otraVez.estadoCompra().completo).toBe(true)
})

test('si Google Play responde pero no puede mirar las compras, no quita nada', async () => {
  localStorage.setItem(CLAVE, 'si')
  tienda.consultar.mockResolvedValue({ pendiente: false, precio: '3,99 US$' })
  const { estadoCompra, revisarCompra } = await abrir()
  await revisarCompra()
  expect(estadoCompra()).toMatchObject({ completo: true, precio: '3,99 US$' })
})

test('un reembolso lo vuelve a bloquear', async () => {
  localStorage.setItem(CLAVE, 'si')
  const { estadoCompra, revisarCompra } = await abrir()
  expect(estadoCompra().completo).toBe(true)
  await revisarCompra()
  expect(estadoCompra().completo).toBe(false)
  expect(localStorage.getItem(CLAVE)).toBeNull()
})

test('un pago en efectivo espera, y se desbloquea cuando Google Play avisa', async () => {
  tienda.consultar.mockResolvedValue({ comprado: false, pendiente: true })
  const { estadoCompra, vigilarCompra } = await abrir()
  vigilarCompra()
  await vi.waitFor(() => expect(estadoCompra()).toMatchObject({ completo: false, pendiente: true }))
  tienda.consultar.mockResolvedValue({ comprado: true, pendiente: false })
  tienda.addListener.mock.lastCall![1]()
  await vi.waitFor(() => expect(estadoCompra()).toMatchObject({ completo: true, pendiente: false }))
})

test('cancelar no desbloquea ni da error, y quien ya lo tenía lo recupera', async () => {
  tienda.comprar.mockResolvedValue({ pendiente: false })
  const { comprar, estadoCompra } = await abrir()
  await comprar()
  expect(estadoCompra().completo).toBe(false)
  tienda.consultar.mockResolvedValue({ comprado: true, pendiente: false })
  await comprar()
  expect(estadoCompra().completo).toBe(true)
})

test('si el pago falla, lo dice y no desbloquea', async () => {
  tienda.comprar.mockRejectedValueOnce(new Error('tarjeta rechazada'))
  const { comprar, estadoCompra } = await abrir()
  await expect(comprar()).rejects.toThrow()
  expect(estadoCompra().completo).toBe(false)
})

test('en el navegador no llama a la tienda', async () => {
  plataforma = 'web'
  const { revisarCompra, vigilarCompra } = await abrir()
  vigilarCompra()
  await revisarCompra()
  expect(tienda.consultar).not.toHaveBeenCalled()
})

test('con el precio de ejemplo se ve el botón de pago sin Google Play, y comprar desbloquea de prueba', async () => {
  plataforma = 'web'
  const { comprar, esDePrueba, estadoCompra, simularPrecio } = await abrir()
  simularPrecio(true)
  expect(estadoCompra()).toMatchObject({ completo: false, precio: expect.stringContaining('3,99') })
  await comprar()
  expect(estadoCompra().completo).toBe(true)
  expect(esDePrueba()).toBe(true)
  expect(tienda.comprar).not.toHaveBeenCalled()
  expect(localStorage.getItem(CLAVE)).toBeNull() // no cuenta como una compra de verdad
})

test('si Google Play da un precio, el de ejemplo no lo tapa', async () => {
  tienda.consultar.mockResolvedValue({ comprado: false, pendiente: false, precio: '6,99 US$' })
  const { estadoCompra, revisarCompra, simularPrecio } = await abrir()
  simularPrecio(true)
  await revisarCompra()
  expect(estadoCompra().precio).toBe('6,99 US$')
})
