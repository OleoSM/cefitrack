/**
 * Lo que se ve mientras llega el código de una pantalla.
 *
 * Con tokens del tema y el brillo de `.esqueleto`: antes eran bloques
 * bg-white / slate fijos, que en la identidad oscura destellaban en blanco
 * en cada cambio de página. La silueta imita la de una pantalla real
 * (título, cuatro indicadores, panel) para que el contenido aparezca en su
 * sitio en vez de empujar todo al llegar.
 */
const Bloque = ({ className = '' }) => <div className={`esqueleto ${className}`}/>

export default function LoadingPage() {
  return (
    <div className="w-full space-y-5" role="status" aria-label="Cargando">
      <div className="space-y-2">
        <Bloque className="h-8 w-48 rounded-lg"/>
        <Bloque className="h-4 w-72 max-w-full rounded"/>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {[0, 1, 2, 3].map(i => (
          <div key={i} className="card p-4 sm:p-5 space-y-3">
            <div className="flex justify-between">
              <Bloque className="h-3 w-20 rounded"/>
              <Bloque className="w-9 h-9 rounded-xl"/>
            </div>
            <Bloque className="h-8 w-16 rounded"/>
            <Bloque className="h-3 w-24 rounded"/>
          </div>
        ))}
      </div>

      <div className="card p-4 sm:p-5 space-y-3">
        <Bloque className="h-5 w-40 rounded"/>
        <Bloque className="h-[230px] rounded-xl"/>
      </div>
    </div>
  )
}
