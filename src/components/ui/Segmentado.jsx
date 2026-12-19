import { useRef } from 'react'
import Deslizador from './Deslizador'

/* Texto del botón: `corto` si lo hay; si no, «Todos los cursos» → «Todos»
   (en un segmentado el resto de la frase ya lo dice el rótulo del filtro). */
const textoDe = o => o.corto ?? (/^(Tod[oa]s)\s/i.exec(o.label)?.[1] ?? o.label)

/* La pastilla del elegido viaja entre opciones (como el control segmentado de
   iOS) y una segunda, tenue, sigue al ratón. El tinte del hover sale del color
   de texto del tema, así vale igual en SIGA, Poli y UNAM. */
const PASTILLA_ACTIVA = {
  background: 'var(--accent)',
  borderRadius: 10,
  boxShadow: '0 1px 2px rgba(0,0,0,.18), 0 4px 12px -6px rgba(0,0,0,.35)',
}
const PASTILLA_HOVER = {
  background: 'color-mix(in srgb, var(--t1) 9%, transparent)',
  borderRadius: 10,
}

const TAMANOS = {
  sm: 'min-h-11 sm:min-h-8 px-3 text-xs font-bold gap-1.5',
  md: 'min-h-11 sm:min-h-10 px-4 text-sm font-semibold gap-2',
}

/**
 * Control segmentado: una fila de botones de los que se elige uno.
 *
 * Para listas CORTAS (curso, área, tipo) y para pestañas. Un desplegable de
 * ancho completo para elegir entre «ECOEMS» y «Universidad» ocupaba un tercio
 * de la pantalla y obligaba a abrirlo para ver las opciones; aquí se ven todas
 * de un vistazo y se elige con un toque.
 *
 * `options`: [{ value, label, corto?, icono?, cuenta? }]
 *   · `corto`: lo que se pinta cuando el rótulo completo no cabe («1» en vez de
 *     «Área 1»); el completo queda como nombre accesible y como title.
 *     «Todos los …» y «Todas las …» se acortan solos.
 *   · `icono`: componente de lucide. `cuenta`: número en una ficha (0 = nada).
 * `rol`:    'radio' (por defecto, para filtros) o 'tabs' (pestañas de vista).
 * `ancho`:  'auto' (mide su contenido) o 'completo' (reparte el ancho).
 * `tamano`: 'sm' (filtros, barras) o 'md' (pestañas de página).
 *
 * Teclado: Tab entra al elegido y las flechas se mueven (patrón WAI-ARIA).
 */
export default function Segmentado({
  value, onChange, options, label, id, className = '',
  rol = 'radio', ancho = 'auto', tamano = 'sm',
}) {
  const refs = useRef([])
  const actual = Math.max(0, options.findIndex(o => o.value === value))
  const esTabs = rol === 'tabs'

  const mover = (e, i) => {
    const paso = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
    const destino = e.key === 'Home' ? 0 : e.key === 'End' ? options.length - 1 : null
    if (!paso && destino === null) return
    e.preventDefault()
    const j = destino ?? (i + paso + options.length) % options.length
    onChange(options[j].value)
    refs.current[j]?.focus()
  }

  const completo = ancho === 'completo'
  return (
    <Deslizador id={id} role={esTabs ? 'tablist' : 'radiogroup'} aria-label={label}
      estiloActivo={PASTILLA_ACTIVA} estiloHover={PASTILLA_HOVER}
      className={`${completo ? 'flex w-full' : 'inline-flex'} max-w-full overflow-x-auto rounded-xl p-0.5 gap-0.5 ${className}`}
      style={{ background:'var(--soft-bg)', border:'1px solid var(--card-border)' }}>
      {options.map((o, i) => {
        const activo = i === actual
        const texto = textoDe(o)
        const acortado = texto !== o.label
        const Icono = o.icono
        return (
          <button key={o.value} type="button"
            role={esTabs ? 'tab' : 'radio'}
            {...(esTabs ? { 'aria-selected': activo } : { 'aria-checked': activo })}
            ref={el => { refs.current[i] = el }}
            tabIndex={activo ? 0 : -1}
            onClick={() => onChange(o.value)}
            onKeyDown={e => mover(e, i)}
            title={acortado ? o.label : undefined}
            aria-label={acortado ? o.label : undefined}
            data-desliza data-sin-zoom
            className={`segmentado-opcion relative z-[1] flex-shrink-0 inline-flex items-center justify-center rounded-[10px] whitespace-nowrap ${TAMANOS[tamano] ?? TAMANOS.sm} ${completo ? 'flex-1' : ''}`}
            style={{ color: activo ? 'var(--accent-contrast)' : 'var(--t2)' }}>
            {Icono && <Icono size={tamano === 'md' ? 15 : 14} aria-hidden="true" className="flex-shrink-0"/>}
            {texto}
            {!!o.cuenta && (
              <span className="min-w-5 h-5 px-1.5 rounded-full text-[11px] font-bold inline-flex items-center justify-center"
                style={activo
                  ? { background:'var(--accent-contrast)', color:'var(--accent)' }
                  : { background:'var(--accent)', color:'var(--accent-contrast)' }}>
                {o.cuenta}
              </span>
            )}
          </button>
        )
      })}
    </Deslizador>
  )
}

/** ¿Caben estas opciones en un segmentado? Pocas y con rótulos cortos. */
export const cabeEnSegmentado = (options = []) =>
  options.length >= 2 && options.length <= 5 &&
  options.reduce((n, o) => n + String(textoDe(o)).length, 0) <= 44
