import { useState, useMemo, useEffect } from 'react'
import { Card, Badge, Button, Icon, AnimatedSelect, SearchInput } from '@/shared/components/ui'
import { AnimatePresence } from 'motion/react'
import { OdontogramView } from './OdontogramView'
import { imprimirRecetaMedica } from '../utils/imprimirReceta'
import type {
  EvolucionClinicaResponse,
  HistoriaClinicaResponse,
  OdontogramaResponse,
  CondicionOdontograma,
  PiezaDentalCatalogoItem,
  DocumentoClinico,
  RecetaClinica,
} from '../api/clinicalApi'
import type { PacienteResponse } from '../api/patientsApi'
import type { PlanTratamientoResponse } from '../api/tratamientoApi'

export type SubTabAtencion =
  | 'ANAMNESIS'
  | 'ODONTOGRAMA'
  | 'EVOLUCION'
  | 'PLAN_RECETA'
  | 'DOCUMENTOS'

interface HistorialAtencionesViewProps {
  evoluciones: EvolucionClinicaResponse[]
  historia?: HistoriaClinicaResponse | null
  paciente: PacienteResponse | null
  odontograma: OdontogramaResponse | null
  condiciones: CondicionOdontograma[]
  piezasCatalogo?: PiezaDentalCatalogoItem[]
  planesTratamiento: PlanTratamientoResponse[]
  documentos: DocumentoClinico[]
  recetas: RecetaClinica[]
  citaInicialId?: number | null
  onVerHistoriaGeneral?: () => void
}

const OPCIONES_FILTRO_ATENCIONES = [
  { value: 'TODAS', label: 'Todas las atenciones' },
  { value: 'CON_RECETA', label: 'Con receta prescrita' },
  { value: 'CON_DOCS', label: 'Con radiografías / docs' },
] as const

function formatearFecha(fechaStr?: string | null): string {
  if (!fechaStr) return 'Fecha no registrada'
  try {
    const d = new Date(fechaStr.includes('T') ? fechaStr : `${fechaStr.slice(0, 10)}T12:00:00`)
    return d.toLocaleDateString('es-PE', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })
  } catch {
    return fechaStr.slice(0, 10)
  }
}

function formatearHora(fechaStr?: string | null): string {
  if (!fechaStr) return 'Hora no registrada'
  try {
    const d = new Date(fechaStr)
    return d.toLocaleTimeString('es-PE', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    })
  } catch {
    return '10:00 a. m.'
  }
}

function ArchivoClinicoThumbnail({
  url,
  nombre,
  tipo,
  tipoMime,
}: {
  url?: string
  nombre: string
  tipo: string
  tipoMime?: string
}) {
  const [errorCarga, setErrorCarga] = useState(false)
  const [cargado, setCargado] = useState(false)
  const esPdf = tipoMime === 'application/pdf' || /\.pdf$/i.test(nombre)

  return (
    <div className="relative aspect-video bg-slate-950 cursor-pointer overflow-hidden flex items-center justify-center select-none">
      {esPdf ? (
        url && !errorCarga ? (
          <div className="w-full h-full relative overflow-hidden bg-white">
            <iframe
              src={`${url}#toolbar=0&navpanes=0&scrollbar=0&view=Fit`}
              title={nombre}
              onError={() => setErrorCarga(true)}
              className="w-full h-full pointer-events-none border-0"
              tabIndex={-1}
            />
            {/* Badge flotante tipo PDF */}
            <div className="absolute top-2 left-2 z-10 px-1.5 py-0.5 rounded bg-rose-600/90 text-white text-[10px] font-bold tracking-wider flex items-center gap-1 shadow">
              <Icon name="fileText" size={10} />
              <span>PDF</span>
            </div>
          </div>
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-b from-rose-950/40 via-slate-950 to-slate-900 p-4 text-center">
            <div className="size-10 rounded-xl bg-rose-950/70 text-rose-400 flex items-center justify-center mb-1.5 border border-rose-800/50 shadow-inner">
              <Icon name="fileText" size={20} />
            </div>
            <span className="text-[11px] font-semibold text-slate-300 max-w-[200px] truncate">
              {nombre}
            </span>
            <span className="text-[10px] text-rose-400 font-medium tracking-wider mt-0.5 uppercase">
              {tipo.replace(/_/g, ' ')} · DOCUMENTO
            </span>
          </div>
        )
      ) : (
        <>
          {url && !errorCarga ? (
            <img
              src={url}
              alt={nombre}
              onLoad={() => setCargado(true)}
              onError={() => setErrorCarga(true)}
              className={`w-full h-full object-cover group-hover:scale-105 transition-transform duration-200 ${
                cargado ? 'opacity-100' : 'opacity-0'
              }`}
            />
          ) : null}

          {/* Visor clínico si no hay imagen o falla la carga */}
          {(!url || errorCarga || !cargado) && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-b from-slate-900 via-slate-950 to-slate-900 p-4 text-center">
              <div className="size-10 rounded-xl bg-cyan-950/70 text-cyan-400 flex items-center justify-center mb-1.5 border border-cyan-800/50 shadow-inner">
                <Icon name="image" size={20} />
              </div>
              <span className="text-[11px] font-semibold text-slate-300 max-w-[200px] truncate">
                {nombre}
              </span>
              <span className="text-[10px] text-cyan-400 font-medium tracking-wider mt-0.5 uppercase">
                {tipo.replace(/_/g, ' ')}
              </span>
            </div>
          )}
        </>
      )}

      {/* Overlay de hover */}
      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2 text-white backdrop-blur-[1px] z-20">
        <Icon name={esPdf ? 'fileText' : 'search'} size={18} />
        <span className="text-xs font-bold">{esPdf ? 'Ver Documento' : 'Abrir Visor'}</span>
      </div>
    </div>
  )
}

export function HistorialAtencionesView({
  evoluciones,
  historia,
  paciente,
  odontograma,
  condiciones,
  piezasCatalogo = [],
  planesTratamiento,
  documentos,
  recetas,
  citaInicialId,
  onVerHistoriaGeneral,
}: HistorialAtencionesViewProps) {
  // Lista de atenciones ordenadas cronológicamente (más recientes primero)
  const atencionesOrdenadas = useMemo(() => {
    return [...evoluciones].sort((a, b) => {
      const fa = new Date(a.fecha).getTime()
      const fb = new Date(b.fecha).getTime()
      return fb - fa
    })
  }, [evoluciones])

  // Selección de atención activa
  const [atencionSeleccionadaId, setAtencionSeleccionadaId] = useState<number | null>(() => {
    if (citaInicialId) {
      const encontrada = atencionesOrdenadas.find(
        e => e.citaId === citaInicialId || e.id === citaInicialId
      )
      if (encontrada) return encontrada.id
    }
    return atencionesOrdenadas.length > 0 ? atencionesOrdenadas[0].id : null
  })

  // Sincronizar si cambia citaInicialId desde afuera
  useEffect(() => {
    if (citaInicialId) {
      const encontrada = atencionesOrdenadas.find(
        e => e.citaId === citaInicialId || e.id === citaInicialId
      )
      if (encontrada) {
        setAtencionSeleccionadaId(encontrada.id)
      }
    } else if (atencionSeleccionadaId === null && atencionesOrdenadas.length > 0) {
      setAtencionSeleccionadaId(atencionesOrdenadas[0].id)
    }
  }, [citaInicialId, atencionesOrdenadas, atencionSeleccionadaId])

  // Subtab activo dentro del visor de la atención (por defecto Motivo y Anamnesis)
  const [subTabActivo, setSubTabActivo] = useState<SubTabAtencion>('ANAMNESIS')

  // Filtros del panel izquierdo
  const [busqueda, setBusqueda] = useState('')
  const [filtroTipo, setFiltroTipo] = useState<'TODAS' | 'CON_RECETA' | 'CON_DOCS'>('TODAS')

  // Atenciones filtradas
  const atencionesFiltradas = useMemo(() => {
    return atencionesOrdenadas.filter(at => {
      const q = busqueda.trim().toLowerCase()
      if (q) {
        const fechaTexto = formatearFecha(at.fecha).toLowerCase()
        const matchFecha = fechaTexto.includes(q) || at.fecha.toLowerCase().includes(q)
        const matchDoc = (at.odontologoNombre || '').toLowerCase().includes(q)
        const matchDiag = (at.diagnostico || '').toLowerCase().includes(q)
        const matchProc = (at.procedimiento || '').toLowerCase().includes(q)
        const matchObs = (at.observaciones || '').toLowerCase().includes(q)
        const matchInd = (at.indicaciones || '').toLowerCase().includes(q)
        const matchCita =
          String(at.citaId || at.id).includes(q) ||
          `nd-${String(at.citaId || at.id).padStart(6, '0')}`.includes(q)

        if (!matchDoc && !matchDiag && !matchProc && !matchCita && !matchFecha && !matchObs && !matchInd) {
          return false
        }
      }

      if (filtroTipo === 'CON_RECETA') {
        const tieneReceta =
          Boolean(at.indicaciones?.includes('[Receta Médica]:')) ||
          recetas.some(r => r.citaId === at.citaId)
        if (!tieneReceta) return false
      }

      if (filtroTipo === 'CON_DOCS') {
        const tieneDoc = documentos.some(d => d.citaId === at.citaId)
        if (!tieneDoc) return false
      }

      return true
    })
  }, [atencionesOrdenadas, busqueda, filtroTipo, recetas, documentos])

  // Objeto de la atención actualmente seleccionada
  const atencionActiva = useMemo(() => {
    return atencionesOrdenadas.find(e => e.id === atencionSeleccionadaId) || atencionesOrdenadas[0] || null
  }, [atencionesOrdenadas, atencionSeleccionadaId])

  // Descomposición inteligente de observaciones clínicas (Motivo vs Anamnesis vs Nota de Evolución)
  const motivoConsultaTexto = useMemo(() => {
    if (atencionActiva?.observaciones) {
      const match = atencionActiva.observaciones.match(
        /\[Motivo de consulta\]:\s*([\s\S]*?)(?=\n\n\[(?:Anamnesis \/ Enfermedad actual|Nota de evolución)\]:|$)/,
      )
      if (match && match[1].trim()) return match[1].trim()
    }
    return historia?.motivoConsulta || null
  }, [atencionActiva, historia])

  const anamnesisTexto = useMemo(() => {
    if (!atencionActiva?.observaciones) return null
    const match = atencionActiva.observaciones.match(
      /\[Anamnesis \/ Enfermedad actual\]:\s*([\s\S]*?)(?=\n\n\[(?:Motivo de consulta|Nota de evolución)\]:|$)/,
    )
    if (match) return match[1].trim()
    return (
      atencionActiva.observaciones
        .replace(/\[Motivo de consulta\]:\s*[\s\S]*?(?=\n\n\[|$)/, '')
        .trim() || null
    )
  }, [atencionActiva])

  const notaEvolucionTexto = useMemo(() => {
    if (!atencionActiva?.observaciones) return null
    const match = atencionActiva.observaciones.match(
      /\[Nota de evolución\]:\s*([\s\S]*?)(?=\n\n\[(?:Motivo de consulta|Anamnesis \/ Enfermedad actual)\]:|$)/,
    )
    if (match && match[1].trim()) return match[1].trim()
    const limpio = atencionActiva.observaciones
      .replace(/\[Motivo de consulta\]:\s*[\s\S]*?(?=\n\n\[|$)/, '')
      .replace(/\[Anamnesis \/ Enfermedad actual\]:\s*[\s\S]*?(?=\n\n\[|$)/, '')
      .trim()
    return limpio || atencionActiva.observaciones
  }, [atencionActiva])

  // Alergias y antecedentes del paciente para el tab de anamnesis
  const alergiasLista = useMemo(() => {
    const raw = (historia?.alergias || '').trim()
    if (!raw || raw.toLowerCase().startsWith('no ') || raw.toLowerCase().startsWith('ningun')) return []
    return raw.split(/[,;\n]+/).map(s => s.trim()).filter(Boolean)
  }, [historia?.alergias])

  const antecedentesMedicosLista = useMemo(() => {
    const raw = (historia?.antecedentesMedicos || '').trim()
    if (!raw || raw.toLowerCase().startsWith('no ') || raw.toLowerCase().startsWith('ningun')) return []
    return raw.split(/[,;\n]+/).map(s => s.trim()).filter(Boolean)
  }, [historia?.antecedentesMedicos])

  // Estados para visor de documentos y radiografías
  const [filtroTipoDoc, setFiltroTipoDoc] = useState<string>('TODOS')
  const [docSeleccionadoViewer, setDocSeleccionadoViewer] = useState<DocumentoClinico | null>(null)
  const [viewerZoom, setViewerZoom] = useState(1)
  const [viewerRotacion, setViewerRotacion] = useState(0)
  const [viewerInvertido, setViewerInvertido] = useState(false)

  // Documentos asociados a esta atención específica o al paciente
  const documentosAtencion = useMemo(() => {
    if (!atencionActiva) return documentos
    const deCita = documentos.filter(d => d.citaId === atencionActiva.citaId)
    return deCita
  }, [documentos, atencionActiva])

  // Documentos filtrados para la galería radiográfica
  const docsFiltrados = useMemo(() => {
    if (filtroTipoDoc === 'TODOS') return documentosAtencion
    if (filtroTipoDoc === 'CONSENTIMIENTO_INFORMADO') {
      return documentosAtencion.filter(
        d => d.tipoDocumento === 'CONSENTIMIENTO_INFORMADO' || d.tipoDocumento === 'INFORME'
      )
    }
    return documentosAtencion.filter(d => d.tipoDocumento === filtroTipoDoc)
  }, [documentosAtencion, filtroTipoDoc])

  // Recetas asociadas a esta atención
  const recetasAtencion = useMemo(() => {
    if (!atencionActiva) return []
    return recetas.filter(r => r.citaId === atencionActiva.citaId)
  }, [recetas, atencionActiva])

  // Número formateado de cita (ej. ND-000024)
  const codigoCita = atencionActiva
    ? `ND-${String(atencionActiva.citaId || atencionActiva.id).padStart(6, '0')}`
    : 'ND-000000'

  return (
    <div className="space-y-4 pt-2">
      {/* CABECERA DE LA PESTAÑA */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-1 border-b border-line/60">
        <div>
          <h1 className="text-xl font-bold text-ink tracking-tight flex items-center gap-2">
            <Icon name="clock" size={20} className="text-brand" />
            Historial de atenciones
          </h1>
          <p className="text-xs text-muted mt-0.5">
            Consulta las atenciones odontológicas y los registros clínicos de cada cita.
          </p>
        </div>

        {atencionesOrdenadas.length > 0 && (
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-brand bg-blue-50 border border-blue-200/80 rounded-lg px-2.5 py-1">
              {atencionesOrdenadas.length} {atencionesOrdenadas.length === 1 ? 'atención finalizada' : 'atenciones finalizadas'}
            </span>
          </div>
        )}
      </div>

      {atencionesOrdenadas.length === 0 ? (
        /* ESTADO VACÍO CUANDO NO HAY ATENCIONES */
        <Card className="p-12 text-center space-y-3 bg-white">
          <div className="size-14 rounded-2xl bg-slate-100 text-muted mx-auto flex items-center justify-center">
            <Icon name="calendar" size={28} />
          </div>
          <h3 className="text-base font-bold text-ink">No hay atenciones registradas aún</h3>
          <p className="text-xs text-muted max-w-md mx-auto leading-relaxed">
            Cuando el odontólogo finalice una atención clínica en el sillón dental, se archivará automáticamente en este historial con su motivo, odontograma, evolución y recetas.
          </p>
          {onVerHistoriaGeneral && (
            <Button variant="outline" size="sm" onClick={onVerHistoriaGeneral} className="mt-2">
              Ver historia clínica general
            </Button>
          )}
        </Card>
      ) : (
        /* LAYOUT EN 2 COLUMNAS (MASTER-DETAIL) */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* COLUMNA IZQUIERDA: LISTA DE ATENCIONES (4 COLS EN LG, FIJA AL SCROLLEAR) */}
          <div className="lg:col-span-4 xl:col-span-4 space-y-3 lg:sticky lg:top-4 lg:self-start">
            <Card className="p-4 bg-white border border-line shadow-xs space-y-3 lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto">
              <div className="flex items-center justify-between pb-2 border-b border-line/70">
                <div>
                  <h3 className="text-sm font-bold text-ink">Atenciones registradas</h3>
                  <p className="text-[11px] text-muted">
                    {atencionesOrdenadas.length} {atencionesOrdenadas.length === 1 ? 'atención finalizada' : 'atenciones finalizadas'}
                  </p>
                </div>
              </div>

              {/* Buscador oficial del Design System */}
              <SearchInput
                value={busqueda}
                onChange={e => setBusqueda(e.target.value)}
                onClear={() => setBusqueda('')}
                placeholder="Buscar atención..."
                className="w-full text-xs min-w-0"
              />

              {/* Selector oficial animado del Design System */}
              <AnimatedSelect
                value={filtroTipo}
                options={OPCIONES_FILTRO_ATENCIONES}
                onChange={val => setFiltroTipo(val as any)}
                placeholder="Filtrar atenciones"
                className="w-full text-xs"
              />

              <div className="pt-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-muted block mb-2">
                  Más recientes primero
                </span>

                {/* Lista interactiva de tarjetas */}
                <div className="space-y-2 max-h-[620px] overflow-y-auto pr-0.5 no-scrollbar">
                  {atencionesFiltradas.length === 0 ? (
                    <p className="text-xs text-muted text-center py-6 italic">
                      No se encontraron atenciones con ese criterio.
                    </p>
                  ) : (
                    atencionesFiltradas.map(item => {
                      const seleccionada = item.id === atencionActiva?.id
                      const itemCod = `ND-${String(item.citaId || item.id).padStart(6, '0')}`

                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setAtencionSeleccionadaId(item.id)}
                          className={`w-full text-left p-3.5 rounded-xl border transition-all cursor-pointer relative ${
                            seleccionada
                              ? 'border-brand bg-blue-50/50 shadow-xs border-l-4 border-l-brand'
                              : 'border-line bg-white hover:bg-slate-50/80 hover:border-slate-300'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1 mb-1">
                            <span className="text-xs font-bold text-ink flex items-center gap-1.5">
                              <Icon name="calendar" size={13} className={seleccionada ? 'text-brand' : 'text-muted'} />
                              {formatearFecha(item.fecha)}
                            </span>
                            <span className="text-[10px] text-muted font-medium">
                              {itemCod}
                            </span>
                          </div>

                          <h4 className="text-xs font-bold text-ink truncate mb-1">
                            {item.procedimiento || item.diagnostico || 'Consulta odontológica'}
                          </h4>

                          <p className="text-[11px] text-ink-soft truncate mb-2">
                            {item.odontologoNombre || 'Tratante'}
                          </p>

                          <div className="flex items-center justify-between pt-1 border-t border-line/50">
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200/60">
                              <span className="size-1 rounded-full bg-emerald-500" />
                              Finalizada
                            </span>
                            {seleccionada && (
                              <span className="text-[10px] font-bold text-brand flex items-center gap-0.5">
                                Viendo ahora
                                <Icon name="chevronRight" size={12} />
                              </span>
                            )}
                          </div>
                        </button>
                      )
                    })
                  )}
                </div>
              </div>
            </Card>
          </div>

          {/* COLUMNA DERECHA: VISOR DE LA ATENCIÓN (8 COLS EN LG) */}
          <div className="lg:col-span-8 xl:col-span-8 space-y-4">
            {atencionActiva && (
              <Card className="bg-white border border-line shadow-xs rounded-2xl overflow-hidden p-0">
                {/* 1. HEADER DE LA ATENCIÓN (Homologado con Hero oscuro #01031c) */}
                <div className="p-5 sm:p-6 bg-[#01031c] text-white space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <span className="inline-flex items-center rounded-lg border border-white/15 bg-white/10 px-2.5 py-1 text-xs font-semibold text-white/95">
                      Cita odontológica · N.º {codigoCita}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-950 bg-emerald-200 px-2.5 py-1 rounded-lg">
                        <Icon name="checkCircle" size={13} className="text-emerald-800" />
                        Atención finalizada
                      </span>
                      <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-2.5 py-1 text-xs font-semibold text-white/80">
                        <Icon name="shield" size={12} />
                        Solo lectura
                      </span>
                    </div>
                  </div>

                  <div>
                    <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
                      {atencionActiva.procedimiento || atencionActiva.diagnostico || 'Consulta odontológica'}
                    </h2>
                    <p className="text-xs text-white/70 mt-0.5 font-medium">
                      Odontología General ·{' '}
                      {paciente?.sedeRegistroNombre
                        ? paciente.sedeRegistroNombre.toLowerCase().startsWith('sede')
                          ? paciente.sedeRegistroNombre
                          : `Sede ${paciente.sedeRegistroNombre}`
                        : 'Sede Principal'}
                    </p>
                  </div>

                  {/* Fila de metadatos rápidos */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-white/10 text-xs">
                    <div className="rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-white/60 block mb-0.5">
                        Fecha de atención
                      </span>
                      <p className="font-bold text-white">
                        {formatearFecha(atencionActiva.fecha)}
                      </p>
                    </div>

                    <div className="rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-white/60 block mb-0.5">
                        Hora de atención
                      </span>
                      <p className="font-bold text-white">
                        {formatearHora(atencionActiva.fecha)}
                      </p>
                    </div>

                    <div className="rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-white/60 block mb-0.5">
                        Odontólogo responsable
                      </span>
                      <p className="font-bold text-white truncate">
                        {atencionActiva.odontologoNombre
                          ? atencionActiva.odontologoNombre.startsWith('Dr')
                            ? atencionActiva.odontologoNombre
                            : `Dr(a). ${atencionActiva.odontologoNombre}`
                          : 'Dr(a). Tratante'}
                      </p>
                      {atencionActiva.numeroColegiatura && (
                        <p className="text-[10px] text-white/60">
                          COP: {atencionActiva.numeroColegiatura}
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {/* 2. SUB-TABS DE LA ATENCIÓN (DISEÑO TIPO IMAGEN 4 / 1 Y 3) */}
                <div className="p-4 sm:p-5 border-b border-line bg-white">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-muted block mb-2">
                    Modo de consulta de una atención finalizada
                  </span>

                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    {[
                      { id: 'ANAMNESIS', label: 'Motivo y anamnesis', icon: 'fileText' },
                      { id: 'ODONTOGRAMA', label: 'Odontograma', icon: 'tooth' },
                      { id: 'EVOLUCION', label: 'Evolución', icon: 'activity' },
                      { id: 'PLAN_RECETA', label: 'Plan y receta', icon: 'clipboard' },
                      { id: 'DOCUMENTOS', label: 'Documentos', icon: 'folder' },
                    ].map(tab => {
                      const activo = subTabActivo === tab.id
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setSubTabActivo(tab.id as SubTabAtencion)}
                          className={`p-2.5 sm:p-3 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-1.5 ${
                            activo
                              ? 'border-brand bg-blue-50/70 text-brand font-bold shadow-2xs ring-1 ring-brand/20'
                              : 'border-line bg-canvas hover:bg-white text-ink-soft hover:text-ink font-semibold'
                          }`}
                        >
                          <Icon name={tab.icon as any} size={18} className={activo ? 'text-brand' : 'text-muted'} />
                          <span className="text-xs leading-tight line-clamp-1">
                            {tab.label}
                          </span>
                        </button>
                      )
                    })}
                  </div>

                  <p className="text-[11px] text-muted flex items-center gap-1.5 mt-3 pt-2 border-t border-line/40">
                    <Icon name="shield" size={12} className="text-muted shrink-0" />
                    <span>Visualización exclusiva de los datos registrados durante la atención.</span>
                  </p>
                </div>

                {/* 3. CONTENIDO DEL SUB-TAB SELECCIONADO */}
                <div className="p-5 sm:p-6 space-y-5">
                  {/* SUBTAB 1: MOTIVO Y ANAMNESIS */}
                  {subTabActivo === 'ANAMNESIS' && (
                    <div className="space-y-4">
                      {/* Tarjeta: Motivo de consulta y anamnesis */}
                      <div className="rounded-xl border border-line bg-slate-50/50 p-4 sm:p-5 space-y-3.5">
                        <div className="flex items-center gap-2.5 pb-2.5 border-b border-line">
                          <div className="size-8 rounded-lg bg-blue-50 text-brand flex items-center justify-center shrink-0">
                            <Icon name="fileText" size={16} />
                          </div>
                          <div>
                            <h3 className="text-sm font-bold text-ink">Motivo de consulta y anamnesis</h3>
                            <p className="text-xs text-muted">Información registrada por el odontólogo durante la atención</p>
                          </div>
                        </div>

                        <div>
                          <span className="text-[11px] font-bold uppercase tracking-wider text-muted block mb-1">
                            Motivo de consulta
                          </span>
                          <p className="text-xs sm:text-sm font-semibold text-ink bg-white p-3 rounded-lg border border-line">
                            {motivoConsultaTexto || (
                              <span className="text-muted italic font-normal">Sin motivo de consulta registrado</span>
                            )}
                          </p>
                        </div>

                        <div>
                          <span className="text-[11px] font-bold uppercase tracking-wider text-muted block mb-1">
                            Enfermedad actual / anamnesis
                          </span>
                          <p className="text-xs sm:text-sm text-ink bg-white p-3 rounded-lg border border-line leading-relaxed whitespace-pre-line">
                            {anamnesisTexto || (
                              <span className="text-muted italic font-normal">Sin anamnesis registrada en esta atención</span>
                            )}
                          </p>
                        </div>
                      </div>

                      {/* Tarjeta: Información clínica al momento de la atención */}
                      <div className="rounded-xl border border-line bg-slate-50/50 p-4 sm:p-5 space-y-3.5">
                        <div className="flex items-center gap-2.5 pb-2.5 border-b border-line">
                          <div className="size-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                            <Icon name="shieldCheck" size={16} />
                          </div>
                          <div>
                            <h3 className="text-sm font-bold text-ink">Información clínica al momento de la atención</h3>
                            <p className="text-xs text-muted">Registro histórico de los antecedentes considerados</p>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                          <div>
                            <span className="text-[11px] font-bold uppercase tracking-wider text-muted block mb-1.5">
                              Alergias registradas
                            </span>
                            {alergiasLista.length > 0 ? (
                              <div className="flex flex-wrap gap-1.5">
                                {alergiasLista.map((al, idx) => (
                                  <span key={idx} className="rounded-lg bg-red-50 border border-red-200 px-2 py-0.5 text-xs font-bold text-red-700">
                                    {al}
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <p className="text-muted italic bg-white p-2.5 rounded-lg border border-line">
                                Sin alergias conocidas reportadas.
                              </p>
                            )}
                          </div>

                          <div>
                            <span className="text-[11px] font-bold uppercase tracking-wider text-muted block mb-1.5">
                              Antecedentes médicos
                            </span>
                            {antecedentesMedicosLista.length > 0 ? (
                              <div className="flex flex-wrap gap-1.5">
                                {antecedentesMedicosLista.map((pat, idx) => (
                                  <span key={idx} className="rounded-lg bg-slate-100 border border-slate-200 px-2 py-0.5 text-xs font-bold text-slate-700">
                                    {pat}
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <p className="text-muted italic bg-white p-2.5 rounded-lg border border-line">
                                Sin antecedentes médicos sistémicos registrados.
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* SUBTAB 2: ODONTOGRAMA */}
                  {subTabActivo === 'ODONTOGRAMA' && (
                    <div className="space-y-4">
                      <div className="rounded-xl border border-line bg-slate-50/50 p-4 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                          <div className="size-8 rounded-lg bg-blue-50 text-brand flex items-center justify-center shrink-0">
                            <Icon name="tooth" size={16} />
                          </div>
                          <div>
                            <h3 className="text-sm font-bold text-ink">Odontograma clínico del paciente</h3>
                            <p className="text-xs text-muted">Mapeo gráfico dental y hallazgos registrados</p>
                          </div>
                        </div>
                        <span className="text-xs font-bold text-brand bg-blue-50 border border-blue-200 px-2.5 py-1 rounded-lg">
                          {odontograma?.piezas?.length || 0} piezas con hallazgo
                        </span>
                      </div>

                      <div className="rounded-2xl border border-line p-3 bg-white">
                        <OdontogramView
                          odontograma={odontograma}
                          condiciones={condiciones}
                          piezasCatalogo={piezasCatalogo}
                          readOnly={true}
                          onActualizarPieza={async () => {}}
                          onLimpiarPieza={async () => {}}
                        />
                      </div>

                      {/* SEPARACIÓN DE HALLAZGOS: EN ESTA ATENCIÓN VS PREEXISTENTES */}
                      {odontograma?.piezas && odontograma.piezas.length > 0 && (() => {
                        const deEstaCita = odontograma.piezas.filter(
                          p => atencionActiva.citaId && p.citaId === atencionActiva.citaId,
                        )
                        const preexistentes = odontograma.piezas.filter(
                          p => !atencionActiva.citaId || p.citaId !== atencionActiva.citaId,
                        )
                        return (
                          <div className="space-y-4">
                            <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4">
                              <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                                Hallazgos registrados en esta atención ({deEstaCita.length})
                              </h4>
                              {deEstaCita.length > 0 ? (
                                <div className="mt-2.5 overflow-x-auto rounded-xl border border-emerald-200/80 bg-white">
                                  <table className="w-full text-left text-xs">
                                    <thead className="bg-emerald-50/70 text-[11px] font-semibold text-emerald-900 border-b border-emerald-200/80">
                                      <tr>
                                        <th className="px-3.5 py-2">Pieza</th>
                                        <th className="px-3.5 py-2">Condición clínica</th>
                                        <th className="px-3.5 py-2">Área afectada</th>
                                        <th className="px-3.5 py-2">Observación</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-line">
                                      {deEstaCita.map((p, idx) => (
                                        <tr key={`cita-${p.numeroPieza}-${p.superficie || 'GENERAL'}-${idx}`}>
                                          <td className="px-3.5 py-2 font-bold text-ink">N° {p.numeroPieza}</td>
                                          <td className="px-3.5 py-2 font-semibold text-ink">{p.nombreCondicion}</td>
                                          <td className="px-3.5 py-2 text-ink-soft">
                                            {p.superficie && p.superficie !== 'GENERAL' ? `Cara ${p.superficie.toLowerCase()}` : 'Toda la pieza'}
                                          </td>
                                          <td className="px-3.5 py-2 text-ink-soft">{p.observacion || 'Sin observaciones'}</td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              ) : (
                                <p className="mt-2 text-xs text-emerald-900/70">
                                  No se registraron hallazgos nuevos en esta atención.
                                </p>
                              )}
                            </div>

                            <div className="rounded-xl border border-line bg-slate-50/60 p-4">
                              <h4 className="text-xs font-bold uppercase tracking-wider text-ink-soft">
                                Hallazgos preexistentes de citas anteriores ({preexistentes.length})
                              </h4>
                              {preexistentes.length > 0 ? (
                                <div className="mt-2.5 overflow-x-auto rounded-xl border border-line bg-white">
                                  <table className="w-full text-left text-xs">
                                    <thead className="bg-slate-50 text-[11px] font-semibold text-ink-soft border-b border-line">
                                      <tr>
                                        <th className="px-3.5 py-2">Pieza</th>
                                        <th className="px-3.5 py-2">Condición clínica</th>
                                        <th className="px-3.5 py-2">Área afectada</th>
                                        <th className="px-3.5 py-2">Observación</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-line">
                                      {preexistentes.map((p, idx) => (
                                        <tr key={`prev-${p.numeroPieza}-${p.superficie || 'GENERAL'}-${idx}`}>
                                          <td className="px-3.5 py-2 font-bold text-ink">N° {p.numeroPieza}</td>
                                          <td className="px-3.5 py-2 font-semibold text-ink">{p.nombreCondicion}</td>
                                          <td className="px-3.5 py-2 text-ink-soft">
                                            {p.superficie && p.superficie !== 'GENERAL' ? `Cara ${p.superficie.toLowerCase()}` : 'Toda la pieza'}
                                          </td>
                                          <td className="px-3.5 py-2 text-ink-soft">{p.observacion || 'Sin observaciones'}</td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              ) : (
                                <p className="mt-2 text-xs text-muted">
                                  Sin hallazgos preexistentes registrados.
                                </p>
                              )}
                            </div>
                          </div>
                        )
                      })()}
                    </div>
                  )}

                  {/* SUBTAB 3: EVOLUCIÓN */}
                  {subTabActivo === 'EVOLUCION' && (
                    <div className="space-y-4">
                      {/* Registro del acto odontológico */}
                      <div className="rounded-xl border border-line bg-slate-50/50 p-4 sm:p-5 space-y-3.5">
                        <div className="flex items-center gap-2.5 pb-2.5 border-b border-line">
                          <div className="size-8 rounded-lg bg-blue-50 text-brand flex items-center justify-center shrink-0">
                            <Icon name="search" size={16} />
                          </div>
                          <div>
                            <h3 className="text-sm font-bold text-ink">Registro del acto odontológico</h3>
                            <p className="text-xs text-muted">Constancia clínica de la cita y profesional a cargo</p>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                          <div className="p-3 bg-white rounded-lg border border-line">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-muted block mb-1">
                              Profesional Tratante
                            </span>
                            <p className="font-bold text-ink truncate">{atencionActiva.odontologoNombre}</p>
                            <p className="text-[10px] text-muted">COP: {atencionActiva.numeroColegiatura || 'Registrado'}</p>
                          </div>

                          <div className="p-3 bg-white rounded-lg border border-line">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-muted block mb-1">
                              Fecha y Estado
                            </span>
                            <p className="font-bold text-ink">{formatearFecha(atencionActiva.fecha)}</p>
                            <span className="inline-block mt-0.5 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
                              Atención finalizada
                            </span>
                          </div>

                          <div className="p-3 bg-white rounded-lg border border-line">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-muted block mb-1">
                              Cita y Evolución
                            </span>
                            <p className="font-bold text-ink">Cita ND-{String(atencionActiva.citaId || atencionActiva.id).padStart(6, '0')}</p>
                            <p className="text-[10px] text-muted">Evolución clínica EV-{String(atencionActiva.id).padStart(6, '0')}</p>
                          </div>
                        </div>
                      </div>

                      {/* Diagnóstico y evolución */}
                      <div className="rounded-xl border border-line bg-slate-50/50 p-4 sm:p-5 space-y-3.5">
                        <div className="flex items-center gap-2.5 pb-2.5 border-b border-line">
                          <div className="size-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                            <Icon name="activity" size={16} />
                          </div>
                          <div>
                            <h3 className="text-sm font-bold text-ink">Diagnóstico y evolución</h3>
                            <p className="text-xs text-muted">Evaluación clínica del profesional tratante</p>
                          </div>
                        </div>

                        <div>
                          <span className="text-[11px] font-bold uppercase tracking-wider text-muted block mb-1.5">
                            Diagnóstico Registrado
                          </span>
                          {atencionActiva.diagnostico ? (
                            <div className="flex flex-wrap gap-2 bg-white p-3.5 rounded-lg border border-line">
                              {atencionActiva.diagnostico
                                .split('·')
                                .map(part => part.trim())
                                .filter(Boolean)
                                .map((part, idx) => (
                                  <span
                                    key={idx}
                                    className="inline-flex items-center gap-1.5 rounded-lg border border-brand/20 bg-brand-soft/40 px-2.5 py-1 text-xs font-semibold text-ink"
                                  >
                                    <span className="size-1.5 rounded-full bg-brand shrink-0" />
                                    {part}
                                  </span>
                                ))}
                            </div>
                          ) : (
                            <p className="text-xs text-muted italic bg-white p-3 rounded-lg border border-line">
                              Sin diagnóstico registrado
                            </p>
                          )}
                        </div>

                        <div>
                          <span className="text-[11px] font-bold uppercase tracking-wider text-muted block mb-1">
                            Nota de Evolución
                          </span>
                          <p className="text-xs sm:text-sm text-ink bg-white p-3 rounded-lg border border-line leading-relaxed whitespace-pre-line">
                            {notaEvolucionTexto || (
                              <span className="text-muted italic font-normal">Sin notas de evolución clínica registradas</span>
                            )}
                          </p>
                        </div>

                        {atencionActiva.indicaciones && (() => {
                          const sinReceta = atencionActiva.indicaciones
                            .replace(/\[Receta Médica\]:[\s\S]*?(?=\n\n|$)/i, '')
                            .trim()
                          const matchProx = sinReceta.match(/\[Próxima cita sugerida\]:\s*([\s\S]*)$/i)
                          const textoIndicaciones = sinReceta
                            .replace(/\[Próxima cita sugerida\]:[\s\S]*$/i, '')
                            .trim()
                          const textoProxCita = matchProx ? matchProx[1].trim() : ''

                          return (
                            <div>
                              <span className="text-[11px] font-bold uppercase tracking-wider text-muted block mb-1">
                                Indicaciones al paciente
                              </span>
                              <div className="text-xs sm:text-sm text-ink bg-white p-3 rounded-lg border border-line leading-relaxed space-y-2">
                                {textoIndicaciones ? (
                                  <p className="whitespace-pre-line">{textoIndicaciones}</p>
                                ) : !textoProxCita ? (
                                  <p className="text-muted italic">Sin indicaciones adicionales registradas</p>
                                ) : null}
                                {textoProxCita && (
                                  <p className="pt-1 border-t border-line/60">
                                    <span className="font-bold text-ink">Próxima cita sugerida: </span>
                                    <span>{textoProxCita}</span>
                                  </p>
                                )}
                              </div>
                            </div>
                          )
                        })()}
                      </div>
                    </div>
                  )}

                  {/* SUBTAB 4: PLAN Y RECETA */}
                  {subTabActivo === 'PLAN_RECETA' && (() => {
                    const todosItemsPlan = atencionActiva.citaId
                      ? planesTratamiento
                          .flatMap(p => p.items || [])
                          .filter(it => it.citaId === atencionActiva.citaId)
                      : []
                    // Separar receta médica e indicaciones generales para lectura limpia
                    const rawIndic = atencionActiva.indicaciones || ''
                    const lineasRecetaParseadas: string[] = []
                    if (rawIndic.includes('[Receta Médica]:')) {
                      const partes = rawIndic.split('[Receta Médica]:')
                      const despues = partes[1] || ''
                      const segmentos = despues.split(/\n+/)
                      segmentos.forEach(seg => {
                        const t = seg.trim()
                        if (t.startsWith('•')) {
                          t.split('•')
                            .map(x => x.trim())
                            .filter(Boolean)
                            .forEach(m => lineasRecetaParseadas.push(m))
                        }
                      })
                    }

                    return (
                      <div className="space-y-4">
                        {/* Plan de tratamiento */}
                        <div className="rounded-xl border border-line bg-slate-50/50 p-4 sm:p-5 space-y-3.5">
                          <div className="flex items-center gap-2.5 pb-2.5 border-b border-line">
                            <div className="size-8 rounded-lg bg-brand/10 text-brand flex items-center justify-center shrink-0">
                              <Icon name="clipboard" size={16} />
                            </div>
                            <div>
                              <h3 className="text-sm font-bold text-ink">Plan de tratamiento</h3>
                              <p className="text-xs text-muted">Tratamientos presupuestados o realizados para el paciente</p>
                            </div>
                          </div>

                          {todosItemsPlan.length > 0 ? (
                            <div className="overflow-x-auto rounded-xl border border-line bg-white">
                              <table className="w-full text-left text-xs">
                                <thead className="bg-slate-50 text-ink-soft text-[11px] font-semibold border-b border-line">
                                  <tr>
                                    <th className="px-3.5 py-2.5">Pieza</th>
                                    <th className="px-3.5 py-2.5">Tratamiento</th>
                                    <th className="px-3.5 py-2.5">Prioridad</th>
                                    <th className="px-3.5 py-2.5">Precio</th>
                                    <th className="px-3.5 py-2.5 text-right">Estado</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-line">
                                  {todosItemsPlan.map(it => (
                                    <tr key={it.id} className="hover:bg-slate-50/70">
                                      <td className="px-3.5 py-2.5 font-extrabold text-brand whitespace-nowrap">
                                        {it.numeroPieza ? `Nº ${it.numeroPieza}` : 'General'}
                                      </td>
                                      <td className="px-3.5 py-2.5">
                                        <p className="font-bold text-ink">
                                          {it.procedimientoSugerido || it.servicioNombre || 'Tratamiento'}
                                        </p>
                                        {it.diagnostico && (
                                          <p className="text-[11px] text-ink-soft">{it.diagnostico}</p>
                                        )}
                                      </td>
                                      <td className="px-3.5 py-2.5 font-semibold text-ink-soft whitespace-nowrap">
                                        {it.prioridad === 'ALTA'
                                          ? 'Alta'
                                          : it.prioridad === 'BAJA'
                                            ? 'Baja'
                                            : 'Media'}
                                      </td>
                                      <td className="px-3.5 py-2.5 font-bold text-ink whitespace-nowrap">
                                        S/ {Number(it.precio || 0).toFixed(2)}
                                      </td>
                                      <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                                        <Badge
                                          tone={
                                            it.estado === 'REALIZADO'
                                              ? 'blue'
                                              : it.estado === 'CANCELADO'
                                                ? 'red'
                                                : 'gray'
                                          }
                                        >
                                          {it.estado === 'REALIZADO'
                                            ? 'Realizado'
                                            : it.estado === 'CANCELADO'
                                              ? 'Cancelado'
                                              : 'Presupuestado'}
                                        </Badge>
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          ) : (
                            <p className="text-xs text-muted italic bg-white p-3 rounded-lg border border-line text-center">
                              No se registraron tratamientos en el plan.
                            </p>
                          )}
                        </div>

                        {/* Receta médica */}
                        <div className="rounded-xl border border-line bg-slate-50/50 p-4 sm:p-5 space-y-3.5">
                          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-line">
                            <div className="flex items-center gap-2.5">
                              <div className="size-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                                <Icon name="pill" size={16} />
                              </div>
                              <div>
                                <h3 className="text-sm font-bold text-ink">Receta médica</h3>
                                <p className="text-xs text-muted">Prescripción farmacológica registrada en esta atención</p>
                              </div>
                            </div>

                            {(recetasAtencion.length > 0 || lineasRecetaParseadas.length > 0) && (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                icon="printer"
                                onClick={() => {
                                  const meds =
                                    recetasAtencion.length > 0
                                      ? recetasAtencion.flatMap(rec =>
                                          rec.detalles.map(det => {
                                            const freqDur = [det.frecuencia, det.duracion]
                                              .filter(Boolean)
                                              .join(' x ')
                                            return {
                                              nombre: `${det.medicamento} ${det.concentracion || ''}`.trim(),
                                              detalle: [det.dosis, freqDur].filter(Boolean).join(' · ') || undefined,
                                              indicaciones: det.observaciones || undefined,
                                            }
                                          }),
                                        )
                                      : lineasRecetaParseadas.map(med => {
                                          const [nombreMed, ...detallesMed] = med.split(' - ')
                                          return {
                                            nombre: nombreMed,
                                            detalle: detallesMed.join(' · ') || undefined,
                                          }
                                        })

                                  imprimirRecetaMedica({
                                    codigoCita: `ND-${String(atencionActiva.citaId || atencionActiva.id).padStart(6, '0')}`,
                                    fechaTexto: formatearFecha(atencionActiva.fecha),
                                    pacienteNombre: paciente
                                      ? `${paciente.nombres} ${paciente.apellidoPaterno} ${paciente.apellidoMaterno || ''}`.trim()
                                      : 'Paciente',
                                    odontologoNombre: atencionActiva.odontologoNombre || 'Odontólogo tratante',
                                    numeroColegiatura: atencionActiva.numeroColegiatura,
                                    medicamentos: meds,
                                  })
                                }}
                                className="text-xs font-semibold"
                              >
                                Imprimir receta
                              </Button>
                            )}
                          </div>

                          {recetasAtencion.length > 0 ? (
                            <div className="space-y-2">
                              {recetasAtencion.flatMap((rec, rIdx) =>
                                rec.detalles.map((det, dIdx) => (
                                  <div key={`${rIdx}-${dIdx}`} className="p-3.5 bg-white rounded-xl border border-line text-xs space-y-1">
                                    <p className="font-bold text-ink">
                                      {det.medicamento} {det.concentracion || ''}
                                    </p>
                                    <p className="text-[11px] text-ink-soft">
                                      {[det.dosis, det.frecuencia, det.duracion].filter(Boolean).join(' · ')}
                                    </p>
                                    {det.observaciones && (
                                      <p className="text-[11px] text-muted italic">
                                        Indicaciones: {det.observaciones}
                                      </p>
                                    )}
                                  </div>
                                )),
                              )}
                            </div>
                          ) : lineasRecetaParseadas.length > 0 ? (
                            <div className="space-y-2">
                              {lineasRecetaParseadas.map((med, idx) => {
                                const [nombreMed, ...detallesMed] = med.split(' - ')
                                return (
                                  <div key={idx} className="p-3.5 bg-white rounded-xl border border-line text-xs space-y-1">
                                    <p className="font-bold text-ink">{nombreMed}</p>
                                    {detallesMed.length > 0 && (
                                      <p className="text-[11px] text-ink-soft leading-relaxed">
                                        {detallesMed.join(' - ')}
                                      </p>
                                    )}
                                  </div>
                                )
                              })}
                            </div>
                          ) : (
                            <p className="text-xs text-muted italic bg-white p-3 rounded-lg border border-line text-center">
                              No se prescribieron medicamentos farmacológicos en esta sesión.
                            </p>
                          )}
                        </div>
                      </div>
                    )
                  })()}

                  {/* SUBTAB 5: DOCUMENTOS */}
                  {subTabActivo === 'DOCUMENTOS' && (
                    <div className="space-y-5">
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-line">
                        <div>
                          <h3 className="text-sm font-bold text-ink flex items-center gap-2">
                            <Icon name="image" size={18} className="text-brand" />
                            Expediente Radiográfico y Archivos Clínicos
                          </h3>
                          <p className="text-xs text-muted mt-0.5">
                            Almacenamiento seguro en Cloudflare R2 con visor dental de contraste y zoom.
                          </p>
                        </div>
                      </div>

                      {/* FILTROS POR CATEGORÍA DE DOCUMENTO */}
                      <div className="flex flex-wrap items-center gap-2">
                        {[
                          { id: 'TODOS', label: 'Todos' },
                          { id: 'RADIOGRAFIA_PANORAMICA', label: 'Panorámicas' },
                          { id: 'RADIOGRAFIA_PERIAPICAL', label: 'Periapicales' },
                          { id: 'FOTOGRAFIA_CLINICA', label: 'Fotos Intraorales' },
                          { id: 'TOMOGRAFIA', label: 'Tomografías CBCT' },
                          { id: 'CONSENTIMIENTO_INFORMADO', label: 'Consentimientos' },
                          { id: 'INFORME', label: 'Informes' },
                        ].map(f => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => setFiltroTipoDoc(f.id)}
                            className={`px-3 py-1 text-xs font-bold rounded-lg border transition-all cursor-pointer ${
                              filtroTipoDoc === f.id
                                ? 'bg-brand text-white border-brand shadow-xs'
                                : 'bg-surface text-ink-soft border-line hover:bg-slate-100'
                            }`}
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>

                      {/* GALERÍA DE RADIOGRAFÍAS */}
                      {docsFiltrados.length === 0 ? (
                        <div className="py-12 text-center text-muted bg-slate-50/50 rounded-xl border border-line">
                          <Icon name="image" size={32} className="mx-auto mb-2 text-line" />
                          <p className="text-xs font-semibold">No se encontraron archivos en esta categoría.</p>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          {docsFiltrados.map(doc => (
                            <div
                              key={doc.id}
                              className="group rounded-xl border border-line bg-white overflow-hidden shadow-xs hover:shadow-md transition-all flex flex-col justify-between"
                            >
                              <div
                                onClick={() => {
                                  setDocSeleccionadoViewer(doc)
                                  setViewerZoom(1)
                                  setViewerRotacion(0)
                                  setViewerInvertido(false)
                                }}
                              >
                                <ArchivoClinicoThumbnail
                                  url={doc.urlVisualizacion}
                                  nombre={doc.nombreOriginal}
                                  tipo={doc.tipoDocumento}
                                  tipoMime={doc.tipoMime}
                                />
                              </div>

                              <div className="p-3 space-y-1.5">
                                <div className="flex items-center justify-between gap-2">
                                  <Badge tone="blue">
                                    {doc.tipoDocumento.replace(/_/g, ' ')}
                                  </Badge>
                                  <span className="text-[10px] text-muted">
                                    {(doc.tamanoBytes / (1024 * 1024)).toFixed(1)} MB
                                  </span>
                                </div>
                                <h4 className="text-xs font-bold text-ink truncate" title={doc.nombreOriginal}>
                                  {doc.nombreOriginal}
                                </h4>
                                <div className="flex items-center justify-between text-[11px] text-muted pt-1 border-t border-line/60">
                                  <span>{new Date(doc.fechaCreacion).toLocaleDateString()}</span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setDocSeleccionadoViewer(doc)
                                      setViewerZoom(1)
                                      setViewerRotacion(0)
                                      setViewerInvertido(false)
                                    }}
                                    className="text-brand font-bold hover:underline cursor-pointer"
                                  >
                                    Inspeccionar
                                  </button>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* 4. FOOTER DEL VISOR */}
                <div className="px-5 py-3.5 bg-slate-50/60 border-t border-line/70 flex items-center gap-2 text-xs text-ink-soft">
                  <Icon name="shieldCheck" size={14} className="text-emerald-600 shrink-0" />
                  <span>Este registro corresponde a la fecha de atención seleccionada. No se modifica al realizar nuevas atenciones.</span>
                </div>
              </Card>
            )}
          </div>
        </div>
      )}

      {/* MODAL LIGHTBOX PARA VISOR DE RADIOGRAFÍAS / ARCHIVOS CLÍNICOS */}
      <AnimatePresence>
        {docSeleccionadoViewer && (() => {
          const esPdfViewer = docSeleccionadoViewer.tipoMime === 'application/pdf' || /\.pdf$/i.test(docSeleccionadoViewer.nombreOriginal)
          return (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm animate-in fade-in duration-200">
              <div className="relative w-full max-w-5xl bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-2xl flex flex-col max-h-[92vh]">
                {/* HEADER DEL LIGHTBOX */}
                <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800 bg-slate-950/80">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`size-9 rounded-xl flex items-center justify-center shrink-0 border ${
                      esPdfViewer
                        ? 'bg-rose-950 text-rose-400 border-rose-800/40'
                        : 'bg-cyan-950 text-cyan-400 border-cyan-800/40'
                    }`}>
                      <Icon name={esPdfViewer ? 'fileText' : 'image'} size={18} />
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-xs sm:text-sm font-bold text-white truncate max-w-md">
                        {docSeleccionadoViewer.nombreOriginal}
                      </h4>
                      <span className="text-[11px] text-slate-400 font-medium">
                        {docSeleccionadoViewer.tipoDocumento.replace(/_/g, ' ')} · {(docSeleccionadoViewer.tamanoBytes / (1024 * 1024)).toFixed(1)} MB
                        {esPdfViewer ? ' · Documento PDF' : ''}
                      </span>
                    </div>
                  </div>

                  {/* CONTROLES DEL VISOR (Solo zoom/rotación/inversión para radiografías/imágenes) */}
                  <div className="flex items-center gap-1.5 sm:gap-2">
                    {!esPdfViewer && (
                      <>
                        <button
                          type="button"
                          onClick={() => setViewerZoom(z => Math.max(0.4, z - 0.2))}
                          className="p-1.5 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold transition-colors cursor-pointer"
                          title="Alejar (-)"
                        >
                          -
                        </button>
                        <button
                          type="button"
                          onClick={() => setViewerZoom(1)}
                          className="p-1.5 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-mono transition-colors cursor-pointer"
                          title="Tamaño Original (100%)"
                        >
                          {Math.round(viewerZoom * 100)}%
                        </button>
                        <button
                          type="button"
                          onClick={() => setViewerZoom(z => Math.min(3, z + 0.2))}
                          className="p-1.5 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold transition-colors cursor-pointer"
                          title="Acercar (+)"
                        >
                          +
                        </button>
                        <button
                          type="button"
                          onClick={() => setViewerRotacion(r => (r + 90) % 360)}
                          className="p-1.5 px-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold transition-colors cursor-pointer"
                          title="Rotar 90 grados"
                        >
                          ⟳ 90°
                        </button>
                        <button
                          type="button"
                          onClick={() => setViewerInvertido(inv => !inv)}
                          className={`p-1.5 px-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                            viewerInvertido
                              ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                              : 'bg-slate-800 hover:bg-slate-700 text-white'
                          }`}
                          title="Invertir contraste (Negativo dental)"
                        >
                          ◐ Invertir
                        </button>
                      </>
                    )}
                    {docSeleccionadoViewer.urlVisualizacion && (
                      <a
                        href={docSeleccionadoViewer.urlVisualizacion}
                        target="_blank"
                        rel="noreferrer"
                        download={docSeleccionadoViewer.nombreOriginal}
                        className="p-1.5 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold transition-colors flex items-center gap-1.5"
                        title="Descargar archivo"
                      >
                        <Icon name="download" size={14} />
                        <span className="hidden sm:inline">Descargar</span>
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => setDocSeleccionadoViewer(null)}
                      className="p-1.5 px-2.5 rounded-lg bg-red-600/20 hover:bg-red-600 text-red-300 hover:text-white text-xs font-bold transition-colors ml-2 cursor-pointer"
                      title="Cerrar visor"
                    >
                      ✕
                    </button>
                  </div>
                </div>

                {/* ÁREA DE VISUALIZACIÓN */}
                <div className="flex-1 overflow-auto p-4 sm:p-6 flex items-center justify-center bg-slate-950 select-none min-h-[350px]">
                  {esPdfViewer ? (
                    <iframe
                      src={docSeleccionadoViewer.urlVisualizacion || ''}
                      title={docSeleccionadoViewer.nombreOriginal}
                      className="w-full h-[68vh] rounded-lg bg-white shadow-2xl border-0"
                    />
                  ) : docSeleccionadoViewer.urlVisualizacion ? (
                    <img
                      src={docSeleccionadoViewer.urlVisualizacion}
                      alt={docSeleccionadoViewer.nombreOriginal}
                      style={{
                        transform: `scale(${viewerZoom}) rotate(${viewerRotacion}deg)`,
                        filter: viewerInvertido ? 'invert(1) contrast(1.2)' : 'none',
                        transition: 'transform 0.15s ease-out, filter 0.2s ease',
                      }}
                      className="max-h-[68vh] max-w-full object-contain rounded-lg shadow-2xl"
                    />
                  ) : (
                    <div className="text-center p-8 text-slate-400 space-y-2">
                      <Icon name="image" size={48} className="mx-auto text-slate-600" />
                      <p className="text-sm font-semibold">El archivo no tiene una URL de visualización disponible.</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )
        })()}
      </AnimatePresence>
    </div>
  )
}
