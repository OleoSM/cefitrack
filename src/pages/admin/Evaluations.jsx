import { useState, useEffect, useCallback, useMemo } from 'react'
import { Plus, X, CheckCircle, Trash2, AlertCircle, ClipboardCheck, MonitorCheck, GraduationCap, FileCheck2 } from 'lucide-react'
import {
  fetchEvaluations, fetchStudents, fetchGroups,
  saveEvaluation, deleteEvaluation,
} from '../../lib/supabaseData'
import { DataTable, DataTableRow, DataTableAvatar, SkeletonRows } from '../../components/ui/DataTable'
import KpiCard, { KpiGrid } from '../../components/ui/KpiCard'
import ConfirmDialog from '../../components/admin/ConfirmDialog'
import { todayISO } from '../../lib/fecha'
import ProgressiveList from '../../components/ui/ProgressiveList'
import ModalPortal from '../../components/ui/ModalPortal'
import { useSucursales } from '../../hooks/useSucursales'
import BarraFiltros from '../../components/ui/BarraFiltros'
import { useSucursalActiva, TODAS } from '../../hooks/useSucursalActiva'
import { AREAS_UNIVERSIDAD } from '../../lib/areas'

// Las cuatro categorías autorizadas por CEFIMAT (requisito EVA-01).
// Las anteriores (Examen Parcial, Proyecto, Examen Final, Quíz, Práctica) se retiran.
/* `alias`: los tipos con que llega cada examen. Los de esta pantalla vienen
   con el nombre largo; los de la hoja de Calificaciones, con el `tipo` de su
   columna (simulacro, digital, general y examen, el del bloque Guía → Examen →
   Análisis). Esta pantalla muestra SOLO exámenes: tareas y actividades viven
   en la hoja. */
const EXAMENES = [
  { tipo:'Simulacro base', total:6, icon:ClipboardCheck, desc:'Seis aplicaciones presenciales programadas', alias:['simulacro base', 'simulacro'] },
  { tipo:'Simulacro digital', total:5, icon:MonitorCheck, desc:'Cinco aplicaciones en plataforma', alias:['simulacro digital', 'digital'] },
  { tipo:'Examen general', total:1, icon:GraduationCap, desc:'Una evaluación integral final', alias:['examen general', 'general'] },
  { tipo:'Examen', total:null, icon:FileCheck2, desc:'Exámenes del bloque Guía → Examen → Análisis', alias:['examen'] },
]
const tipos = EXAMENES.slice(0, 3).map(x => x.tipo)   // los que se capturan desde esta pantalla
/** Categoría de examen de una calificación, o null si no es examen. */
const categoriaDe = tipo => EXAMENES.find(x => x.alias.includes(String(tipo ?? '').trim().toLowerCase()))?.tipo ?? null

/* Los exámenes integrales se califican por ACIERTOS sobre el total de
   preguntas del curso, no sobre 10 (reporte 2026-12-09, punto 03). La hoja de
   Calificaciones ya los guardaba así (cal_max 128 / 120); esta pantalla los
   pintaba como si fueran una nota. */
const CURSOS = {
  ecoems:      { label:'ECOEMS',      total:128 },
  universidad: { label:'Universidad', total:120 },
}
/** Curso del grupo; los grupos viejos sin `curso` se deducen de la institución. */
const cursoDeGrupo = g => g?.curso ?? (g?.institucion === 'ecoems' ? 'ecoems' : g?.institucion ? 'universidad' : null)

/* Color por proporción de aciertos, con los tokens de estado (respetan las
   tres identidades; las clases emerald/blue/red daban neón en Poli/UNAM). */
const tonoAciertos = (cal, max) => {
  const r = max ? cal / max : 0
  return r >= 0.75 ? { bg:'var(--good-soft)', fg:'var(--good)', line:'var(--good-line)' }
       : r >= 0.5  ? { bg:'var(--soft-bg)',   fg:'var(--t1)',   line:'var(--card-border)' }
                   : { bg:'var(--bad-soft)',  fg:'var(--bad)',  line:'var(--bad-line)' }
}
/** "95/128 aciertos" — o "8.5/10" para una calificación que no es por aciertos. */
const textoAciertos = e => {
  const n = Number.isInteger(+e.calificacion) ? +e.calificacion : e.calificacion
  return Number(e.calMax) > 10 ? `${n}/${+e.calMax} aciertos` : `${n}/${+e.calMax}`
}
const Etiqueta = ({ children, htmlFor }) => (
  <label htmlFor={htmlFor} className="block text-[10px] font-bold uppercase tracking-widest mb-1.5"
    style={{ color:'var(--t3)' }}>{children}</label>
)

/* ── Modal para agregar evaluación ─────────────────────────────
   Curso → Sucursal → Grupo → Alumno: cada selector se limita a lo elegido
   antes, para no desplegar el padrón entero. Sin Materia (el examen abarca
   varias) ni Periodo; el total de preguntas lo pone el curso. */
function Modal({ students, groups, sucursalInicial, opcionesSucursal, onClose, onSaved }) {
  const [form, setForm] = useState({
    curso:'', area:'', sucursal: sucursalInicial && sucursalInicial !== TODAS ? sucursalInicial : '',
    groupId:'', studentId:'', tipo:tipos[0], aplicacion:'1', aciertos:'', fecha:todayISO(),
  })
  const [saving, setSaving] = useState(false)
  const [error, setError]   = useState(null)
  const set = (k, v) => setForm(f => {
    const next = { ...f, [k]: v }
    // Cambiar un eslabón invalida los que dependen de él.
    if (k === 'curso')    { next.groupId = ''; next.studentId = ''; if (v !== 'universidad') next.area = '' }
    if (k === 'sucursal') { next.groupId = ''; next.studentId = '' }
    if (k === 'groupId' || k === 'area') next.studentId = ''
    if (k === 'tipo')     next.aplicacion = '1'
    return next
  })

  const total = CURSOS[form.curso]?.total ?? null
  const gruposOpc = form.curso && form.sucursal
    ? groups.filter(g => g.sucursal === form.sucursal && cursoDeGrupo(g) === form.curso)
            .sort((a, b) => a.name.localeCompare(b.name, 'es-MX'))
    : []
  const alumnosOpc = form.groupId
    ? students.filter(s => s.groupId === form.groupId && (!form.area || String(s.universidadArea ?? '') === form.area))
              .sort((a, b) => a.name.localeCompare(b.name, 'es-MX'))
    : []
  const aplicaciones = EXAMENES.find(x => x.tipo === form.tipo)?.total ?? 1

  const handleSubmit = async e => {
    e.preventDefault()
    if (!total) { setError('Elige el curso.'); return }
    const n = Number(form.aciertos)
    if (form.aciertos === '' || !Number.isInteger(n) || n < 0 || n > total) {
      setError(`Los aciertos deben ser un número entero entre 0 y ${total}.`); return
    }
    setSaving(true); setError(null)
    const res = await saveEvaluation({
      studentId:    form.studentId,
      // `materia` es NOT NULL y es el nombre con que se ve el examen en todo
      // SIGA; se arma igual que la hoja de Calificaciones ("Simulacro base 1").
      materia:      aplicaciones > 1 ? `${form.tipo} ${form.aplicacion}` : form.tipo,
      tipo:         form.tipo,
      calificacion: n,
      calMax:       total,
      fecha:        form.fecha,
      periodo:      null,
    })
    setSaving(false)
    if (!res.ok) { setError(res.message.replace('calificación', 'cantidad de aciertos')); return }
    onSaved()
    onClose()
  }

  const vacio = (lista, sinPrevio, texto) => sinPrevio ? texto : lista.length ? 'Seleccionar…' : 'Sin opciones'

  return (
    <ModalPortal onClose={onClose} scrollable>
        <div className="flex items-center justify-between px-6 py-4"
          style={{ borderBottom:'1px solid var(--divider)' }}>
          <h2 className="text-sm font-bold" style={{ color:'var(--t1)' }}>Agregar evaluación</h2>
          <button type="button" onClick={onClose} aria-label="Cerrar"
            className="w-11 h-11 flex items-center justify-center rounded-lg transition-colors"
            style={{ color:'var(--t3)' }}
            onMouseEnter={e => e.currentTarget.style.color='var(--t1)'}
            onMouseLeave={e => e.currentTarget.style.color='var(--t3)'}>
            <X size={15}/>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className={`grid gap-3 ${form.curso === 'universidad' ? 'grid-cols-2' : 'grid-cols-1'}`}>
            <div>
              <Etiqueta htmlFor="ev-curso">Curso</Etiqueta>
              <select id="ev-curso" required value={form.curso} onChange={e=>set('curso', e.target.value)} className="input-field">
                <option value="">Seleccionar…</option>
                {Object.entries(CURSOS).map(([id, c]) => <option key={id} value={id}>{c.label}</option>)}
              </select>
            </div>
            {form.curso === 'universidad' && (
              <div>
                <Etiqueta htmlFor="ev-area">Área</Etiqueta>
                <select id="ev-area" value={form.area} onChange={e=>set('area', e.target.value)} className="input-field">
                  <option value="">Todas las áreas</option>
                  {AREAS_UNIVERSIDAD.map(a => <option key={a.id} value={String(a.id)}>{a.corto}</option>)}
                </select>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Etiqueta htmlFor="ev-sucursal">Sucursal</Etiqueta>
              <select id="ev-sucursal" required value={form.sucursal} onChange={e=>set('sucursal', e.target.value)} className="input-field">
                <option value="">Seleccionar…</option>
                {opcionesSucursal.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>
            <div>
              <Etiqueta htmlFor="ev-grupo">Grupo</Etiqueta>
              <select id="ev-grupo" required value={form.groupId} onChange={e=>set('groupId', e.target.value)}
                disabled={!form.curso || !form.sucursal} className="input-field">
                <option value="">{vacio(gruposOpc, !form.curso || !form.sucursal, 'Elige curso y sucursal')}</option>
                {gruposOpc.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
              </select>
            </div>
          </div>

          <div>
            <Etiqueta htmlFor="ev-alumno">Alumno</Etiqueta>
            <select id="ev-alumno" required value={form.studentId} onChange={e=>set('studentId', e.target.value)}
              disabled={!form.groupId} className="input-field">
              <option value="">{vacio(alumnosOpc, !form.groupId, 'Elige primero el grupo')}</option>
              {alumnosOpc.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            {form.groupId && form.area && alumnosOpc.length === 0 && (
              <p className="text-[11px] mt-1" style={{ color:'var(--t3)' }}>Nadie de este grupo tiene registrada el Área {form.area}.</p>
            )}
          </div>

          <div className={`grid gap-3 ${aplicaciones > 1 ? 'grid-cols-2' : 'grid-cols-1'}`}>
            <div>
              <Etiqueta htmlFor="ev-tipo">Tipo de evaluación</Etiqueta>
              <select id="ev-tipo" value={form.tipo} onChange={e=>set('tipo', e.target.value)} className="input-field">
                {tipos.map(t => <option key={t}>{t}</option>)}
              </select>
            </div>
            {aplicaciones > 1 && (
              <div>
                <Etiqueta htmlFor="ev-aplicacion">Aplicación</Etiqueta>
                <select id="ev-aplicacion" value={form.aplicacion} onChange={e=>set('aplicacion', e.target.value)} className="input-field">
                  {Array.from({ length: aplicaciones }, (_, i) => String(i + 1)).map(n => <option key={n} value={n}>{form.tipo} {n}</option>)}
                </select>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Etiqueta htmlFor="ev-aciertos">Aciertos obtenidos</Etiqueta>
              <input id="ev-aciertos" required type="number" inputMode="numeric" min="0" max={total ?? undefined} step="1"
                value={form.aciertos} onChange={e=>set('aciertos', e.target.value)}
                placeholder={total ? `0 a ${total}` : 'Elige el curso'} disabled={!total} className="input-field"/>
            </div>
            <div>
              <Etiqueta htmlFor="ev-total">Total de preguntas</Etiqueta>
              <input id="ev-total" readOnly tabIndex={-1} value={total ?? '—'} className="input-field"
                style={{ color:'var(--t2)' }} aria-describedby="ev-total-ayuda"/>
              <p id="ev-total-ayuda" className="text-[10px] mt-1" style={{ color:'var(--t3)' }}>Lo fija el curso.</p>
            </div>
          </div>

          <div>
            <Etiqueta htmlFor="ev-fecha">Fecha de aplicación</Etiqueta>
            <input id="ev-fecha" type="date" required value={form.fecha} onChange={e=>set('fecha', e.target.value)} className="input-field"/>
          </div>

          {error && (
            <div role="alert" className="flex items-start gap-2 rounded-lg px-3 py-2"
              style={{ background:'var(--bad-soft)', border:'1px solid var(--bad-line)' }}>
              <AlertCircle size={13} className="mt-0.5 shrink-0" style={{ color:'var(--bad)' }}/>
              <span className="text-xs" style={{ color:'var(--bad)' }}>{error}</span>
            </div>
          )}

          <div className="flex gap-3 pt-1">
            <button type="button" onClick={onClose} className="btn-secondary flex-1 justify-center">Cancelar</button>
            <button type="submit" disabled={saving} className="btn-primary flex-1 justify-center">
              {saving ? <><CheckCircle size={14}/>Guardando…</> : <><Plus size={14}/>Agregar</>}
            </button>
          </div>
        </form>
    </ModalPortal>
  )
}

/* ── Columnas ── */
const COLUMNS = [
  { key:'alumno',  label:'Alumno',       className:'flex-grow min-w-[120px] sm:min-w-[180px]' },
  { key:'examen',  label:'Examen',        className:'w-40 hidden sm:flex' },
  { key:'tipo',    label:'Tipo',          className:'w-36 hidden md:flex' },
  { key:'cal',     label:'Aciertos',      className:'w-28 sm:w-36' },
  { key:'curso',   label:'Curso',         className:'w-28 hidden xl:flex' },
  { key:'fecha',   label:'Fecha',         className:'w-24 hidden xl:flex' },
  { key:'acciones',label:'',              className:'w-10 flex justify-end' },
]

export default function Evaluations() {
  const [showModal, setShowModal] = useState(false)
  const [query, setQuery]         = useState('')
  const { sucursal: sucursalFilter, setSucursal, opcionesConTodas } = useSucursalActiva()
  const [groupFilter, setGroup]   = useState('all')
  const [buscaGrupo, setBuscaGrupo] = useState('')
  const [typeFilter, setType]     = useState('all')
  const [cursoFilter, setCursoFilter] = useState('all')
  const [areaFilter, setArea]     = useState('all')

  const [evaluations, setEvaluations] = useState([])
  const [students, setStudents]       = useState([])
  const [groups, setGroups]           = useState([])
  const [loading, setLoading]         = useState(true)
  const [loadError, setLoadError]     = useState(null)
  const [deleteFor, setDeleteFor]     = useState(null)
  const { sucursales, nombreDe } = useSucursales()

  const load = useCallback(async () => {
    try {
      const [evs, sts, grs] = await Promise.all([fetchEvaluations(), fetchStudents(), fetchGroups()])
      setEvaluations(evs)
      setStudents(sts)
      setGroups(grs)
      setLoadError(null)
    } catch {
      setLoadError('No se pudieron cargar las evaluaciones.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const groupsInSucursal = groups
    .filter(g => sucursalFilter === TODAS || g.sucursal === sucursalFilter)
    .filter(g => cursoFilter === 'all' || cursoDeGrupo(g) === cursoFilter)
  const cambiarCurso = v => { setCursoFilter(v); if (v !== 'universidad') setArea('all') }

  useEffect(() => {
    if (groupFilter !== 'all' && !groupsInSucursal.some(g => g.id === groupFilter)) setGroup('all')
  }, [sucursalFilter, groupFilter, groupsInSucursal])

  /* Se borra tras confirmar y sólo se quita de la lista si la BD aceptó: el
     borrado optimista sin confirmación hacía desaparecer filas por un clic
     accidental. */
  const handleDelete = async id => {
    await deleteEvaluation(id)
    setEvaluations(prev => prev.filter(e => e.id !== id))
  }

  // Solo exámenes; cada uno con su categoría ya resuelta.
  // Cada examen con su alumno, grupo y curso ya resueltos (una sola vez).
  const examenes = useMemo(() => {
    const alumno = new Map(students.map(s => [s.id, s]))
    const grupo  = new Map(groups.map(g => [g.id, g]))
    return evaluations.flatMap(e => {
      const categoria = categoriaDe(e.tipo)
      const s = alumno.get(e.studentId)
      if (!categoria || !s) return []
      const g = grupo.get(s.groupId)
      return [{ ...e, categoria, alumno: s, grupo: g, curso: cursoDeGrupo(g) }]
    })
  }, [evaluations, students, groups])

  /* Ordenados por sucursal → curso → grupo → alumno: antes salían por fecha y
     se mezclaban ECOEMS y Universidad de todas las sedes. */
  const filtered = examenes.filter(e => {
    const q = query.toLowerCase()
    return (e.alumno.name.toLowerCase().includes(q) || e.materia.toLowerCase().includes(q))
      && (groupFilter === 'all' || e.alumno.groupId === groupFilter)
      && (sucursalFilter === TODAS || e.grupo?.sucursal === sucursalFilter)
      && (cursoFilter === 'all' || e.curso === cursoFilter)
      && (areaFilter === 'all' || String(e.alumno.universidadArea ?? '') === areaFilter)
      && (typeFilter  === 'all' || e.categoria === typeFilter)
  }).sort((a, b) =>
    (nombreDe(a.grupo?.sucursal) ?? '').localeCompare(nombreDe(b.grupo?.sucursal) ?? '', 'es-MX')
    || (a.curso ?? '').localeCompare(b.curso ?? '')
    || (a.grupo?.name ?? '').localeCompare(b.grupo?.name ?? '', 'es-MX', { numeric:true })
    || a.alumno.name.localeCompare(b.alumno.name, 'es-MX')
    || a.materia.localeCompare(b.materia, 'es-MX', { numeric:true }))

  return (
    <div className="w-full space-y-5">
      <div>
        <h1 className="page-title">Exámenes</h1>
        <p className="text-sm mt-1" style={{ color:'var(--t3)' }}>
          Aciertos de simulacros y examen general por alumno: ECOEMS sobre 128 preguntas, Universidad sobre 120.
        </p>
      </div>

      {showModal && (
        <Modal students={students} groups={groups} sucursalInicial={sucursalFilter}
          opcionesSucursal={opcionesConTodas.filter(o => o.value !== TODAS)}
          onClose={() => setShowModal(false)} onSaved={load}/>
      )}
      {deleteFor && (
        <ConfirmDialog
          title="Eliminar evaluación"
          message={`Se eliminará el resultado de ${deleteFor.alumno?.name ?? 'este alumno'} en ${deleteFor.materia} (${textoAciertos(deleteFor)}).`}
          detail="Esta acción no se puede deshacer."
          onConfirm={() => handleDelete(deleteFor.id)}
          onClose={() => setDeleteFor(null)}
        />
      )}

      <KpiGrid cols={4}>
        {EXAMENES.map(({ tipo, total, icon, desc }) => {
          const capturados = examenes.filter(e => e.categoria === tipo
            && (sucursalFilter === TODAS || e.grupo?.sucursal === sucursalFilter)
            && (cursoFilter === 'all' || e.curso === cursoFilter)).length
          const activo = typeFilter === tipo
          return (
            <KpiCard key={tipo} variant="surface" icon={icon} tone={activo ? 'info' : 'neutral'}
              label={tipo} value={total ?? capturados} sub={`${desc} · ${capturados} registros`}
              onClick={() => setType(activo ? 'all' : tipo)}
              className={activo ? 'ring-2 ring-[var(--accent)]' : ''}/>
          )
        })}
      </KpiGrid>

      {/* Toolbar */}
      <BarraFiltros
        filtros={[
          { id:'sucursal', label:'Sucursal', value:sucursalFilter, onChange:setSucursal,
            porDefecto:sucursalFilter, options:opcionesConTodas },
          { id:'curso', label:'Curso', value:cursoFilter, onChange:cambiarCurso, porDefecto:'all',
            options:[{ value:'all', label:'Todos los cursos' }, ...Object.entries(CURSOS).map(([id, c]) => ({ value:id, label:c.label }))] },
          ...(cursoFilter === 'universidad' ? [{ id:'area', label:'Área', value:areaFilter, onChange:setArea, porDefecto:'all',
            options:[{ value:'all', label:'Todas las áreas' }, ...AREAS_UNIVERSIDAD.map(a => ({ value:String(a.id), label:a.corto, corto:String(a.id) }))] }] : []),
          { id:'grupo', label:'Grupo', tipo:'grupo', value:groupFilter, onChange:setGroup,
            porDefecto:'all', grupos:groupsInSucursal, query:buscaGrupo, onQuery:setBuscaGrupo,
            nombreDe },
          // El tipo lo eligen las tarjetas de arriba; aquí sólo queda su ficha.
          { id:'tipo', label:'Tipo', value:typeFilter, onChange:setType, porDefecto:'all', enPanel:false,
            options:[{ value:'all', label:'Todos los exámenes' }, ...EXAMENES.map(x => ({ value:x.tipo, label:x.tipo }))] },
        ]}
        busqueda={{ value: query, onChange: setQuery, placeholder:'Buscar alumno o examen…',
          coincidencias: students.map(s => ({ id: s.id, label: s.name, sub: groups.find(g => g.id === s.groupId)?.name ?? '' })) }}
        resumen={loading ? 'Cargando…' : `${filtered.length} examen(es)`}
        acciones={
          <button onClick={() => setShowModal(true)} disabled={loading || students.length === 0}
            className="btn-primary flex-shrink-0">
            <Plus size={14}/> <span className="hidden sm:inline">Agregar evaluación</span>
          </button>
        }/>

      {loadError && (
        <div role="alert" className="card p-4 flex flex-col sm:flex-row sm:items-center gap-3 justify-between"
          style={{ background:'var(--bad-soft)', borderColor:'var(--bad-line)' }}>
          <span className="text-sm flex items-center gap-2" style={{ color:'var(--bad)' }}>
            <AlertCircle size={14}/>{loadError}
          </span>
          <button onClick={() => { setLoading(true); load() }} className="btn-secondary min-h-11 justify-center">Reintentar</button>
        </div>
      )}

      {/* Tabla */}
      <DataTable columns={COLUMNS} isEmpty={!loading && !loadError && filtered.length === 0}
        emptyText={examenes.length === 0
          ? 'Aún no hay exámenes capturados. Registra los aciertos en la hoja de Calificaciones o con “Agregar evaluación”.'
          : 'No hay exámenes para los filtros seleccionados.'}>
        {loading ? <SkeletonRows/> : (
        <ProgressiveList items={filtered} sizes={{ mobile: 10, tablet: 15, desktop: 20 }} emptyLabel="Ningún examen coincide con el filtro.">
        {e => {
          const s  = e.alumno
          const tono = tonoAciertos(Number(e.calificacion), Number(e.calMax))
          return (
            <DataTableRow key={e.id} cells={[
              {
                className: 'flex-grow min-w-[120px] sm:min-w-[180px]',
                content: <DataTableAvatar
                  initials={s?.name.split(' ').slice(0,2).map(n=>n[0]).join('') ?? '?'}
                  avatarSrc={s?.avatarSrc}
                  fotoPath={s?.fotoPath}
                  name={s?.name ?? '—'}
                  sub={[e.grupo?.name, e.grupo?.sucursal && nombreDe(e.grupo.sucursal)].filter(Boolean).join(' · ')}
                />,
              },
              {
                className: 'w-40 hidden sm:flex',
                content: <span className="text-sm font-medium truncate" style={{ color:'var(--t1)' }}>{e.materia}</span>,
              },
              {
                className: 'w-36 hidden md:flex',
                content: (
                  <span className="badge" style={{ background:'var(--soft-bg)', color:'var(--t2)' }}>
                    {e.categoria}
                  </span>
                ),
              },
              {
                className: 'w-28 sm:w-36',
                content: (
                  <span className="inline-flex items-center justify-center h-6 sm:h-7 px-1.5 sm:px-2 rounded-lg text-[11px] sm:text-xs font-bold tabular-nums whitespace-nowrap"
                    style={{ background:tono.bg, color:tono.fg, border:`1px solid ${tono.line}` }}>
                    {textoAciertos(e)}
                  </span>
                ),
              },
              {
                className: 'w-28 hidden xl:flex',
                content: <span className="text-xs" style={{ color:'var(--t3)' }}>
                  {CURSOS[e.curso]?.label ?? '—'}{e.curso === 'universidad' && s?.universidadArea ? ` · Área ${s.universidadArea}` : ''}
                </span>,
              },
              {
                className: 'w-24 hidden xl:flex',
                content: <span className="text-xs font-mono" style={{ color:'var(--t3)' }}>{e.fecha}</span>,
              },
              {
                className: 'w-10 flex justify-end',
                content: (
                  <button onClick={() => setDeleteFor(e)} title="Eliminar evaluación" aria-label="Eliminar evaluación"
                    className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center transition-colors"
                    style={{ color:'var(--t2)', background:'var(--soft-bg)', border:'1px solid var(--card-border)' }}
                    onMouseEnter={ev => ev.currentTarget.style.color='var(--bad)'}
                    onMouseLeave={ev => ev.currentTarget.style.color='var(--t2)'}>
                    <Trash2 size={14}/>
                  </button>
                ),
              },
            ]}/>
          )
        }}
        </ProgressiveList>
        )}
      </DataTable>
    </div>
  )
}
