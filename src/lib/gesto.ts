/**
 * Hacia dónde lleva un deslizamiento horizontal: 1 al siguiente, -1 al anterior, 0 si no basta.
 * Recorrido en px y velocidad en px/s.
 */
export function pasoDeGesto(dx: number, dy: number, velocidad: number) {
  if (Math.abs(dx) < Math.abs(dy) * 1.5) return 0
  const rapido = Math.abs(dx) > 24 && Math.abs(velocidad) > 400 && velocidad * dx > 0
  return Math.abs(dx) > 70 || rapido ? (dx < 0 ? 1 : -1) : 0
}
