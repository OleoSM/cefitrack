import { useEffect, useRef, useState } from 'react'
import { prefiereMenosMovimiento } from '../../lib/movimiento'

/**
 * Cifra que cuenta hasta su valor en vez de aparecer de golpe.
 *
 * Al cargar sube desde 0; si el valor cambia (otro filtro), viaja del valor
 * anterior al nuevo, así se ve hacia dónde se movió. Curva exponencial de
 * salida: casi todo el recorrido ocurre al principio y frena al llegar.
 *
 * Sólo anima lo que es inequívocamente un número: 66, 8.5, "92%", "8/9",
 * "$1200". Cualquier otra cosa ("—", "Sin datos", un elemento) se pinta tal
 * cual. Con «reducir movimiento» se pinta el valor final directamente.
 *
 * El lector de pantalla oye sólo el valor final, no la cuenta.
 */
const PATRON = /^(\$?)(-?\d+(?:\.\d+)?)(%|\/\d+)?$/

function partir(value) {
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return null
    const dec = (String(value).split('.')[1] ?? '').length
    return { prefijo: '', numero: value, decimales: Math.min(dec, 2), sufijo: '' }
  }
  if (typeof value !== 'string') return null
  const m = PATRON.exec(value.trim())
  if (!m) return null
  return { prefijo: m[1], numero: Number(m[2]), decimales: (m[2].split('.')[1] ?? '').length, sufijo: m[3] ?? '' }
}

const salidaExpo = t => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t))

export default function NumeroAnimado({ value, duracion = 900 }) {
  const partes = partir(value)
  const objetivo = partes?.numero ?? null
  const [mostrado, setMostrado] = useState(() => (prefiereMenosMovimiento() ? objetivo : 0))
  const desde = useRef(prefiereMenosMovimiento() ? objetivo : 0)

  useEffect(() => {
    if (objetivo === null) return undefined
    if (prefiereMenosMovimiento()) { setMostrado(objetivo); desde.current = objetivo; return undefined }
    const inicio = desde.current ?? 0
    if (inicio === objetivo) { setMostrado(objetivo); return undefined }
    let raf = 0
    const t0 = performance.now()
    const paso = ahora => {
      const t = Math.min(1, (ahora - t0) / duracion)
      const v = inicio + (objetivo - inicio) * salidaExpo(t)
      setMostrado(v)
      desde.current = v
      if (t < 1) raf = requestAnimationFrame(paso)
    }
    raf = requestAnimationFrame(paso)
    return () => cancelAnimationFrame(raf)
  }, [objetivo, duracion])

  if (!partes) return value
  const texto = `${partes.prefijo}${(mostrado ?? objetivo).toFixed(partes.decimales)}${partes.sufijo}`
  const final = `${partes.prefijo}${objetivo.toFixed(partes.decimales)}${partes.sufijo}`
  return (
    <>
      <span aria-hidden="true">{texto}</span>
      <span className="sr-only">{final}</span>
    </>
  )
}
