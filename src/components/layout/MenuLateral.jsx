import { NavLink } from 'react-router-dom'
import { ChevronDown, ChevronRight } from 'lucide-react'
import Deslizador from '../ui/Deslizador'
import Plegable from '../ui/Plegable'

/**
 * Menú lateral compartido por el panel de administración y el portal del
 * alumno. Antes cada layout tenía su copia, y dentro de cada copia cada pieza
 * se movía a su manera: los encabezados de sección crecían, subían y se
 * enmarcaban en el color de acento (las reglas globales de botón), los
 * renglones usaban la pastilla deslizante, las flechas giraban con otra curva
 * y las secciones aparecían de golpe. Ahora todo el menú responde igual:
 *
 *   · Una pastilla de hover que viaja por encabezados y renglones por igual,
 *     y otra que marca la página actual (Deslizador).
 *   · El texto se aclara al señalar con la misma duración en todo.
 *   · Las secciones se despliegan animando su altura (Plegable), y la
 *     pastilla acompaña al renglón mientras se mueve.
 *
 * `colores`: { t1, t2, marca, activoFondo, activoBorde, hoverFondo }.
 * Los elementos llevan data-sin-zoom: quedan fuera de las reglas globales de
 * botón (crecer, subir, contorno, brillo); su respuesta es la de aquí.
 */
export default function MenuLateral({ colores, className = '', children, ...rest }) {
  const { t1, t2, marca, activoFondo, activoBorde, hoverFondo } = colores
  return (
    <Deslizador as="nav" {...rest}
      className={`menu-lateral ${className}`}
      style={{ '--menu-t1': t1, '--menu-t2': t2, '--menu-marca': marca }}
      estiloActivo={{ borderRadius: 12, background: activoFondo, border: `1px solid ${activoBorde}` }}
      contenidoActivo={<span className="absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-5 rounded-r-full" style={{ background: marca }}/>}
      estiloHover={{ borderRadius: 12, background: hoverFondo }}>
      {children}
    </Deslizador>
  )
}

const idDe = (prefijo, titulo) => `${prefijo}-${titulo.replace(/\s+/g, '-').toLowerCase()}`

/** Una sección: encabezado plegable + sus renglones. Sin `titulo`, sólo los renglones. */
export function SeccionMenu({ titulo, icono: Icono, abierta, onAlternar, prefijo = 'nav', children }) {
  if (!titulo) return <div className="space-y-0.5 mb-1">{children}</div>
  const id = idDe(prefijo, titulo)
  return (
    <div className="mb-1">
      <button type="button" onClick={onAlternar} data-desliza data-sin-zoom
        aria-expanded={!!abierta} aria-controls={id}
        className="nav-encabezado relative mt-2 min-h-11 w-full px-3 rounded-xl flex items-center justify-between gap-2 text-left">
        <span className="relative z-10 flex min-w-0 items-center gap-2">
          <Icono size={15} className="flex-shrink-0" aria-hidden="true"/>
          <span className="truncate text-[10px] font-bold uppercase tracking-widest">{titulo}</span>
        </span>
        <ChevronDown size={15} className="chevron-seccion relative z-10 flex-shrink-0" aria-hidden="true"/>
      </button>
      <Plegable id={id} abierto={!!abierta} className="space-y-0.5 pt-0.5">
        {children}
      </Plegable>
    </div>
  )
}

/**
 * Un renglón del menú. `extra(isActive)` sustituye a la flechita final
 * (p. ej. el estado del expediente en el portal del alumno).
 */
export function ElementoMenu({ to, end, onClick, icono: Icono, label, extra }) {
  return (
    <NavLink to={to} end={end} onClick={onClick} data-desliza data-sin-zoom
      className="nav-item group relative">
      {({ isActive }) => (
        <>
          <Icono size={17} className="flex-shrink-0 relative z-10"/>
          <span className="flex-1 text-sm font-medium relative z-10">{label}</span>
          {extra
            ? <span className="relative z-10">{extra(isActive)}</span>
            : <ChevronRight size={13} className="chevron-menu relative z-10" aria-hidden="true"/>}
        </>
      )}
    </NavLink>
  )
}
