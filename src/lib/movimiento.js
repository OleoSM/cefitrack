/**
 * ¿La persona pidió menos movimiento?
 *
 * Manda la preferencia de SIGA (Configuración → Accesibilidad, que escribe
 * `data-movimiento` en <html>); si no eligió nada, la del sistema operativo.
 * Es la misma regla que aplica index.css, para que las animaciones hechas en
 * JavaScript (contadores, indicadores) se comporten igual que las de CSS.
 */
export function prefiereMenosMovimiento() {
  if (typeof document === 'undefined') return false
  const elegido = document.documentElement.dataset.movimiento
  if (elegido === 'reducido') return true
  if (elegido === 'normal') return false
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}
