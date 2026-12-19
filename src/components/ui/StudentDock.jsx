import { useState } from 'react'
import { Users } from 'lucide-react'
import { useFotoUrl } from '../../lib/fotosPerfil'
import { tintaSobre } from '../../lib/color'
import EtiquetaDock from './EtiquetaDock'

/**
 * Los alumnos de un grupo, como fichas apiladas.
 *
 * Cada una se levanta y crece al pasar por encima —con el nombre en un globo—
 * y abre el perfil al pulsarla. El efecto es el del selector de reacciones de
 * Meta (clase .dock de index.css): la elegida crece desde su base, sus vecinas
 * crecen un poco y las demás se apartan para hacerle sitio. Al desplegar todas,
 * las que aparecen entran en cascada. Vive aquí y no dentro de una pantalla porque
 * las tarjetas de grupo son la misma cosa en Grupos, en Calificaciones y en
 * Pasar Lista: en Calificaciones eran iniciales grises apiladas, sin foto, sin
 * nombre y sin poder abrir a nadie.
 *
 * `accent` es el color del grupo: se lo queda quien todavía no ha elegido
 * avatar, en vez del gris plano que no distinguía a nadie.
 */
const VISIBLES = 6

export default function StudentDock({ students = [], onOpenStudent, accent }) {
  const [expanded, setExpanded] = useState(false)
  const visible = expanded ? students : students.slice(0, VISIBLES)

  if (!students.length) {
    return <span className="text-[10px]" style={{ color:'var(--t3)' }}>Sin alumnos</span>
  }

  return (
    <div className="flex items-center gap-2 min-w-0"
      onClick={e => e.stopPropagation()} onKeyDown={e => e.stopPropagation()}>
      {/* Plegado, las fichas se solapan y las vecinas se apartan para dejar
          ver la elegida; desplegado (varias filas) no se empuja a nadie, porque
          «las siguientes» incluirían a las de la fila de abajo. */}
      <div className={`dock flex items-center ${expanded ? 'flex-wrap gap-1.5' : '-space-x-2'} min-w-0 py-2`}
        style={expanded ? { '--dock-empuje': '0px' } : undefined}>
        {visible.map((student, i) => (
          <button key={student.id} type="button"
            onClick={() => onOpenStudent?.(student.id)}
            aria-label={`Abrir perfil de ${student.name}`}
            className={`relative w-9 h-9 rounded-full flex items-center justify-center text-[10px] font-black flex-shrink-0 focus-visible:outline-none ${i >= VISIBLES ? 'dock-entrada' : ''}`}
            style={{
              '--i': Math.max(0, i - VISIBLES),
              background: accent || 'var(--soft-bg)',
              border: '2px solid var(--card-bg)',
              color: accent ? tintaSobre(accent) : 'var(--t1)',
              boxShadow: '0 4px 12px rgba(0,0,0,.2)',
            }}>
            <ImagenDock student={student}/>
            <EtiquetaDock>{student.name}</EtiquetaDock>
          </button>
        ))}
      </div>

      {students.length > VISIBLES && (
        <button type="button" onClick={() => setExpanded(v => !v)}
          className="min-h-10 flex-shrink-0 rounded-xl px-2.5 inline-flex items-center gap-1.5 text-[10px] font-bold transition-colors"
          style={{ background:'var(--soft-bg)', color:'var(--t2)', border:'1px solid var(--card-border)' }}>
          <Users size={14}/>
          <span className="hidden md:inline">{expanded ? 'Mostrar menos' : 'Desplegar todos'}</span>
          <span>{expanded ? '−' : `+${students.length - VISIBLES}`}</span>
        </button>
      )}
    </div>
  )
}

/* Foto subida por el alumno → avatar del catálogo → iniciales. */
function ImagenDock({ student }) {
  const foto = useFotoUrl(student.fotoPath)
  const src = foto ?? student.avatarSrc
  return src
    ? <img src={src} alt="" loading="lazy" className="w-full h-full rounded-full object-cover"/>
    : (student.name ?? '?').split(' ').map(n => n[0]).join('').slice(0, 2)
}
