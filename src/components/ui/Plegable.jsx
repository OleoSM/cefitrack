import { useEffect, useState } from 'react'

/**
 * Contenido que se abre y se cierra animando su altura (y su opacidad).
 *
 * Usa el truco de grid-template-rows 0fr → 1fr: anima a la altura real del
 * contenido sin medirla en JS. Mientras se mueve recorta lo que sobresale;
 * asentado y abierto deja de recortar, para no comerse los anillos de foco.
 * Cerrado queda `inert`: fuera del orden de tabulación y del lector de
 * pantalla, igual que con `hidden`, pero sin cortar la animación.
 *
 * `data-recorte` avisa a Deslizador de que este es el borde visible: así la
 * pastilla de un elemento que se está plegando se recorta con él en vez de
 * quedarse flotando encima del siguiente encabezado.
 */
export default function Plegable({ abierto, id, className = '', children }) {
  const [asentado, setAsentado] = useState(abierto)
  useEffect(() => { if (!abierto) setAsentado(false) }, [abierto])

  return (
    <div id={id} className="plegable"
      data-abierto={abierto ? '' : undefined}
      data-asentado={abierto && asentado ? '' : undefined}
      inert={abierto ? undefined : ''}
      onTransitionEnd={e => {
        if (abierto && e.target === e.currentTarget && e.propertyName === 'grid-template-rows') setAsentado(true)
      }}>
      <div className="plegable-interior" data-recorte="">
        <div className={className}>{children}</div>
      </div>
    </div>
  )
}
