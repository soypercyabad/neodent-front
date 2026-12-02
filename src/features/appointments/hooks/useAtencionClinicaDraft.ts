import { useState, useEffect, useCallback, useRef } from 'react'
import type { RecetaItem } from '@/features/patients/api/clinicalApi'

export interface HallazgoAtencionDraft {
  id: string
  numeroPieza: number
  superficie?: string
  condicionId: number
  nombreCondicion: string
  codigoCondicion?: string
  colorHexadecimal?: string
  observacion?: string
  estado: string
}

export interface PlanPropuestoDraft {
  id: string
  hallazgoId?: string
  servicioId?: number
  piezaDental?: number
  superficie?: string
  diagnostico?: string
  tratamiento: string
  prioridad?: 'ALTA' | 'MEDIA' | 'BAJA'
  origen?: 'ODONTOGRAMA' | 'MANUAL'
  estado?: 'PRESUPUESTADO' | 'PENDIENTE' | 'REALIZADO'
  descripcion?: string
  precioReferencial?: number
}

export interface DocumentoSesionDraft {
  id: number | string
  nombre: string
  tipo: string
  url: string
  previewLocalUrl?: string
}

export interface DiagnosticoClinicoDraft {
  id: string
  nombre: string
  tipo: 'PRESUNTIVO' | 'DEFINITIVO'
}

export interface AtencionDraftData {
  tabActiva?: 'ANAMNESIS' | 'ODONTOGRAMA' | 'EVOLUCION' | 'PLAN_RECETA'
  motivoConsulta: string
  enfermedadActual: string
  procedimientoRealizado: string
  piezasTratadas: string
  diagnosticosClinicos?: DiagnosticoClinicoDraft[]
  notaEvolucion: string
  indicacionesPaciente: string
  hallazgosSesion: HallazgoAtencionDraft[]
  planesPropuestos: PlanPropuestoDraft[]
  recetasSesion: RecetaItem[]
  proximaCitaSugerida: string
  pedirRecepcionAgendar: boolean
  documentosSesion: DocumentoSesionDraft[]
  odontogramaRevisado: boolean
  timestamp: number
}

const STORAGE_PREFIX = 'neodent_borrador_atencion_'

export function useAtencionClinicaDraft(citaId: number) {
  const storageKey = `${STORAGE_PREFIX}${citaId}`
  const [recuperadoDeStorage, setRecuperadoDeStorage] = useState(false)
  const montadoRef = useRef(false)

  // Intentar cargar estado inicial desde localStorage
  const cargarInicial = (): AtencionDraftData => {
    try {
      const data = localStorage.getItem(storageKey)
      if (data) {
        const parsed = JSON.parse(data) as AtencionDraftData
        return parsed
      }
    } catch {
      // ignore
    }
    return {
      tabActiva: 'ANAMNESIS',
      motivoConsulta: '',
      enfermedadActual: '',
      procedimientoRealizado: '',
      piezasTratadas: '',
      diagnosticosClinicos: [],
      notaEvolucion: '',
      indicacionesPaciente: '',
      hallazgosSesion: [],
      planesPropuestos: [],
      recetasSesion: [],
      proximaCitaSugerida: '',
      pedirRecepcionAgendar: false,
      documentosSesion: [],
      odontogramaRevisado: false,
      timestamp: Date.now(),
    }
  }

  const [borrador, setBorrador] = useState<AtencionDraftData>(cargarInicial)

  // Detectar si al montar se recuperaron datos previos con contenido real
  useEffect(() => {
    if (!montadoRef.current) {
      montadoRef.current = true
      try {
        const data = localStorage.getItem(storageKey)
        if (data) {
          const parsed = JSON.parse(data) as AtencionDraftData
          const tieneContenido = Boolean(
            parsed.motivoConsulta?.trim() ||
            parsed.enfermedadActual?.trim() ||
            parsed.notaEvolucion?.trim() ||
            parsed.procedimientoRealizado?.trim() ||
            (parsed.hallazgosSesion && parsed.hallazgosSesion.length > 0) ||
            (parsed.recetasSesion && parsed.recetasSesion.length > 0) ||
            (parsed.documentosSesion && parsed.documentosSesion.length > 0)
          )
          if (tieneContenido) {
            setRecuperadoDeStorage(true)
          }
        }
      } catch {
        // ignore
      }
    }
  }, [storageKey])

  // Guardar en localStorage ante cualquier mutación
  useEffect(() => {
    try {
      const datosAGuardar: AtencionDraftData = {
        ...borrador,
        timestamp: Date.now(),
      }
      localStorage.setItem(storageKey, JSON.stringify(datosAGuardar))
    } catch {
      // ignore
    }
  }, [borrador, storageKey])

  // Mutadores atómicos del borrador
  const setTabActiva = useCallback((val: 'ANAMNESIS' | 'ODONTOGRAMA' | 'EVOLUCION' | 'PLAN_RECETA') => {
    setBorrador(prev => ({ ...prev, tabActiva: val }))
  }, [])

  const setMotivoConsulta = useCallback((val: string) => {
    setBorrador(prev => ({ ...prev, motivoConsulta: val }))
  }, [])

  const setEnfermedadActual = useCallback((val: string) => {
    setBorrador(prev => ({ ...prev, enfermedadActual: val }))
  }, [])

  const setProcedimientoRealizado = useCallback((val: string) => {
    setBorrador(prev => ({ ...prev, procedimientoRealizado: val }))
  }, [])

  const setPiezasTratadas = useCallback((val: string) => {
    setBorrador(prev => ({ ...prev, piezasTratadas: val }))
  }, [])

  const setNotaEvolucion = useCallback((val: string) => {
    setBorrador(prev => ({ ...prev, notaEvolucion: val }))
  }, [])

  const setIndicacionesPaciente = useCallback((val: string) => {
    setBorrador(prev => ({ ...prev, indicacionesPaciente: val }))
  }, [])

  const setProximaCitaSugerida = useCallback((val: string) => {
    setBorrador(prev => ({ ...prev, proximaCitaSugerida: val }))
  }, [])

  const setPedirRecepcionAgendar = useCallback((val: boolean) => {
    setBorrador(prev => ({ ...prev, pedirRecepcionAgendar: val }))
  }, [])

  const setOdontogramaRevisado = useCallback((val: boolean) => {
    setBorrador(prev => ({ ...prev, odontogramaRevisado: val }))
  }, [])

  // Operaciones sobre Hallazgos de Odontograma de la sesión (en memoria / borrador)
  const agregarHallazgoSesion = useCallback((hallazgo: Omit<HallazgoAtencionDraft, 'id'>) => {
    const nuevo: HallazgoAtencionDraft = {
      ...hallazgo,
      id: `h_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    }
    setBorrador(prev => ({
      ...prev,
      hallazgosSesion: [...prev.hallazgosSesion, nuevo],
      odontogramaRevisado: true,
    }))
  }, [])

  const eliminarHallazgoSesion = useCallback((id: string) => {
    setBorrador(prev => ({
      ...prev,
      hallazgosSesion: prev.hallazgosSesion.filter(h => h.id !== id),
    }))
  }, [])

  // Operaciones sobre Diagnósticos clínicos de la evolución
  const agregarDiagnostico = useCallback((diag: Omit<DiagnosticoClinicoDraft, 'id'>) => {
    const nuevo: DiagnosticoClinicoDraft = {
      ...diag,
      id: `diag_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    }
    setBorrador(prev => ({
      ...prev,
      diagnosticosClinicos: [...(prev.diagnosticosClinicos || []), nuevo],
    }))
  }, [])

  const eliminarDiagnostico = useCallback((id: string) => {
    setBorrador(prev => ({
      ...prev,
      diagnosticosClinicos: (prev.diagnosticosClinicos || []).filter(d => d.id !== id),
    }))
  }, [])

  // Operaciones sobre Planes de tratamiento propuestos en la sesión
  const agregarPlanPropuesto = useCallback((plan: PlanPropuestoDraft) => {
    setBorrador(prev => ({
      ...prev,
      planesPropuestos: [...prev.planesPropuestos, plan],
    }))
  }, [])

  const actualizarPlanPropuesto = useCallback((id: string, patch: Partial<PlanPropuestoDraft>) => {
    setBorrador(prev => ({
      ...prev,
      planesPropuestos: prev.planesPropuestos.map(p => (p.id === id ? { ...p, ...patch } : p)),
    }))
  }, [])

  const eliminarPlanPropuesto = useCallback((id: string) => {
    setBorrador(prev => ({
      ...prev,
      planesPropuestos: prev.planesPropuestos.filter(p => p.id !== id),
    }))
  }, [])

  // Operaciones sobre Recetas de la sesión
  const agregarRecetaSesion = useCallback((receta: RecetaItem) => {
    setBorrador(prev => ({
      ...prev,
      recetasSesion: [...prev.recetasSesion, receta],
    }))
  }, [])

  const actualizarRecetaSesion = useCallback((indice: number, receta: RecetaItem) => {
    setBorrador(prev => ({
      ...prev,
      recetasSesion: prev.recetasSesion.map((r, i) => (i === indice ? receta : r)),
    }))
  }, [])

  const eliminarRecetaSesion = useCallback((indice: number) => {
    setBorrador(prev => ({
      ...prev,
      recetasSesion: prev.recetasSesion.filter((_, i) => i !== indice),
    }))
  }, [])

  // Operaciones sobre Documentos de la sesión
  const agregarDocumentoSesion = useCallback((doc: DocumentoSesionDraft) => {
    setBorrador(prev => ({
      ...prev,
      documentosSesion: [...prev.documentosSesion, doc],
    }))
  }, [])

  const eliminarDocumentoSesion = useCallback((id: number | string) => {
    setBorrador(prev => ({
      ...prev,
      documentosSesion: prev.documentosSesion.filter(d => d.id !== id),
    }))
  }, [])

  // Limpiar el borrador definitivamente (llamado al finalizar con éxito)
  const limpiarBorrador = useCallback(() => {
    try {
      localStorage.removeItem(storageKey)
    } catch {
      // ignore
    }
    setRecuperadoDeStorage(false)
    setBorrador({
      tabActiva: 'ANAMNESIS',
      motivoConsulta: '',
      enfermedadActual: '',
      procedimientoRealizado: '',
      piezasTratadas: '',
      diagnosticosClinicos: [],
      notaEvolucion: '',
      indicacionesPaciente: '',
      hallazgosSesion: [],
      planesPropuestos: [],
      recetasSesion: [],
      proximaCitaSugerida: '',
      pedirRecepcionAgendar: false,
      documentosSesion: [],
      odontogramaRevisado: false,
      timestamp: Date.now(),
    })
  }, [storageKey])

  return {
    borrador,
    recuperadoDeStorage,
    setTabActiva,
    setMotivoConsulta,
    setEnfermedadActual,
    setProcedimientoRealizado,
    setPiezasTratadas,
    setNotaEvolucion,
    setIndicacionesPaciente,
    setProximaCitaSugerida,
    setPedirRecepcionAgendar,
    setOdontogramaRevisado,
    agregarHallazgoSesion,
    eliminarHallazgoSesion,
    agregarDiagnostico,
    eliminarDiagnostico,
    agregarPlanPropuesto,
    actualizarPlanPropuesto,
    eliminarPlanPropuesto,
    agregarRecetaSesion,
    actualizarRecetaSesion,
    eliminarRecetaSesion,
    agregarDocumentoSesion,
    eliminarDocumentoSesion,
    limpiarBorrador,
  }
}

