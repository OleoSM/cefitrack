/**
 * Medidor circular en SVG: una pista tenue y un trazo que cubre `fraccion`
 * (0–1) de la vuelta, empezando arriba. Lo de dentro (`children`) va centrado:
 * el valor, un icono…
 *
 * pathLength=100 expresa el trazo en por ciento, sin depender del radio. El
 * trazo se llena al aparecer y, si el valor cambia, viaja con el resorte
 * suave (index.css, «Anillo»). Sin dato (`fraccion` null) queda sólo la pista.
 *
 * El tamaño lo da `className` (w-11 h-11 por defecto) y el color, `color`
 * (cualquier token: var(--good)…), que también hereda lo de dentro si no
 * trae el suyo.
 */
export default function Anillo({ fraccion, color = 'currentColor', grosor = 3.5, className = 'w-11 h-11', children, ...rest }) {
  const r = 22 - grosor / 2 - .5
  const pct = typeof fraccion === 'number' && Number.isFinite(fraccion)
    ? Math.round(Math.min(1, Math.max(0, fraccion)) * 1000) / 10
    : null
  return (
    <span {...rest} className={`relative inline-grid place-items-center flex-shrink-0 ${className}`} style={{ color }}>
      <svg viewBox="0 0 44 44" className="absolute inset-0 w-full h-full -rotate-90" aria-hidden="true">
        <circle cx="22" cy="22" r={r} fill="none" strokeWidth={grosor} className="anillo-pista"/>
        {pct !== null && (
          <circle cx="22" cy="22" r={r} fill="none" strokeWidth={grosor} strokeLinecap="round"
            pathLength="100" className="anillo-trazo"
            style={{ strokeDasharray: 100, strokeDashoffset: 100 - pct }}/>
        )}
      </svg>
      <span className="relative">{children}</span>
    </span>
  )
}
