import { useRef, useState, useLayoutEffect, useCallback, useEffect } from 'react'

/**
 * Contenedor con un indicador COMPARTIDO que se desliza entre sus elementos.
 *
 * Es el patrón de Vercel y Linear: en vez de que cada botón encienda su propio
 * fondo al pasar el ratón (y el ojo salte de uno a otro), hay una sola
 * pastilla que viaja con resorte al elemento señalado. Al entrar aparece en su
 * sitio, sin venir volando desde el último que se tocó; al moverse entre
 * elementos, se desliza; al salir, se desvanece donde estaba.
 *
 * Dos pastillas, ambas opcionales:
 *   · hover  (`estiloHover`):  sigue al ratón.
 *   · activo (`estiloActivo`): marca el elegido —el que tiene
 *     aria-selected / aria-checked / aria-current— y se desliza cuando cambia.
 *     `contenidoActivo` se pinta dentro (p. ej. la barrita de marca del menú).
 *
 * Los elementos llevan `data-desliza`. Nada más: no hay que pasar refs ni
 * índices. El activo se detecta solo, observando sus atributos ARIA, así que
 * sirve igual para pestañas, para un radiogroup o para NavLink.
 *
 * Se mide con offsetLeft/offsetTop (no getBoundingClientRect) para que las
 * animaciones de la página o el zoom de los botones no descuadren la pastilla.
 *
 * Cuándo se desliza y cuándo no: sólo cuando la pastilla CAMBIA de elemento.
 * Si es el mismo elemento el que se mueve (se abre una sección encima, cambia
 * el ancho de la ventana) la pastilla lo acompaña pegada, sin resorte: si no,
 * el renglón saltaría y su fondo llegaría tarde. Mientras una sección se
 * pliega o despliega (transición de altura dentro del contenedor) se mide en
 * cada cuadro, y la pastilla se recorta con el borde visible de la sección
 * (`data-recorte`, ver Plegable).
 */
const SELECTOR_ACTIVO = '[aria-selected="true"],[aria-checked="true"],[aria-current="page"]'

function medirCaja(el, contenedor) {
  if (!el || !contenedor || !el.isConnected || el.offsetParent === null) return null
  let x = 0, y = 0, n = el
  while (n && n !== contenedor) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent }
  if (n !== contenedor) return null          // el contenedor debe ser position: relative
  return { x, y, w: el.offsetWidth, h: el.offsetHeight }
}

/* La parte visible del elemento: recortada por su sección plegable, si la hay. */
function medir(el, contenedor) {
  const r = medirCaja(el, contenedor)
  if (!r || !(r.w || r.h)) return null
  const recorte = el.parentElement?.closest('[data-recorte]')
  if (!recorte || recorte === contenedor || !contenedor.contains(recorte)) return r
  const rc = medirCaja(recorte, contenedor)
  if (!rc) return null
  const arriba = Math.max(r.y, rc.y), abajo = Math.min(r.y + r.h, rc.y + rc.h)
  return abajo - arriba < 2 ? null : { ...r, y: arriba, h: abajo - arriba }
}
const mismaCaja = (a, b) => a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h
const ES_ALTURA = new Set(['grid-template-rows', 'height', 'max-height'])

const estiloPastilla = (r, extra) => ({
  ...extra,
  width: r.w, height: r.h,
  translate: `${r.x}px ${r.y}px`,
})

export default function Deslizador({
  as: Tag = 'div',
  className = '',
  style,
  estiloHover = null,
  estiloActivo = null,
  contenidoActivo = null,
  selectorActivo = SELECTOR_ACTIVO,
  children,
  ...rest
}) {
  const ref = useRef(null)
  const [activo, setActivo] = useState(null)   // { x, y, w, h, visible, instante }
  const [hover, setHover] = useState(null)     // { x, y, w, h, visible, entra }
  const [listo, setListo] = useState(false)    // tras la primera medida ya se anima
  const dentro = useRef(false)
  const elActivo = useRef(null)                // el elemento que marca cada pastilla
  const elHover = useRef(null)
  // Los estilos llegan como objetos nuevos en cada render: las medidas y los
  // observadores dependen sólo de SI hay pastilla, no de su objeto.
  const conActivo = !!estiloActivo

  const medirActivo = useCallback((forzarInstante = false) => {
    const c = ref.current
    if (!c || !conActivo) return
    const el = c.querySelector(selectorActivo)
    const mismo = !!el && el === elActivo.current
    elActivo.current = el
    const r = medir(el, c)
    // Si el elegido queda oculto (sección plegada) la pastilla se desvanece
    // en su sitio en vez de saltar a (0,0).
    setActivo(prev => {
      if (!r) return prev && prev.visible ? { ...prev, visible: false } : prev
      if (prev && prev.visible && mismaCaja(prev, r)) return prev
      // Se desliza sólo al pasar a OTRO elemento estando ya a la vista.
      const instante = forzarInstante || mismo || !prev?.visible
      return { ...r, visible: true, instante }
    })
  }, [conActivo, selectorActivo])

  const medirHover = useCallback(() => {
    const c = ref.current, el = elHover.current
    if (!c || !el || !dentro.current) return
    const r = medir(el, c)
    setHover(prev => {
      if (!prev || !prev.visible) return prev
      if (!r) return { ...prev, visible: false }
      return mismaCaja(prev, r) ? prev : { ...r, visible: true, entra: true }
    })
  }, [])

  useLayoutEffect(() => {
    medirActivo()
    const c = ref.current
    if (!c) return undefined
    const ro = new ResizeObserver(() => medirActivo())
    ro.observe(c)
    const mo = new MutationObserver(() => medirActivo())
    mo.observe(c, { subtree: true, childList: true, attributes: true,
      attributeFilter: ['aria-selected', 'aria-checked', 'aria-current', 'hidden', 'data-abierto'] })
    document.fonts?.ready?.then(() => medirActivo()).catch(() => {})
    return () => { ro.disconnect(); mo.disconnect() }
  }, [medirActivo])

  // Mientras algo cambia de altura dentro (una sección que se pliega), las
  // pastillas se miden en cada cuadro para ir pegadas a su elemento. Tope de
  // 1.5 s por si un transitionend no llega (elemento retirado a media animación).
  useEffect(() => {
    const c = ref.current
    if (!c) return undefined
    let raf = 0, activas = 0, desde = 0
    const paso = () => {
      medirActivo(true); medirHover()
      const seguir = activas > 0 && performance.now() - desde < 1500
      raf = seguir ? requestAnimationFrame(paso) : 0
      if (!seguir) activas = 0
    }
    const empieza = e => {
      if (!ES_ALTURA.has(e.propertyName)) return
      activas++
      if (!raf) { desde = performance.now(); raf = requestAnimationFrame(paso) }
    }
    const termina = e => {
      if (!ES_ALTURA.has(e.propertyName) || activas === 0) return
      if (--activas === 0) { cancelAnimationFrame(raf); raf = 0; medirActivo(true); medirHover() }
    }
    c.addEventListener('transitionrun', empieza)
    c.addEventListener('transitionend', termina)
    c.addEventListener('transitioncancel', termina)
    return () => {
      cancelAnimationFrame(raf)
      c.removeEventListener('transitionrun', empieza)
      c.removeEventListener('transitionend', termina)
      c.removeEventListener('transitioncancel', termina)
    }
  }, [medirActivo, medirHover])

  // La primera colocación es instantánea; a partir de ahí, con resorte.
  useEffect(() => {
    if (listo || !activo) return undefined
    const id = requestAnimationFrame(() => setListo(true))
    return () => cancelAnimationFrame(id)
  }, [activo, listo])

  const alPasar = e => {
    if (!estiloHover || e.pointerType === 'touch') return
    const c = ref.current
    const item = e.target.closest?.('[data-desliza]')
    if (!item || !c?.contains(item) || item.matches(':disabled,[aria-disabled="true"]')) {
      // Sobre otro control (p. ej. el encabezado de una sección) la pastilla
      // se retira; en el hueco entre dos elementos se queda, para no parpadear.
      const control = e.target.closest?.('button, a, input, select, textarea, [role]')
      if (control && control !== c && c?.contains(control)) {
        setHover(prev => prev && prev.visible ? { ...prev, visible: false } : prev)
      }
      return
    }
    const r = medir(item, c)
    if (!r) return
    // Aparece en su sitio si la pastilla estaba oculta; si ya se veía, viaja.
    const mismo = item === elHover.current
    elHover.current = item
    dentro.current = true
    setHover(prev => {
      if (prev && prev.visible && mismaCaja(prev, r)) return prev
      return { ...r, visible: true, entra: !prev?.visible || mismo }
    })
  }
  const alSalir = () => {
    dentro.current = false
    setHover(prev => prev && { ...prev, visible: false })
  }

  // Ya posicionado (fixed/absolute/sticky) sirve de referencia tal cual:
  // añadirle `relative` lo despegaría de su sitio.
  const posicionado = /(^|\s)(fixed|absolute|sticky)(\s|$)/.test(className)
  return (
    <Tag ref={ref} {...rest}
      className={`${posicionado ? '' : 'relative '}${className}`} style={style}
      onPointerOver={estiloHover ? alPasar : undefined}
      onPointerLeave={estiloHover ? alSalir : undefined}>
      {estiloHover && hover && (
        <span aria-hidden="true" className="deslizador-pastilla"
          data-instante={hover.entra ? '' : undefined}
          style={{ ...estiloPastilla(hover, estiloHover), opacity: hover.visible ? 1 : 0 }}/>
      )}
      {estiloActivo && activo && (
        <span aria-hidden="true" className="deslizador-pastilla"
          data-instante={listo && !activo.instante ? undefined : ''}
          style={{ ...estiloPastilla(activo, estiloActivo), opacity: activo.visible ? 1 : 0 }}>
          {contenidoActivo}
        </span>
      )}
      {children}
    </Tag>
  )
}
