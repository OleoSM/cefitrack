/**
 * Globo con el nombre de un elemento de un `.dock` (el efecto de reacciones
 * de Meta, ver index.css). Aparece con rebote sobre la ficha señalada y se
 * contraescala para leerse a tamaño normal aunque la ficha esté ampliada.
 *
 * El elemento que lo contiene debe ser `position: relative`. Es decorativo
 * (aria-hidden): el nombre accesible lo pone el propio botón con aria-label.
 *
 * Colores de tooltip, no --panel-bg/--t1: dentro de GroupShaderCard la tinta
 * del grupo redefine --t1 (blanco sobre el color) pero --panel-bg sigue
 * siendo el blanco de Poli/UNAM, y el globo salía blanco sobre blanco.
 * --tooltip-* no lo toca la tinta.
 */
export default function EtiquetaDock({ children }) {
  return (
    <span aria-hidden="true" className="dock-etiqueta rounded-lg px-2 py-1 text-[10px] font-bold"
      style={{ background:'var(--tooltip-bg)', color:'var(--tooltip-text)',
               border:'1px solid var(--tooltip-border)', boxShadow:'0 8px 24px rgba(0,0,0,.28)' }}>
      {children}
    </span>
  )
}
