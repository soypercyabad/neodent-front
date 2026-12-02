import { useState, useMemo, useRef, useEffect } from 'react'
import { Button, Card, Icon, Input, Badge, AnimatedSelect, ConfirmDialog, toast } from '@/shared/components/ui'
import type { DetalleCita } from '../api/citaDetalleApi'
import {
  clinicalApi,
  type CondicionOdontograma,
  type EvolucionClinicaResponse,
  type HistoriaClinicaResponse,
  type OdontogramaResponse,
  type PiezaDentalCatalogoItem,
  type PiezaDentalDetalle,
  type RecetaItem,
} from '@/features/patients/api/clinicalApi'
import { OdontogramView, type EstadoTratamiento } from '@/features/patients/components/OdontogramView'
import { tratamientoApi, type PlanTratamientoResponse } from '@/features/patients/api/tratamientoApi'
import { serviciosApi, type Servicio } from '@/features/servicios/api/serviciosApi'
import { documentoApi } from '@/features/patients/api/documentoApi'
import { EditarAntecedentesModal } from './EditarAntecedentesModal'
import { EmitirRecetaModal } from './EmitirRecetaModal'
import { DefinirTratamientoModal } from './DefinirTratamientoModal'
import { ModalConfirmarFinalizarAtencion } from './ModalConfirmarFinalizarAtencion'
import {
  useAtencionClinicaDraft,
  type HallazgoAtencionDraft,
  type PlanPropuestoDraft,
} from '../hooks/useAtencionClinicaDraft'

interface AtencionClinicaViewProps {
  cita: DetalleCita
  accessToken: string
  historiaPaciente: HistoriaClinicaResponse | null
  edadPaciente: number | null
  inicialesPaciente: string
  evolucionCita: EvolucionClinicaResponse | null
  onFinalizarAtencion: (datos: {
    diagnostico: string
    procedimiento: string
    observaciones?: string
    indicaciones?: string
    actualizarOdontograma?: boolean
  }) => Promise<boolean | void>
  onRecargar?: (mensaje?: string) => void
  onNavegarHistoriaCompleta: () => void
  procesando?: boolean
}

type TabAtencion = 'ANAMNESIS' | 'ODONTOGRAMA' | 'EVOLUCION' | 'PLAN_RECETA'

const TIPOS_DOC_CLINICO = [
  { value: 'RADIOGRAFIA_PANORAMICA', label: 'Radiografía Panorámica' },
  { value: 'RADIOGRAFIA_PERIAPICAL', label: 'Radiografía Periapical' },
  { value: 'RADIOGRAFIA_BITEWING', label: 'Radiografía Bitewing' },
  { value: 'FOTOGRAFIA_CLINICA', label: 'Fotografía Clínica' },
  { value: 'TOMOGRAFIA', label: 'Tomografía 3D' },
  { value: 'CONSENTIMIENTO_INFORMADO', label: 'Consentimiento Informado' },
  { value: 'INFORME', label: 'Informe Clínico' },
]

const fechaFormato = (fecha: string) => {
  try {
    return new Intl.DateTimeFormat('es-PE', {
      dateStyle: 'full',
    }).format(new Date(`${fecha.slice(0, 10)}T12:00:00`))
  } catch {
    return fecha.slice(0, 10)
  }
}

const horaFormato = (fecha: string) => {
  try {
    const d = new Date(fecha)
    return isNaN(d.getTime())
      ? fecha.slice(11, 16)
      : new Intl.DateTimeFormat('es-PE', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      }).format(d)
  } catch {
    return fecha.slice(11, 16)
  }
}

const citaReferencia = (id: number) => `ND-${String(id).padStart(6, '0')}`

function MiniaturaDocumentoSesion({
  doc,
}: {
  doc: { nombre: string; tipo: string; url: string; previewLocalUrl?: string }
}) {
  const [imgError, setImgError] = useState(false)
  const esPdf = /\.pdf$/i.test(doc.nombre)
  const esImagen =
    !esPdf &&
    (/\.(jpg|jpeg|png|webp|gif|svg|bmp)$/i.test(doc.nombre) ||
      doc.tipo.includes('FOTO') ||
      doc.tipo.includes('RADIO'))

  const fuente = doc.previewLocalUrl || doc.url

  if (esPdf) {
    return (
      <span className="grid size-10 place-items-center rounded-lg bg-rose-50 border border-rose-200/70 text-rose-600 shrink-0">
        <Icon name="file" size={18} />
      </span>
    )
  }

  if (esImagen && fuente && !imgError) {
    return (
      <img
        src={fuente}
        alt=""
        onError={() => setImgError(true)}
        className="size-10 rounded-lg object-cover border border-line shrink-0"
      />
    )
  }

  return (
    <span className="grid size-10 place-items-center rounded-lg bg-blue-50 text-brand shrink-0">
      <Icon name={esImagen ? 'image' : 'file'} size={18} />
    </span>
  )
}

export function AtencionClinicaView({
  cita,
  accessToken,
  historiaPaciente,
  edadPaciente,
  inicialesPaciente: _inicialesPaciente,
  evolucionCita,
  onFinalizarAtencion,
  onRecargar: _onRecargar,
  onNavegarHistoriaCompleta,
  procesando = false,
}: AtencionClinicaViewProps) {
  // Hook de borrador seguro en localStorage indexado por cita
  const draft = useAtencionClinicaDraft(cita.idCita)
  const tabActiva = (draft.borrador.tabActiva as TabAtencion) || 'ANAMNESIS'
  const setTabActiva = draft.setTabActiva

  const [modalAntecedentesOpen, setModalAntecedentesOpen] = useState(false)
  const [modalRecetaOpen, setModalRecetaOpen] = useState(false)
  const [recetaEditando, setRecetaEditando] = useState<{ index: number; item: RecetaItem } | null>(null)
  const [subTabPlanReceta, setSubTabPlanReceta] = useState<'PLAN' | 'RECETA'>('PLAN')
  const [modalTratamientoOpen, setModalTratamientoOpen] = useState(false)
  const [hallazgoParaModal, setHallazgoParaModal] = useState<HallazgoAtencionDraft | null>(null)
  const [planEditando, setPlanEditando] = useState<PlanPropuestoDraft | null>(null)
  const [verHallazgosEnEvolucion, setVerHallazgosEnEvolucion] = useState(false)
  const [modalFinalizarOpen, setModalFinalizarOpen] = useState(false)
  const [confirmarEliminar, setConfirmarEliminar] = useState<
    | { tipo: 'RECETA'; index: number; label: string }
    | { tipo: 'HALLAZGO'; id: string; label: string }
    | { tipo: 'PLAN'; id: string; label: string }
    | { tipo: 'CANCELAR_ITEM_BD'; id: number; label: string }
    | { tipo: 'DOCUMENTO'; id: number | string; label: string }
    | null
  >(null)
  const [serviciosCatalogo, setServiciosCatalogo] = useState<Servicio[]>([])
  const [marcandoItemId, setMarcandoItemId] = useState<number | null>(null)

  // Estado local para historia clínica del paciente (alergias/antecedentes)
  const [historiaActual, setHistoriaActual] = useState<HistoriaClinicaResponse | null>(historiaPaciente)

  useEffect(() => {
    setHistoriaActual(historiaPaciente)
  }, [historiaPaciente])

  // Datos clínicos del paciente
  const [odontograma, setOdontograma] = useState<OdontogramaResponse | null>(null)
  const [condiciones, setCondiciones] = useState<CondicionOdontograma[]>([])
  const [piezasCatalogo, setPiezasCatalogo] = useState<PiezaDentalCatalogoItem[]>([])
  const [planes, setPlanes] = useState<PlanTratamientoResponse[]>([])

  // Campos del borrador
  const motivoConsulta = draft.borrador.motivoConsulta
  const setMotivoConsulta = draft.setMotivoConsulta
  const enfermedadActual = draft.borrador.enfermedadActual
  const setEnfermedadActual = draft.setEnfermedadActual

  const procedimientoRealizado = draft.borrador.procedimientoRealizado || evolucionCita?.procedimiento || ''
  const notaEvolucion = draft.borrador.notaEvolucion || evolucionCita?.observaciones || ''
  const setNotaEvolucion = draft.setNotaEvolucion
  const indicacionesPaciente = draft.borrador.indicacionesPaciente || evolucionCita?.indicaciones || ''
  const setIndicacionesPaciente = draft.setIndicacionesPaciente

  // Subida de radiografías embebida
  const [tipoDocSubida, setTipoDocSubida] = useState('RADIOGRAFIA_PANORAMICA')
  const [archivoSeleccionado, setArchivoSeleccionado] = useState<File | null>(null)
  const [subiendoArchivo, setSubiendoArchivo] = useState(false)
  const [errorSubida, setErrorSubida] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const documentosSesion = draft.borrador.documentosSesion

  // Receta y próxima cita
  const recetasSesion = draft.borrador.recetasSesion
  const proximaCitaSugerida = draft.borrador.proximaCitaSugerida
  const setProximaCitaSugerida = draft.setProximaCitaSugerida
  const pedirRecepcionAgendar = draft.borrador.pedirRecepcionAgendar
  const setPedirRecepcionAgendar = draft.setPedirRecepcionAgendar
  const hallazgosActuales = draft.borrador.hallazgosSesion

  // Tiempo en atención (minutos reales transcurridos)
  const [minutosEnAtencion, setMinutosEnAtencion] = useState<number>(1)

  useEffect(() => {
    const calcularTiempo = () => {
      if (!cita.fechaHoraInicio) return 1
      const inicio = new Date(cita.fechaHoraInicio).getTime()
      const ahora = Date.now()
      if (isNaN(inicio)) return 1
      const diffMin = Math.floor((ahora - inicio) / 60000)
      return diffMin > 0 ? diffMin : 1
    }
    setMinutosEnAtencion(calcularTiempo())
    const interval = setInterval(() => {
      setMinutosEnAtencion(calcularTiempo())
    }, 30000)
    return () => clearInterval(interval)
  }, [cita.fechaHoraInicio])

  useEffect(() => {
    let activo = true
    const cargarDatos = async () => {
      try {
        const [conds, piezas, odonto, planesList, servsList] = await Promise.allSettled([
          clinicalApi.listarCondiciones(accessToken),
          clinicalApi.listarPiezasDentales(accessToken),
          clinicalApi.obtenerOdontograma(accessToken, cita.pacienteId),
          tratamientoApi.obtenerPlanes(accessToken, cita.pacienteId),
          serviciosApi.listar(accessToken).catch(() => serviciosApi.listarCatalogo(accessToken)),
        ])

        if (!activo) return
        if (conds.status === 'fulfilled' && conds.value) setCondiciones(conds.value)
        if (piezas.status === 'fulfilled' && piezas.value) setPiezasCatalogo(piezas.value)
        if (odonto.status === 'fulfilled' && odonto.value) setOdontograma(odonto.value)
        if (planesList.status === 'fulfilled' && planesList.value) setPlanes(planesList.value)
        if (servsList.status === 'fulfilled' && Array.isArray(servsList.value)) {
          setServiciosCatalogo(servsList.value.filter(s => s.activo !== false))
        }
      } catch {
        // ignore
      }
    }

    void cargarDatos()
    return () => {
      activo = false
    }
  }, [accessToken, cita.pacienteId])

  // Desglose estructurado de alergias y antecedentes médicos
  const alertasMedicas = useMemo(() => {
    const alergiasRaw = (historiaActual?.alergias || '').trim()
    const antecedentesRaw = (historiaActual?.antecedentesMedicos || historiaActual?.antecedentes || '').trim()

    const parsear = (texto: string) => {
      if (!texto) return []
      const normalizado = texto.replace(/[()]/g, ',')
      return normalizado
        .split(/[,;/\n•]/)
        .map(s => s.trim())
        .filter(s => {
          if (!s) return false
          const lower = s.toLowerCase()
          return (
            !lower.startsWith('no ') &&
            !lower.startsWith('ningun') &&
            !lower.startsWith('sin ') &&
            !lower.startsWith('niega') &&
            !lower.startsWith('aparentemente') &&
            !lower.startsWith('anestesia local') &&
            lower !== 'ninguno' &&
            lower !== 'ninguna' &&
            lower !== 'no'
          )
        })
        .map(s => s.charAt(0).toUpperCase() + s.slice(1))
    }

    const listaAlergias = parsear(alergiasRaw)
    const listaAntecedentes = parsear(antecedentesRaw)

    return {
      alergias: listaAlergias,
      antecedentes: listaAntecedentes,
      tiene: listaAlergias.length > 0 || listaAntecedentes.length > 0,
    }
  }, [historiaPaciente])

  // Manejo de archivo / radiografía embebida
  const handleSeleccionarArchivo = (file: File) => {
    setArchivoSeleccionado(file)
  }

  const handleSubirArchivoEmbebido = async () => {
    if (!archivoSeleccionado) return
    const localUrl = URL.createObjectURL(archivoSeleccionado)
    const nombreArchivo = archivoSeleccionado.name
    const tipoElegido = tipoDocSubida

    setErrorSubida(null)

    try {
      setSubiendoArchivo(true)
      const formData = new FormData()
      formData.append('archivo', archivoSeleccionado)
      formData.append('tipoDocumento', tipoElegido)
      formData.append('citaId', String(cita.idCita))
      formData.append('visiblePaciente', 'true')

      const res = await documentoApi.subirDocumento(accessToken, cita.pacienteId, formData)
      draft.agregarDocumentoSesion({
        id: res.id,
        nombre: res.nombreOriginal || nombreArchivo,
        tipo: res.tipoDocumento || tipoElegido,
        url: res.urlDescarga || localUrl,
        previewLocalUrl: localUrl,
      })
      toast.success(
        `"${nombreArchivo}" se adjuntó y asoció correctamente a esta atención.`,
        'Archivo adjuntado',
      )
      setArchivoSeleccionado(null)
      if (fileInputRef.current) fileInputRef.current.value = ''
    } catch (err) {
      // Notificar error real sin simular guardados en memoria
      setErrorSubida(
        err instanceof Error
          ? err.message
          : 'Error al subir el archivo a Cloudflare R2. Verifica la conexión o credenciales del almacenamiento.'
      )
    } finally {
      setSubiendoArchivo(false)
    }
  }

  const handleEliminarDocumentoSesion = async (id: number | string) => {
    if (typeof id === 'number') {
      try {
        await documentoApi.eliminarDocumento(accessToken, cita.pacienteId, id)
      } catch {
        // ignore
      }
    }
    draft.eliminarDocumentoSesion(id)
  }

  // Guardar antecedentes y alergias del paciente sin recargar ni desmontar la pantalla de atención
  const handleGuardarAntecedentes = async (datos: {
    alergias: string
    antecedentesMedicos: string
    medicamentosActuales: string
    habitos: string
    antecedentesOdontologicos: string
  }) => {
    try {
      await clinicalApi.actualizarHistoria(accessToken, cita.pacienteId, {
        alergias: datos.alergias,
        antecedentesMedicos: datos.antecedentesMedicos,
        medicamentosActuales: datos.medicamentosActuales,
        habitos: datos.habitos,
        antecedentesOdontologicos: datos.antecedentesOdontologicos,
      })
      const act = await clinicalApi.obtenerHistoria(accessToken, cita.pacienteId)
      if (act) setHistoriaActual(act)
    } catch {
      // ignore
    }
  }

  // Finalizar atención: Abre el modal de confirmación y revisión del acto médico
  const handleAbrirFinalizar = () => {
    setModalFinalizarOpen(true)
  }

  const handleConfirmarFinalizar = async () => {
    // 1. Consolidar atómicamente los hallazgos de la sesión en el odontograma del paciente
    if (draft.borrador.hallazgosSesion.length > 0) {
      for (const h of draft.borrador.hallazgosSesion) {
        try {
          await clinicalApi.actualizarPieza(accessToken, cita.pacienteId, {
            numeroPieza: h.numeroPieza,
            superficie: h.superficie === 'GENERAL' ? undefined : h.superficie,
            idCondicion: h.condicionId,
            observacion: h.observacion,
            estado: (h.estado as EstadoTratamiento) || 'HALLAZGO',
            codigoCondicion: h.codigoCondicion,
          }, cita.idCita)
        } catch {
          // continuar con el siguiente si alguno falla
        }
      }
    }

    const diag =
      hallazgosActuales.length > 0
        ? hallazgosActuales
          .map(h => `Pieza ${h.numeroPieza}: ${h.nombreCondicion}`)
          .join(' · ')
        : motivoConsulta.trim() || cita.servicioNombre || 'Atención odontológica'

    const realizadosHoyNombres = draft.borrador.planesPropuestos
      .filter(p => p.estado === 'REALIZADO')
      .map(p => (p.piezaDental ? `${p.tratamiento} (Pieza ${p.piezaDental})` : p.tratamiento))

    const proc =
      realizadosHoyNombres.length > 0
        ? realizadosHoyNombres.join(', ')
        : procedimientoRealizado.trim() || cita.servicioNombre || 'Atención clínica odontológica'

    // Consolidación estructurada de observaciones (Motivo de consulta + Anamnesis + Nota de evolución)
    const bloquesObs: string[] = []
    if (motivoConsulta.trim()) {
      bloquesObs.push(`[Motivo de consulta]: ${motivoConsulta.trim()}`)
    }
    if (enfermedadActual.trim()) {
      bloquesObs.push(`[Anamnesis / Enfermedad actual]: ${enfermedadActual.trim()}`)
    }
    if (notaEvolucion.trim()) {
      bloquesObs.push(`[Nota de evolución]: ${notaEvolucion.trim()}`)
    }
    const obs = bloquesObs.length > 0 ? bloquesObs.join('\n\n') : undefined

    // Consolidación estructurada de indicaciones (Receta médica + Indicaciones al paciente + Próxima cita)
    const bloquesIndic: string[] = []
    if (recetasSesion.length > 0) {
      const lineasReceta = recetasSesion.map(r => {
        const partes = [r.concentracion, r.dosis, r.frecuencia, r.duracion].filter(Boolean).join(' · ')
        const obsMed = r.observaciones ? ` (Indicaciones: ${r.observaciones})` : ''
        return `• ${r.medicamento}${partes ? ` - ${partes}` : ''}${obsMed}`
      }).join('\n')
      bloquesIndic.push(`[Receta Médica]:\n${lineasReceta}`)
    }
    if (indicacionesPaciente.trim()) {
      bloquesIndic.push(indicacionesPaciente.trim())
    }
    if (proximaCitaSugerida.trim()) {
      bloquesIndic.push(`[Próxima cita sugerida]: ${proximaCitaSugerida.trim()}`)
    }
    const indic = bloquesIndic.length > 0 ? bloquesIndic.join('\n\n') : undefined

    // 2. Persistir plan de tratamiento propuesto / realizado en esta sesión
    if (draft.borrador.planesPropuestos.length > 0) {
      try {
        await tratamientoApi.crearPlan(accessToken, cita.pacienteId, {
          nombre: `Plan de atención ND-${String(cita.idCita).padStart(6, '0')}`,
          odontogramaId: odontograma?.id,
          estado: draft.borrador.planesPropuestos.every(p => p.estado === 'REALIZADO')
            ? 'FINALIZADO'
            : 'PROPUESTO',
          items: draft.borrador.planesPropuestos.map(p => ({
            servicioId: p.servicioId,
            numeroPieza: p.piezaDental,
            superficie: p.superficie,
            diagnostico: p.diagnostico,
            procedimientoSugerido: p.tratamiento,
            precio: Number(p.precioReferencial || 0),
            prioridad: p.prioridad || 'MEDIA',
            origen: p.origen || (p.piezaDental != null ? 'ODONTOGRAMA' : 'MANUAL'),
            estado: p.estado === 'REALIZADO' ? 'REALIZADO' : 'PRESUPUESTADO',
            citaId: cita.idCita,
          })),
        })
      } catch {
        // continuar con el cierre clínico si falla el plan
      }
    }

    // 3. Persistir receta estructurada en backend (tablas receta + receta_detalle) si hay medicamentos
    if (recetasSesion.length > 0) {
      try {
        await clinicalApi.emitirReceta(accessToken, cita.pacienteId, {
          citaId: cita.idCita,
          indicacionesGenerales: indicacionesPaciente.trim() || undefined,
          detalles: recetasSesion.map(r => ({
            medicamento: r.medicamento,
            concentracion: r.concentracion,
            formaFarmaceutica: r.formaFarmaceutica,
            dosis: r.dosis,
            viaAdministracion: r.viaAdministracion,
            tipoAdministracion: r.tipoAdministracion,
            frecuencia: r.frecuencia,
            duracion: r.duracion,
            condicionAdministracion: r.condicionAdministracion,
            dosisMaxima24h: r.dosisMaxima24h,
            observaciones: r.observaciones,
          })),
        })
      } catch {
        // Si el backend aún no tiene el endpoint activo, el resumen queda respaldado en indicaciones
      }
    }

    const exito = await onFinalizarAtencion({
      diagnostico: diag,
      procedimiento: proc,
      observaciones: obs,
      indicaciones: indic,
      actualizarOdontograma: true,
    })

    // 2. Limpiar el borrador solo si el backend confirmó el cierre sin errores
    if (exito !== false) {
      draft.limpiarBorrador()
      setModalFinalizarOpen(false)
    }
  }

  // Odontograma visual combinando el historial clínico con los hallazgos en borrador de la atención
  const odontogramaVisual = useMemo<OdontogramaResponse | null>(() => {
    if (!odontograma) return null
    const piezasCombinadas = [...(odontograma.piezas || [])]

    for (const h of draft.borrador.hallazgosSesion) {
      const idx = piezasCombinadas.findIndex(
        p => p.numeroPieza === h.numeroPieza && (p.superficie || 'GENERAL') === (h.superficie || 'GENERAL')
      )
      const piezaVisual: PiezaDentalDetalle = {
        id: typeof h.id === 'number' ? h.id : 999000 + Math.abs(h.numeroPieza),
        numeroPieza: h.numeroPieza,
        superficie: h.superficie || 'GENERAL',
        idCondicion: h.condicionId,
        nombreCondicion: h.nombreCondicion,
        codigoCondicion: h.codigoCondicion || '',
        colorHexadecimal: h.colorHexadecimal || '#EF4444',
        observacion: h.observacion,
        estado: (h.estado as EstadoTratamiento) || 'HALLAZGO',
        fecha: new Date().toISOString(),
      }
      if (idx >= 0) {
        piezasCombinadas[idx] = piezaVisual
      } else {
        piezasCombinadas.push(piezaVisual)
      }
    }

    return {
      ...odontograma,
      piezas: piezasCombinadas,
    }
  }, [odontograma, draft.borrador.hallazgosSesion])

  // Determinar si el servicio requiere odontograma de forma obligatoria
  const servicioRequiereOdontograma = useMemo(() => {
    const s = (cita.servicioNombre || '').toLowerCase()
    return (
      s.includes('consulta') ||
      s.includes('evaluaci') ||
      s.includes('diagn') ||
      s.includes('general') ||
      s.includes('integral')
    )
  }, [cita.servicioNombre])

  const planesPropuestos = draft.borrador.planesPropuestos

  // Hallazgos de esta sesión que todavía no han sido vinculados al Plan de tratamiento
  const hallazgosSinPlan = useMemo(() => {
    return hallazgosActuales.filter(
      h =>
        !h.nombreCondicion.toLowerCase().includes('sano') &&
        !planesPropuestos.some(p => p.hallazgoId === h.id),
    )
  }, [hallazgosActuales, planesPropuestos])

  const abrirModalVincularHallazgo = (h: HallazgoAtencionDraft) => {
    setPlanEditando(null)
    setHallazgoParaModal(h)
    setModalTratamientoOpen(true)
  }

  const abrirModalProcedimientoManual = () => {
    setPlanEditando(null)
    setHallazgoParaModal(null)
    setModalTratamientoOpen(true)
  }

  const abrirModalEditarPlan = (item: PlanPropuestoDraft) => {
    setHallazgoParaModal(null)
    setPlanEditando(item)
    setModalTratamientoOpen(true)
  }

  const handleGuardarTratamientoModal = (plan: PlanPropuestoDraft) => {
    if (planEditando) {
      draft.actualizarPlanPropuesto(planEditando.id, plan)
    } else {
      draft.agregarPlanPropuesto(plan)
    }
    setPlanEditando(null)
    setHallazgoParaModal(null)
  }

  const vincularTodosHallazgos = () => {
    hallazgosSinPlan.forEach(h => {
      const condNorm = (h.nombreCondicion || '').toLowerCase()
      const matchServicio = serviciosCatalogo.find(s => {
        const nom = s.nombre.toLowerCase()
        if (condNorm.includes('caries') && (nom.includes('curaci') || nom.includes('resina') || nom.includes('restauraci'))) return true
        if (condNorm.includes('endodoncia') && (nom.includes('endodoncia') || nom.includes('conducto'))) return true
        if (condNorm.includes('implante') && nom.includes('implante')) return true
        if (condNorm.includes('extracci') && (nom.includes('extracci') || nom.includes('exodoncia'))) return true
        if (condNorm.includes('corona') && nom.includes('corona')) return true
        if (condNorm.includes('sellante') && nom.includes('sellante')) return true
        return nom.includes(condNorm) && condNorm.length >= 4
      })

      draft.agregarPlanPropuesto({
        id: `plan-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        hallazgoId: h.id,
        servicioId: matchServicio?.id,
        piezaDental: h.numeroPieza,
        superficie: h.superficie,
        diagnostico: h.nombreCondicion,
        tratamiento: matchServicio?.nombre || `Tratamiento: ${h.nombreCondicion}`,
        prioridad: condNorm.includes('caries') || condNorm.includes('endodoncia') ? 'ALTA' : 'MEDIA',
        origen: 'ODONTOGRAMA',
        estado: 'PRESUPUESTADO',
        precioReferencial: matchServicio?.precioReferencial ? Number(matchServicio.precioReferencial) : 0,
      })
    })
  }

  const marcarItemPrevioRealizado = async (itemId: number) => {
    try {
      setMarcandoItemId(itemId)
      await tratamientoApi.actualizarEstadoItem(accessToken, cita.pacienteId, itemId, {
        estado: 'REALIZADO',
        citaId: cita.idCita,
      })
      const actualizados = await tratamientoApi.obtenerPlanes(accessToken, cita.pacienteId)
      setPlanes(actualizados)
    } catch {
      // ignore
    } finally {
      setMarcandoItemId(null)
    }
  }

  const cancelarItemPrevio = async (itemId: number) => {
    try {
      setMarcandoItemId(itemId)
      await tratamientoApi.actualizarEstadoItem(accessToken, cita.pacienteId, itemId, {
        estado: 'CANCELADO',
      })
      const actualizados = await tratamientoApi.obtenerPlanes(accessToken, cita.pacienteId)
      setPlanes(actualizados)
    } catch {
      // ignore
    } finally {
      setMarcandoItemId(null)
    }
  }

  const itemsBdPlan = useMemo(() => planes.flatMap(p => p.items || []), [planes])
  const totalRegistrosPlan = planesPropuestos.length + itemsBdPlan.length

  const totalesPlan = useMemo(() => {
    const sesionRealizados = planesPropuestos.filter(p => p.estado === 'REALIZADO')
    const bdRealizadosHoy = itemsBdPlan.filter(
      it => it.estado === 'REALIZADO' && it.citaId === cita.idCita,
    )
    const realizadoHoy =
      sesionRealizados.reduce((acc, p) => acc + Number(p.precioReferencial || 0), 0) +
      bdRealizadosHoy.reduce((acc, it) => acc + Number(it.precio || 0), 0)
    const cantRealizadoHoy = sesionRealizados.length + bdRealizadosHoy.length

    const sesionPresupuestados = planesPropuestos.filter(p => p.estado !== 'REALIZADO')
    const bdPresupuestados = itemsBdPlan.filter(
      it => it.estado === 'PRESUPUESTADO' || it.estado === 'PENDIENTE' || it.estado === 'EN_PROCESO',
    )
    const presupuestado =
      sesionPresupuestados.reduce((acc, p) => acc + Number(p.precioReferencial || 0), 0) +
      bdPresupuestados.reduce((acc, it) => acc + Number(it.precio || 0), 0)
    const cantPresupuestado = sesionPresupuestados.length + bdPresupuestados.length

    return { realizadoHoy, cantRealizadoHoy, presupuestado, cantPresupuestado }
  }, [itemsBdPlan, planesPropuestos, cita.idCita])

  // Checks dinámicos según llenado real del formulario por el odontólogo en esta sesión
  const checkTab1 = Boolean(motivoConsulta.trim())
  const checkTab2 = Boolean(
    hallazgosActuales.length > 0 || !servicioRequiereOdontograma,
  )
  const checkTab3 = Boolean(notaEvolucion.trim())
  const checkTab4 = Boolean(
    planesPropuestos.length > 0 || recetasSesion.length > 0 || proximaCitaSugerida.trim(),
  )

  const tabsInfo = [
    { id: 'ANAMNESIS' as TabAtencion, label: 'Motivo y anamnesis', paso: 1, completo: checkTab1 },
    { id: 'ODONTOGRAMA' as TabAtencion, label: 'Odontograma', paso: 2, completo: checkTab2 },
    { id: 'EVOLUCION' as TabAtencion, label: 'Evolución', paso: 3, completo: checkTab3 },
    { id: 'PLAN_RECETA' as TabAtencion, label: 'Plan y receta', paso: 4, completo: checkTab4 },
  ]

  // Slot con los hallazgos de esta atención para OdontogramView
  const slotHallazgosAtencion = (
    <div className="rounded-2xl border border-line bg-surface p-5 sm:p-6 shadow-xs space-y-5">
      <div>
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-bold uppercase tracking-wider text-muted">
            Hallazgos de esta atención ({hallazgosActuales.length})
          </h4>
          <span className="text-[11px] font-semibold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
            En sesión
          </span>
        </div>

        {hallazgosActuales.length > 0 ? (
          <div className="mt-3 overflow-x-auto rounded-xl border border-line">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-ink-soft text-[11px] font-semibold border-b border-line">
                <tr>
                  <th className="px-3.5 py-2">Pieza</th>
                  <th className="px-3.5 py-2">Condición clínica</th>
                  <th className="px-3.5 py-2">Área afectada</th>
                  <th className="px-3.5 py-2 text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line bg-white">
                {hallazgosActuales.map((h, i) => {
                  const nombrePiezaCatalogo = piezasCatalogo
                    .find(p => p.numeroPieza === h.numeroPieza)
                    ?.nombre?.replace(/\s*\(\d+\)$/, '')
                  return (
                    <tr key={h.id || i} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-3.5 py-2.5 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span className="font-extrabold text-xs text-blue-700 bg-blue-50 border border-blue-200 rounded-lg px-2 py-0.5 shrink-0">
                            Nº {h.numeroPieza}
                          </span>
                          {nombrePiezaCatalogo && (
                            <span className="text-xs text-muted font-medium truncate max-w-[140px]">
                              {nombrePiezaCatalogo}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-3.5 py-2.5">
                        <div className="flex items-center gap-2">
                          <span
                            className="size-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: h.colorHexadecimal || '#EF4444' }}
                          />
                          <span className="font-bold text-ink">
                            {h.nombreCondicion || 'Hallazgo'}
                          </span>
                        </div>
                        {h.observacion && (
                          <p className="text-[11px] text-ink-soft mt-0.5 pl-4.5">
                            {h.observacion}
                          </p>
                        )}
                      </td>
                      <td className="px-3.5 py-2.5 text-ink-soft whitespace-nowrap">
                        {h.superficie === 'GENERAL' || !h.superficie
                          ? 'Toda la pieza'
                          : `Cara ${h.superficie.toLowerCase()}`}
                      </td>
                      <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          title="Eliminar hallazgo de esta sesión"
                          onClick={() =>
                            setConfirmarEliminar({
                              tipo: 'HALLAZGO',
                              id: h.id,
                              label: `Pieza ${h.numeroPieza} · ${h.nombreCondicion || 'Hallazgo'}`,
                            })
                          }
                          className="inline-grid size-7 place-items-center rounded-lg text-muted hover:text-danger hover:bg-danger/10 transition-colors cursor-pointer"
                        >
                          <Icon name="trash" size={15} />
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="mt-3 text-xs text-muted italic bg-slate-50 border border-line/60 rounded-xl p-3">
            No se han registrado hallazgos en esta sesión todavía. Selecciona una pieza y condición a la izquierda.
          </p>
        )}
      </div>

      <div className="pt-4 border-t border-line">
        <h4 className="text-xs font-bold uppercase tracking-wider text-muted">
          Hallazgos previos en historial
        </h4>
        {odontograma?.piezas && odontograma.piezas.length > 0 ? (
          <div className="mt-2.5 overflow-x-auto rounded-xl border border-line">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/80 text-[11px] font-semibold text-ink-soft border-b border-line">
                <tr>
                  <th className="px-3.5 py-2.5">Pieza</th>
                  <th className="px-3.5 py-2.5">Condición clínica</th>
                  <th className="px-3.5 py-2.5">Área afectada</th>
                  <th className="px-3.5 py-2.5">Observación</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line bg-white">
                {odontograma.piezas.map((p, idx) => (
                  <tr key={`${p.numeroPieza}-${p.superficie || 'GENERAL'}-${idx}`} className="hover:bg-slate-50/50">
                    <td className="px-3.5 py-2.5 whitespace-nowrap">
                      <span className="inline-flex items-center rounded-md border border-line bg-slate-50 px-2 py-0.5 font-bold text-ink">
                        N° {p.numeroPieza}
                      </span>
                    </td>
                    <td className="px-3.5 py-2.5 font-semibold text-ink">
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className="size-2 rounded-full shrink-0"
                          style={{ backgroundColor: p.colorHexadecimal || '#64748B' }}
                        />
                        {p.nombreCondicion}
                      </span>
                    </td>
                    <td className="px-3.5 py-2.5 text-ink-soft whitespace-nowrap">
                      {p.superficie && p.superficie !== 'GENERAL'
                        ? `Cara ${p.superficie.toLowerCase()}`
                        : 'Toda la pieza'}
                    </td>
                    <td className="px-3.5 py-2.5 text-ink-soft">
                      {p.observacion || <span className="italic text-muted">Sin observaciones</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="mt-2 text-xs text-muted">
            Sin registros patológicos anteriores. Esta es la primera evaluación registrada del paciente.
          </p>
        )}
      </div>
    </div>
  )

  return (
    <div className="space-y-5">
      {/* ========================================================================= */}
      {/* 1. CABECERA UNIFICADA DE CITA CLÍNICA (ESTILO NEODENT OSCURO PROFUNDO)   */}
      {/* ========================================================================= */}
      <div
        className="rounded-2xl p-6 sm:p-7 text-white shadow-xl relative overflow-hidden border border-slate-800"
        style={{ backgroundColor: '#01031c' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <span className="inline-flex items-center rounded-lg border border-white/15 bg-white/10 px-2.5 py-1 text-xs font-semibold text-slate-200 backdrop-blur-sm">
            Cita odontológica • N.º {citaReferencia(cita.idCita)}
          </span>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 px-2.5 py-1 text-xs font-bold text-emerald-300">
              <span className="size-2 rounded-full bg-emerald-400 animate-pulse" />
              En atención · {minutosEnAtencion} min
            </span>
            <span className="inline-flex items-center rounded-md bg-white/10 px-2.5 py-0.5 text-xs font-medium text-slate-300">
              {historiaPaciente ? 'HC Registrada' : 'Primera vez'}
            </span>
          </div>
        </div>

        <div className="mt-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-white sm:text-[1.75rem]">
              {cita.servicioNombre}
            </h2>
            <p className="mt-1 text-sm font-medium text-slate-300">
              {cita.especialidadNombre || 'Consulta Odontológica'} · {cita.sedeNombre}
            </p>
          </div>

          <button
            type="button"
            onClick={onNavegarHistoriaCompleta}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 hover:bg-white/15 px-3.5 py-2 text-xs font-semibold text-white transition-all cursor-pointer shadow-xs self-start sm:self-center"
          >
            <span>Ver historial completo</span>
            <Icon name="externalLink" size={13} />
          </button>
        </div>

        {/* 3 CAJITAS HOMOLOGADAS CON EFECTO GLASS */}
        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          {/* Cajita 1: Paciente con HC enmascarada institucional */}
          <div className="relative overflow-hidden rounded-xl border border-white/[0.14] bg-white/[0.07] p-4 backdrop-blur-md shadow-[inset_0_1px_1px_0_rgba(255,255,255,0.18),0_8px_16px_-4px_rgba(0,0,0,0.35)] transition-all duration-200 hover:bg-white/[0.10] hover:border-white/25">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
              <Icon name="user" size={14} className="text-slate-300" />
              <span>Paciente</span>
            </div>
            <p className="mt-1.5 text-sm sm:text-base font-bold text-white truncate">
              {cita.pacienteNombre}
            </p>
            <p className="text-xs text-slate-300/80 mt-0.5 font-medium truncate">
              {cita.pacienteTipoDocumento || 'DNI'} {cita.pacienteNumeroDocumento}
              {edadPaciente ? ` · ${edadPaciente} años` : ''}
              {` · HC-${String(historiaPaciente?.id || cita.pacienteId).padStart(6, '0')}`}
            </p>
          </div>

          {/* Cajita 2: Fecha */}
          <div className="relative overflow-hidden rounded-xl border border-white/[0.14] bg-white/[0.07] p-4 backdrop-blur-md shadow-[inset_0_1px_1px_0_rgba(255,255,255,0.18),0_8px_16px_-4px_rgba(0,0,0,0.35)] transition-all duration-200 hover:bg-white/[0.10] hover:border-white/25">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
              <Icon name="calendar" size={14} className="text-slate-300" />
              <span>Fecha</span>
            </div>
            <p className="mt-1.5 text-sm sm:text-base font-bold text-white capitalize">
              {fechaFormato(cita.fechaHoraInicio)}
            </p>
            <p className="text-xs text-slate-300/80 mt-0.5 font-medium">
              Atención en curso
            </p>
          </div>

          {/* Cajita 3: Hora de atención (Inicio y Fin) */}
          <div className="relative overflow-hidden rounded-xl border border-white/[0.14] bg-white/[0.07] p-4 backdrop-blur-md shadow-[inset_0_1px_1px_0_rgba(255,255,255,0.18),0_8px_16px_-4px_rgba(0,0,0,0.35)] transition-all duration-200 hover:bg-white/[0.10] hover:border-white/25">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
              <Icon name="clock" size={14} className="text-slate-300" />
              <span>Hora de atención</span>
            </div>
            <p className="mt-1.5 text-sm sm:text-base font-bold text-white">
              {horaFormato(cita.fechaHoraInicio)} - {horaFormato(cita.fechaHoraFin)}
            </p>
            <p className="text-xs text-slate-300/80 mt-0.5 font-medium">
              {cita.duracionMinutos || 30} minutos
            </p>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 2. INFORMACIÓN CLÍNICA IMPORTANTE (ALERGIAS Y ANTECEDENTES MÉDICOS)       */}
      {/* ========================================================================= */}
      <div className="rounded-2xl border border-line bg-white p-5 sm:p-6 shadow-xs space-y-5">
        {/* Cabecera superior con título y botón Actualizar antecedentes */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h3 className="text-base sm:text-lg font-bold text-ink">
              Información clínica importante
            </h3>
            <p className="text-xs text-ink-soft mt-0.5">
              Antecedentes relevantes para esta atención
            </p>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            icon="edit"
            onClick={() => setModalAntecedentesOpen(true)}
            className="border-blue-200 text-brand bg-white hover:bg-blue-50/60 font-bold text-xs rounded-xl shadow-2xs self-start sm:self-center"
          >
            Actualizar antecedentes
          </Button>
        </div>

        {/* 2 Columnas con divisor vertical */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:divide-x md:divide-line pt-1">
          {/* Columna Izquierda: Alergias registradas */}
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <span className="grid size-11 place-items-center rounded-xl bg-rose-50 text-rose-500 border border-rose-100 shrink-0">
                <Icon name="warning" size={20} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <h4 className="text-sm font-bold text-ink">Alergias registradas</h4>
                  {alertasMedicas.alergias.length > 0 ? (
                    <span className="rounded-full bg-rose-100 text-rose-700 px-2 py-0.5 text-[11px] font-bold">
                      {alertasMedicas.alergias.length} alerta{alertasMedicas.alergias.length !== 1 ? 's' : ''}
                    </span>
                  ) : (
                    <span className="rounded-full bg-slate-100 text-ink-soft px-2 py-0.5 text-[11px] font-bold">
                      0 alertas
                    </span>
                  )}
                </div>
                <p className="text-xs text-ink-soft mt-0.5">
                  Revisar antes de indicar medicamentos o realizar procedimientos.
                </p>
              </div>
            </div>

            {/* Chips de Alergias */}
            <div className="flex flex-wrap gap-2 pt-1">
              {alertasMedicas.alergias.length > 0 ? (
                alertasMedicas.alergias.map((alergia, i) => (
                  <span
                    key={i}
                    className="inline-flex items-center gap-1.5 rounded-full bg-rose-50/70 border border-rose-200 px-3 py-1 text-xs font-semibold text-rose-900 shadow-2xs"
                  >
                    <span className="size-1.5 rounded-full bg-rose-600 shrink-0" />
                    <span>{alergia}</span>
                  </span>
                ))
              ) : (
                <p className="text-xs text-ink-soft italic bg-slate-50 border border-line/60 rounded-xl px-3 py-2">
                  Sin alergias registradas para este paciente.
                </p>
              )}
            </div>
          </div>

          {/* Columna Derecha: Antecedentes médicos */}
          <div className="space-y-4 md:pl-6">
            <div className="flex items-start gap-3">
              <span className="grid size-11 place-items-center rounded-xl bg-amber-50 text-amber-600 border border-amber-100 shrink-0">
                <Icon name="plus" size={20} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <h4 className="text-sm font-bold text-ink">Antecedentes médicos</h4>
                  {alertasMedicas.antecedentes.length > 0 ? (
                    <span className="rounded-full bg-amber-100 text-amber-800 px-2 py-0.5 text-[11px] font-bold">
                      {alertasMedicas.antecedentes.length} registrado{alertasMedicas.antecedentes.length !== 1 ? 's' : ''}
                    </span>
                  ) : (
                    <span className="rounded-full bg-slate-100 text-ink-soft px-2 py-0.5 text-[11px] font-bold">
                      0 registrados
                    </span>
                  )}
                </div>
                <p className="text-xs text-ink-soft mt-0.5">
                  Condiciones de salud que pueden influir en la atención.
                </p>
              </div>
            </div>

            {/* Chips de Antecedentes */}
            <div className="flex flex-wrap gap-2 pt-1">
              {alertasMedicas.antecedentes.length > 0 ? (
                alertasMedicas.antecedentes.map((ant, i) => (
                  <span
                    key={i}
                    className="inline-flex items-center gap-1.5 rounded-full bg-amber-50/70 border border-amber-200 px-3 py-1 text-xs font-semibold text-amber-900 shadow-2xs"
                  >
                    <span className="size-1.5 rounded-full bg-amber-600 shrink-0" />
                    <span>{ant}</span>
                  </span>
                ))
              ) : (
                <p className="text-xs text-ink-soft italic bg-slate-50 border border-line/60 rounded-xl px-3 py-2">
                  Sin patologías ni antecedentes médicos registrados.
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Footer con nota de información declarada */}
        <div className="flex items-center gap-2 pt-4 border-t border-line text-xs text-ink-soft">
          <Icon name="info" size={14} className="text-ink-soft shrink-0" />
          <p>
            <strong className="font-semibold text-ink">Información declarada en la historia clínica.</strong> Confirmar vigencia y detalles con el paciente.
          </p>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 3. BARRA DE PASOS / TABS CON BORDES REDONDEADOS COMPLETOS Y CHECKS      */}
      {/* ========================================================================= */}
      <div className="rounded-2xl border border-line bg-white p-2.5 sm:p-3 shadow-xs">
        <div className="flex flex-wrap gap-2 sm:gap-3">
          {tabsInfo.map(tab => {
            const active = tabActiva === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setTabActiva(tab.id)}
                className={`flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-semibold transition-all cursor-pointer border ${active
                    ? 'border-brand bg-blue-50/50 text-brand shadow-2xs ring-1 ring-brand/30 font-bold'
                    : 'border-line/70 bg-white text-ink-soft hover:bg-slate-50 hover:text-ink hover:border-line'
                  }`}
              >
                {tab.completo ? (
                  <span className="grid size-5 place-items-center rounded-full bg-emerald-600 text-white font-bold shadow-2xs">
                    <Icon name="check" size={12} />
                  </span>
                ) : (
                  <span
                    className={`grid size-5 place-items-center rounded-full border text-[11px] font-bold ${active
                        ? 'border-brand text-brand bg-white'
                        : 'border-slate-300 text-ink-soft bg-slate-50'
                      }`}
                  >
                    {tab.paso}
                  </span>
                )}
                <span>{tab.label}</span>
              </button>
            )
          })}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 4. CONTENIDO PRINCIPAL (COLUMNA CLÍNICA + PANEL LATERAL)                  */}
      {/* ========================================================================= */}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_19rem] items-start min-w-0">
        {/* COLUMNA CLÍNICA PRINCIPAL */}
        <div className="space-y-5 min-w-0 w-full">
          {/* TAB 1: ANAMNESIS */}
          {tabActiva === 'ANAMNESIS' && (
            <div className="space-y-4 min-w-0 w-full">
              <Card className="p-6 bg-white border border-line shadow-xs space-y-5">
                <div>
                  <h3 className="text-base font-bold text-ink">Motivo de consulta y anamnesis</h3>
                  <p className="text-xs text-ink-soft mt-0.5">
                    Registre el motivo expresado por el paciente y el relato de su sintomatología actual.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-ink mb-1.5">
                    Motivo de consulta
                  </label>
                  <Input
                    value={motivoConsulta}
                    onChange={e => setMotivoConsulta(e.target.value)}
                    maxLength={200}
                    placeholder="Ej.: Dolor dental, molestia al masticar, revisión periódica..."
                  />
                  <p
                    className={`mt-1 text-right text-[11px] font-medium ${motivoConsulta.length >= 180 ? 'text-amber-600' : 'text-muted'
                      }`}
                  >
                    {motivoConsulta.length} / 200
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-ink mb-1.5">
                    Enfermedad actual / anamnesis
                  </label>
                  <textarea
                    className="w-full rounded-xl border border-line bg-white p-3.5 text-sm text-ink focus:border-brand focus:outline-none resize-none h-32 leading-relaxed"
                    maxLength={1000}
                    placeholder="Ej.: Refiere sensibilidad al frío en molar superior derecho desde hace 2 semanas. Sin dolor espontáneo ni inflamación visible..."
                    value={enfermedadActual}
                    onChange={e => setEnfermedadActual(e.target.value)}
                  />
                  <p
                    className={`mt-1 text-right text-[11px] font-medium ${enfermedadActual.length >= 900 ? 'text-amber-600' : 'text-muted'
                      }`}
                  >
                    {enfermedadActual.length} / 1000
                  </p>
                </div>
              </Card>
            </div>
          )}

          {/* TAB 2: ODONTOGRAMA (MAPA ARRIBA + PANEL Y HALLAZGOS ABAJO) */}
          {tabActiva === 'ODONTOGRAMA' && (
            <div className="space-y-5 min-w-0 w-full">
              <OdontogramView
                odontograma={odontogramaVisual}
                condiciones={condiciones}
                piezasCatalogo={piezasCatalogo}
                readOnly={false}
                modoAtencion={true}
                hallazgosAtencionSlot={slotHallazgosAtencion}
                onActualizarPieza={async (numPieza, superf, idCond, obs, estado, codCond) => {
                  const condObj = condiciones.find(c => c.id === idCond)
                  draft.agregarHallazgoSesion({
                    numeroPieza: numPieza,
                    superficie: superf || 'GENERAL',
                    condicionId: idCond,
                    nombreCondicion: condObj?.nombre || 'Hallazgo',
                    codigoCondicion: codCond || condObj?.codigo || '',
                    colorHexadecimal: condObj?.colorHexadecimal || '#EF4444',
                    observacion: obs,
                    estado: estado || 'HALLAZGO',
                  })
                }}
                onLimpiarPieza={async (numPieza, superf) => {
                  const sup = superf || 'GENERAL'
                  const hallazgoExistente = draft.borrador.hallazgosSesion.find(
                    h => h.numeroPieza === numPieza && (h.superficie || 'GENERAL') === sup
                  )
                  if (hallazgoExistente) {
                    draft.eliminarHallazgoSesion(hallazgoExistente.id)
                  }
                }}
              />
            </div>
          )}

          {/* TAB 3: EVOLUCIÓN CLÍNICA */}
          {tabActiva === 'EVOLUCION' && (
            <div className="space-y-4">
              <Card className="p-6 bg-white border border-line shadow-xs space-y-5">
                {/* Encabezado */}
                <div>
                  <h3 className="text-base font-bold text-ink">Evolución clínica</h3>
                  <p className="text-xs text-ink-soft mt-0.5">
                    Detalle de la atención realizada hoy. Se firma con tu nombre al finalizar.
                  </p>
                </div>

                {/* Colapsable: Consultar hallazgos del odontograma (solo lectura) */}
                {hallazgosActuales.length > 0 && (
                  <div className="space-y-2.5">
                    <button
                      type="button"
                      onClick={() => setVerHallazgosEnEvolucion(prev => !prev)}
                      className="w-full flex items-center justify-between rounded-xl border border-line bg-slate-50/70 px-3.5 py-2.5 text-xs font-semibold text-brand hover:bg-brand-soft/30 transition-colors cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <Icon name="search" size={14} />
                        <span>Consultar hallazgos del odontograma ({hallazgosActuales.length})</span>
                      </span>
                      <Icon
                        name="chevronDown"
                        size={15}
                        className={`transition-transform duration-200 ${verHallazgosEnEvolucion ? 'rotate-180' : ''
                          }`}
                      />
                    </button>

                    {verHallazgosEnEvolucion && (
                      <div className="rounded-xl border border-line bg-slate-50/60 p-3.5 space-y-2 animate-in fade-in duration-150">
                        <div className="space-y-1.5">
                          {hallazgosActuales.map(h => (
                            <div
                              key={h.id}
                              className="flex items-center justify-between gap-3 text-xs py-1"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span
                                  className="size-2 rounded-full shrink-0"
                                  style={{ backgroundColor: h.colorHexadecimal || '#EF4444' }}
                                />
                                <span className="font-bold text-ink truncate">
                                  {h.numeroPieza} · {h.nombreCondicion}
                                </span>
                              </div>
                              <span className="text-[11px] text-ink-soft shrink-0">
                                {h.superficie && h.superficie !== 'GENERAL'
                                  ? `${h.superficie.charAt(0).toUpperCase()}${h.superficie.slice(1).toLowerCase()}`
                                  : 'Toda la pieza'}
                              </span>
                            </div>
                          ))}
                        </div>
                        <p className="border-t border-line pt-2 text-[11px] text-muted">
                          Información de referencia · Solo lectura
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {/* 1. Nota de evolución (obligatoria) */}
                <div>
                  <label className="block text-xs font-bold text-ink mb-1.5">
                    Nota de evolución <span className="text-danger">*</span>
                  </label>
                  <textarea
                    className="w-full rounded-xl border border-line bg-white p-3.5 text-sm text-ink focus:border-brand focus:outline-none resize-none h-32 leading-relaxed"
                    maxLength={2000}
                    placeholder="Describe el desarrollo de la atención, procedimientos efectuados, técnica empleada, anestesia, materiales, respuesta del paciente y complicaciones..."
                    value={notaEvolucion}
                    onChange={e => setNotaEvolucion(e.target.value)}
                  />
                  <p
                    className={`mt-1 text-right text-[11px] font-medium ${notaEvolucion.length >= 1800 ? 'text-amber-600' : 'text-muted'
                      }`}
                  >
                    {notaEvolucion.length} / 2000
                  </p>
                </div>

                {/* 3. Indicaciones al paciente (opcional) */}
                <div>
                  <label className="block text-xs font-bold text-ink mb-1.5">
                    Indicaciones al paciente <span className="font-normal text-ink-soft">(opcional)</span>
                  </label>
                  <textarea
                    className="w-full rounded-xl border border-line bg-white p-3.5 text-sm text-ink focus:border-brand focus:outline-none resize-none h-20 leading-relaxed"
                    maxLength={1000}
                    placeholder="Cuidados posteriores, higiene oral, recomendaciones y signos de alarma..."
                    value={indicacionesPaciente}
                    onChange={e => setIndicacionesPaciente(e.target.value)}
                  />
                  <p
                    className={`mt-1 text-right text-[11px] font-medium ${indicacionesPaciente.length >= 900 ? 'text-amber-600' : 'text-muted'
                      }`}
                  >
                    {indicacionesPaciente.length} / 1000
                  </p>
                </div>

                {/* ZONA REDISEÑADA DE RADIOGRAFÍAS Y ARCHIVOS */}
                <div className="rounded-2xl border border-line bg-slate-50/60 p-4 sm:p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="grid size-8 place-items-center rounded-lg bg-blue-100 text-brand">
                        <Icon name="image" size={16} />
                      </span>
                      <div>
                        <h4 className="text-xs font-bold text-ink">Radiografías y Archivos de la Sesión</h4>
                        <p className="text-[11px] text-ink-soft">JPG, PNG o PDF hasta 20 MB</p>
                      </div>
                    </div>
                  </div>

                  {/* Fila de controles alineados a la misma altura */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                    <div className="sm:col-span-5">
                      <label className="block text-[11px] font-bold text-ink-soft mb-1 uppercase tracking-wider">
                        Tipo de documento
                      </label>
                      <AnimatedSelect
                        label="Tipo de documento"
                        value={tipoDocSubida}
                        options={TIPOS_DOC_CLINICO}
                        onChange={val => setTipoDocSubida(val)}
                        className="w-full text-xs"
                      />
                    </div>

                    <div className="sm:col-span-5">
                      <label className="block text-[11px] font-bold text-ink-soft mb-1 uppercase tracking-wider">
                        Seleccionar archivo
                      </label>
                      <input
                        type="file"
                        ref={fileInputRef}
                        accept="image/*,application/pdf"
                        onChange={e => {
                          const file = e.target.files?.[0]
                          if (file) handleSeleccionarArchivo(file)
                        }}
                        className="hidden"
                        id="input-archivo-sesion"
                      />
                      <label
                        htmlFor="input-archivo-sesion"
                        className="flex items-center justify-between h-10 w-full rounded-xl border border-dashed border-brand/50 bg-white px-3 text-xs text-ink hover:bg-blue-50/50 transition-colors cursor-pointer"
                      >
                        <span className="truncate font-medium text-ink-soft">
                          {archivoSeleccionado ? archivoSeleccionado.name : 'Elegir archivo...'}
                        </span>
                        <Icon name="upload" size={14} className="text-brand shrink-0 ml-2" />
                      </label>
                    </div>

                    <div className="sm:col-span-2 sm:self-end">
                      <Button
                        type="button"
                        variant="primary"
                        disabled={!archivoSeleccionado || subiendoArchivo}
                        onClick={handleSubirArchivoEmbebido}
                        className="w-full h-10 justify-center text-xs font-bold"
                      >
                        {subiendoArchivo ? (
                          <Icon name="spinner" size={14} className="animate-spin" />
                        ) : (
                          'Adjuntar'
                        )}
                      </Button>
                    </div>
                  </div>

                  {/* Alerta de error real de subida a R2 */}
                  {errorSubida && (
                    <div className="flex items-center justify-between p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                      <div className="flex items-center gap-2 min-w-0">
                        <Icon name="warning" size={16} className="text-red-500 shrink-0" />
                        <span className="leading-relaxed">{errorSubida}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setErrorSubida(null)}
                        className="text-red-500 hover:text-red-700 font-bold ml-2 cursor-pointer shrink-0"
                      >
                        ✕
                      </button>
                    </div>
                  )}

                  {/* Lista de archivos adjuntos con miniatura y tachito para eliminar */}
                  {documentosSesion.length > 0 && (
                    <div className="pt-3 border-t border-line space-y-2">
                      <span className="text-[11px] font-bold text-ink-soft uppercase tracking-wider block">
                        Archivos adjuntos en esta atención ({documentosSesion.length})
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {documentosSesion.map(doc => (
                          <div
                            key={doc.id}
                            className="flex items-center justify-between rounded-xl bg-white border border-line p-2.5 shadow-2xs text-xs"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <MiniaturaDocumentoSesion doc={doc} />
                              <div className="min-w-0 flex-1">
                                <p className="font-bold text-ink truncate">{doc.nombre}</p>
                                <Badge tone="blue" className="mt-1.5 text-[10px]">
                                  {TIPOS_DOC_CLINICO.find(t => t.value === doc.tipo)?.label || doc.tipo}
                                </Badge>
                              </div>
                            </div>

                            <button
                              type="button"
                              title="Eliminar archivo"
                              onClick={() =>
                                setConfirmarEliminar({
                                  tipo: 'DOCUMENTO',
                                  id: doc.id,
                                  label: doc.nombre,
                                })
                              }
                              className="grid size-8 place-items-center rounded-lg text-muted hover:text-danger hover:bg-danger/10 transition-colors cursor-pointer shrink-0 ml-2"
                            >
                              <Icon name="trash" size={17} />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 text-xs text-ink-soft italic pt-1">
                  <Icon name="edit" size={13} />
                  <span>
                    Se firmará como Dr(a). {cita.odontologoNombre} · Especialidad: {cita.especialidadNombre || 'Odontología'}
                  </span>
                </div>
              </Card>
            </div>
          )}

          {/* TAB 4: PLAN Y RECETA */}
          {tabActiva === 'PLAN_RECETA' && (
            <div className="space-y-4">
              <Card className="p-6 bg-white border border-line shadow-xs space-y-6">
                {/* Encabezado + Sub-pestañas independientes */}
                <div className="space-y-4">
                  <div>
                    <h3 className="text-base font-bold text-ink">Plan y receta</h3>
                    <p className="text-xs text-ink-soft mt-0.5">
                      Tratamientos e indicaciones de esta atención.
                    </p>
                  </div>

                  <div className="flex items-center gap-6 border-b border-line">
                    <button
                      type="button"
                      onClick={() => setSubTabPlanReceta('PLAN')}
                      className={`inline-flex items-center gap-2 pb-3 text-xs font-bold border-b-2 transition-colors cursor-pointer ${subTabPlanReceta === 'PLAN'
                          ? 'border-brand text-brand'
                          : 'border-transparent text-ink-soft hover:text-ink'
                        }`}
                    >
                      <Icon name="clipboard" size={15} />
                      <span>Plan de tratamiento</span>
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${subTabPlanReceta === 'PLAN'
                            ? 'bg-brand/10 text-brand'
                            : 'bg-slate-100 text-ink-soft'
                          }`}
                      >
                        {totalRegistrosPlan}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSubTabPlanReceta('RECETA')}
                      className={`inline-flex items-center gap-2 pb-3 text-xs font-bold border-b-2 transition-colors cursor-pointer ${subTabPlanReceta === 'RECETA'
                          ? 'border-brand text-brand'
                          : 'border-transparent text-ink-soft hover:text-ink'
                        }`}
                    >
                      <Icon name="pill" size={15} />
                      <span>Receta médica</span>
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${subTabPlanReceta === 'RECETA'
                            ? 'bg-brand/10 text-brand'
                            : 'bg-slate-100 text-ink-soft'
                          }`}
                      >
                        {recetasSesion.length}
                      </span>
                    </button>
                  </div>
                </div>

                {/* ====================================================== */}
                {/* SUB-TAB 1: PLAN DE TRATAMIENTO                         */}
                {/* ====================================================== */}
                {subTabPlanReceta === 'PLAN' && (
                  <div className="space-y-5">
                    {/* Card: Hallazgos pendientes de vincular */}
                    {hallazgosSinPlan.length > 0 && (
                      <div className="rounded-2xl border border-line bg-slate-50/60 p-4 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <h4 className="text-xs font-bold text-ink">
                              Hallazgos pendientes de vincular ({hallazgosSinPlan.length})
                            </h4>
                            <p className="text-[11px] text-ink-soft">
                              Registrados en el odontograma de esta atención.
                            </p>
                          </div>
                          {hallazgosSinPlan.length > 1 && (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={vincularTodosHallazgos}
                              className="text-xs"
                            >
                              Vincular todos
                            </Button>
                          )}
                        </div>

                        <div className="divide-y divide-line rounded-xl border border-line bg-white overflow-hidden">
                          {hallazgosSinPlan.map(h => (
                            <div
                              key={h.id}
                              className="flex items-center justify-between gap-3 px-3.5 py-2.5 hover:bg-slate-50/70 transition-colors"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <span className="grid size-8 place-items-center rounded-lg border border-line bg-slate-50 text-xs font-extrabold text-ink shrink-0">
                                  {h.numeroPieza}
                                </span>
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <span
                                      className="size-2 rounded-full shrink-0"
                                      style={{ backgroundColor: h.colorHexadecimal || '#EF4444' }}
                                    />
                                    <span className="text-xs font-bold text-ink truncate">
                                      {h.nombreCondicion}
                                    </span>
                                  </div>
                                  <p className="text-[11px] text-ink-soft">
                                    {h.superficie && h.superficie !== 'GENERAL'
                                      ? `Cara ${h.superficie.toLowerCase()}`
                                      : 'Toda la pieza'}
                                  </p>
                                </div>
                              </div>

                              <button
                                type="button"
                                onClick={() => abrirModalVincularHallazgo(h)}
                                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold text-brand hover:bg-brand-soft/60 transition-colors cursor-pointer shrink-0"
                              >
                                <Icon name="plus" size={13} />
                                <span>Vincular</span>
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Encabezado de tabla Tratamientos + Botón + Procedimiento */}
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <h4 className="text-sm font-bold text-ink">Tratamientos</h4>
                          <p className="text-[11px] text-ink-soft">
                            {totalRegistrosPlan} {totalRegistrosPlan === 1 ? 'registro' : 'registros'} en el plan
                          </p>
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          icon="plus"
                          onClick={abrirModalProcedimientoManual}
                        >
                          Procedimiento
                        </Button>
                      </div>

                      {/* Tabla de solo lectura (sin combos editables inline) */}
                      <div className="overflow-x-auto rounded-xl border border-line">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-slate-50 text-ink-soft text-[11px] font-semibold border-b border-line">
                            <tr>
                              <th className="px-3.5 py-2.5">Pieza</th>
                              <th className="px-3.5 py-2.5">Hallazgo / tratamiento</th>
                              <th className="px-3.5 py-2.5">Prioridad</th>
                              <th className="px-3.5 py-2.5">Precio</th>
                              <th className="px-3.5 py-2.5">Estado</th>
                              <th className="px-3.5 py-2.5 text-right">Acción</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-line">
                            {/* 1. Ítems de esta sesión (editables vía modal) */}
                            {planesPropuestos.map(item => (
                              <tr key={item.id} className="bg-white hover:bg-slate-50/70 transition-colors">
                                <td className="px-3.5 py-3 font-extrabold text-brand whitespace-nowrap align-top">
                                  {item.piezaDental ? item.piezaDental : 'General'}
                                </td>
                                <td className="px-3.5 py-3 align-top">
                                  <p className="font-bold text-ink">{item.tratamiento}</p>
                                  <p className="text-[11px] text-ink-soft mt-0.5">
                                    {item.diagnostico
                                      ? `${item.diagnostico} · ${item.superficie && item.superficie !== 'GENERAL'
                                        ? `Cara ${item.superficie.toLowerCase()}`
                                        : 'Toda la pieza'
                                      }`
                                      : 'Registro manual'}
                                  </p>
                                </td>
                                <td className="px-3.5 py-3 whitespace-nowrap align-top">
                                  <span
                                    className={`text-xs font-bold ${item.prioridad === 'ALTA'
                                        ? 'text-amber-600'
                                        : item.prioridad === 'BAJA'
                                          ? 'text-slate-500'
                                          : 'text-ink-soft'
                                      }`}
                                  >
                                    {item.prioridad === 'ALTA'
                                      ? 'Alta'
                                      : item.prioridad === 'BAJA'
                                        ? 'Baja'
                                        : 'Media'}
                                  </span>
                                </td>
                                <td className="px-3.5 py-3 font-bold text-ink whitespace-nowrap align-top">
                                  S/ {Number(item.precioReferencial || 0).toFixed(2)}
                                </td>
                                <td className="px-3.5 py-3 whitespace-nowrap align-top">
                                  <Badge tone={item.estado === 'REALIZADO' ? 'blue' : 'gray'}>
                                    {item.estado === 'REALIZADO' ? 'Realizado hoy' : 'Presupuestado'}
                                  </Badge>
                                </td>
                                <td className="px-3.5 py-3 text-right whitespace-nowrap align-top">
                                  <div className="inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      title="Editar tratamiento"
                                      onClick={() => abrirModalEditarPlan(item)}
                                      className="grid size-8 place-items-center rounded-lg text-muted hover:text-brand hover:bg-brand-soft/60 transition-colors cursor-pointer"
                                    >
                                      <Icon name="edit" size={15} />
                                    </button>
                                    <button
                                      type="button"
                                      title="Desvincular del plan (conserva el hallazgo en el odontograma)"
                                      onClick={() =>
                                        setConfirmarEliminar({
                                          tipo: 'PLAN',
                                          id: item.id,
                                          label: item.tratamiento,
                                        })
                                      }
                                      className="grid size-8 place-items-center rounded-lg text-muted hover:text-danger hover:bg-danger/10 transition-colors cursor-pointer"
                                    >
                                      <Icon name="trash" size={15} />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            ))}

                            {/* 2. Ítems de planes previos guardados en BD */}
                            {itemsBdPlan
                              .filter(
                                it =>
                                  it.estado !== 'CANCELADO' &&
                                  (it.estado !== 'REALIZADO' || it.citaId === cita.idCita),
                              )
                              .map(it => {
                              const prioridadTexto =
                                it.prioridad === 'ALTA'
                                  ? 'Alta'
                                  : it.prioridad === 'BAJA'
                                    ? 'Baja'
                                    : it.prioridad === 'MEDIA'
                                      ? 'Media'
                                      : it.observaciones?.replace('Prioridad:', '').trim() || 'Media'
                              const esPendiente =
                                it.estado !== 'REALIZADO' && it.estado !== 'CANCELADO'
                              return (
                                <tr
                                  key={`bd-${it.id}`}
                                  className={`transition-colors ${it.estado === 'CANCELADO'
                                      ? 'bg-slate-50/50 opacity-65'
                                      : 'bg-white hover:bg-slate-50/70'
                                    }`}
                                >
                                  <td className="px-3.5 py-3 font-extrabold text-brand whitespace-nowrap align-top">
                                    {it.numeroPieza ? it.numeroPieza : 'General'}
                                  </td>
                                  <td className="px-3.5 py-3 align-top">
                                    <p
                                      className={`font-bold text-ink ${it.estado === 'CANCELADO' ? 'line-through' : ''
                                        }`}
                                    >
                                      {it.procedimientoSugerido || it.servicioNombre || 'Tratamiento'}
                                    </p>
                                    <p className="text-[11px] text-ink-soft mt-0.5">
                                      {it.diagnostico
                                        ? `${it.diagnostico}${it.superficie && it.superficie !== 'GENERAL'
                                          ? ` · Cara ${it.superficie.toLowerCase()}`
                                          : ''
                                        }`
                                        : it.origen === 'MANUAL'
                                          ? 'Registro manual'
                                          : 'Plan previo'}
                                    </p>
                                  </td>
                                  <td className="px-3.5 py-3 whitespace-nowrap align-top">
                                    <span
                                      className={`text-xs font-bold ${prioridadTexto === 'Alta'
                                          ? 'text-amber-600'
                                          : prioridadTexto === 'Baja'
                                            ? 'text-slate-500'
                                            : 'text-ink-soft'
                                        }`}
                                    >
                                      {prioridadTexto}
                                    </span>
                                  </td>
                                  <td className="px-3.5 py-3 font-bold text-ink whitespace-nowrap align-top">
                                    S/ {Number(it.precio || 0).toFixed(2)}
                                  </td>
                                  <td className="px-3.5 py-3 whitespace-nowrap align-top">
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
                                  <td className="px-3.5 py-3 text-right whitespace-nowrap align-top">
                                    {esPendiente ? (
                                      <div className="inline-flex items-center gap-1.5">
                                        <Button
                                          type="button"
                                          variant="outline"
                                          size="sm"
                                          disabled={marcandoItemId === it.id}
                                          onClick={() => marcarItemPrevioRealizado(it.id)}
                                          className="text-[11px]"
                                        >
                                          {marcandoItemId === it.id ? 'Marcando…' : 'Realizado hoy'}
                                        </Button>
                                        <button
                                          type="button"
                                          title="Cancelar tratamiento del plan"
                                          disabled={marcandoItemId === it.id}
                                          onClick={() =>
                                            setConfirmarEliminar({
                                              tipo: 'CANCELAR_ITEM_BD',
                                              id: it.id,
                                              label: it.procedimientoSugerido || 'este tratamiento',
                                            })
                                          }
                                          className="grid size-8 place-items-center rounded-lg text-muted hover:text-danger hover:bg-danger/10 transition-colors cursor-pointer"
                                        >
                                          <Icon name="x" size={14} />
                                        </button>
                                      </div>
                                    ) : it.estado === 'REALIZADO' ? (
                                      <span className="text-[11px] font-semibold text-emerald-700">
                                        ✓ Ejecutado
                                      </span>
                                    ) : (
                                      <span className="text-[11px] text-muted">-</span>
                                    )}
                                  </td>
                                </tr>
                              )
                            })}

                            {totalRegistrosPlan === 0 && (
                              <tr>
                                <td colSpan={6} className="py-8 text-center text-xs text-muted italic">
                                  No hay tratamientos en el plan. Vincula un hallazgo del odontograma o pulsa «+ Procedimiento».
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>

                      {/* 2 Tarjetas resumen inferiores */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                        <div className="rounded-xl border border-line bg-slate-50/70 px-4 py-3.5 space-y-0.5">
                          <p className="text-xs font-medium text-ink-soft">
                            Presupuesto de tratamientos pendientes
                          </p>
                          <p className="text-xl font-extrabold text-ink">
                            S/ {totalesPlan.presupuestado.toFixed(2)}
                          </p>
                          <p className="text-[11px] text-muted">
                            {totalesPlan.cantPresupuestado}{' '}
                            {totalesPlan.cantPresupuestado === 1
                              ? 'procedimiento pendiente'
                              : 'procedimientos pendientes'}
                          </p>
                        </div>

                        <div className="rounded-xl border border-blue-200/70 bg-blue-50/40 px-4 py-3.5 space-y-0.5">
                          <p className="text-xs font-medium text-ink-soft">
                            Realizado hoy · Para cobro
                          </p>
                          <p className="text-xl font-extrabold text-brand">
                            S/ {totalesPlan.realizadoHoy.toFixed(2)}
                          </p>
                          <p className="text-[11px] text-muted">
                            {totalesPlan.cantRealizadoHoy}{' '}
                            {totalesPlan.cantRealizadoHoy === 1
                              ? 'procedimiento realizado'
                              : 'procedimientos realizados'}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* ====================================================== */}
                {/* SUB-TAB 2: RECETA MÉDICA                               */}
                {/* ====================================================== */}
                {subTabPlanReceta === 'RECETA' && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="text-sm font-bold text-ink">Receta médica</h4>
                        <p className="text-[11px] text-ink-soft">
                          {recetasSesion.length}{' '}
                          {recetasSesion.length === 1
                            ? 'medicamento registrado'
                            : 'medicamentos registrados'}
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        icon="plus"
                        onClick={() => {
                          setRecetaEditando(null)
                          setModalRecetaOpen(true)
                        }}
                      >
                        Agregar medicamento
                      </Button>
                    </div>

                    {recetasSesion.length > 0 ? (
                      <div className="space-y-2.5">
                        {recetasSesion.map((r, idx) => (
                          <div
                            key={r.id || idx}
                            className="flex items-start justify-between rounded-xl bg-slate-50 border border-line p-3.5 text-xs"
                          >
                            <div className="space-y-1 min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                <span className="font-extrabold text-ink">{r.medicamento}</span>
                                {r.dci && (
                                  <span className="text-[10px] font-semibold text-blue-800 bg-blue-100 px-1.5 py-0.5 rounded">
                                    DCI: {r.dci}
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-ink-soft">
                                {[r.concentracion, r.formaFarmaceutica, r.dosis, r.frecuencia, r.duracion]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </p>
                              {r.observaciones && (
                                <p className="text-[11px] text-ink-soft italic">
                                  Indicaciones: {r.observaciones}
                                </p>
                              )}
                            </div>

                            <div className="flex items-center gap-1 shrink-0 ml-2">
                              <button
                                type="button"
                                title="Editar medicamento"
                                onClick={() => {
                                  setRecetaEditando({ index: idx, item: r })
                                  setModalRecetaOpen(true)
                                }}
                                className="grid size-8 place-items-center rounded-lg text-muted hover:text-brand hover:bg-brand-soft/60 transition-colors cursor-pointer"
                              >
                                <Icon name="edit" size={16} />
                              </button>
                              <button
                                type="button"
                                title="Eliminar medicamento"
                                onClick={() =>
                                  setConfirmarEliminar({
                                    tipo: 'RECETA',
                                    index: idx,
                                    label: r.medicamento,
                                  })
                                }
                                className="grid size-8 place-items-center rounded-lg text-muted hover:text-danger hover:bg-danger/10 transition-colors cursor-pointer"
                              >
                                <Icon name="trash" size={17} />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="rounded-xl border border-dashed border-line bg-slate-50/70 py-8 text-center space-y-2">
                        <p className="text-xs text-ink-soft">
                          Sin medicamentos prescritos en esta atención.
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {/* Próxima cita sugerida debajo a ancho completo */}
                <div className="rounded-2xl border border-line p-5 bg-slate-50/40 space-y-3.5">
                  <h4 className="text-xs font-bold text-ink uppercase tracking-wider">Próxima cita sugerida</h4>
                  <Input
                    placeholder="Ej.: en 7 días - Restauración pieza 16"
                    value={proximaCitaSugerida}
                    onChange={e => setProximaCitaSugerida(e.target.value)}
                  />
                  <label className="flex items-center gap-2 text-xs text-ink font-medium cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={pedirRecepcionAgendar}
                      onChange={e => setPedirRecepcionAgendar(e.target.checked)}
                      className="rounded border-line text-brand focus:ring-brand size-4 cursor-pointer"
                    />
                    <span>Pedir a recepción que la agende al finalizar</span>
                  </label>
                </div>
              </Card>
            </div>
          )}
        </div>

        {/* ========================================================================= */}
        {/* 5. PANEL LATERAL DERECHO (RESUMEN DE ATENCIÓN + DATOS DE LA CITA)         */}
        {/* ========================================================================= */}
        <div className="space-y-4">
          {/* Card: Esta atención */}
          <Card className="p-5 bg-white border border-line shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-ink text-sm">Esta atención</h3>
              <span className="text-xs text-ink-soft font-semibold">
                Inició {horaFormato(cita.fechaHoraInicio)}
              </span>
            </div>

            <div className="border-t border-line pt-3 space-y-1">
              {/* 1. Motivo y anamnesis */}
              <button
                type="button"
                onClick={() => setTabActiva('ANAMNESIS')}
                className={`w-full flex items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 text-left transition-colors cursor-pointer ${tabActiva === 'ANAMNESIS' ? 'bg-slate-100/90' : 'hover:bg-slate-50'
                  }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`grid size-5 place-items-center rounded-full border shrink-0 ${checkTab1
                        ? 'border-emerald-500 text-emerald-600 bg-emerald-50'
                        : 'border-slate-300 text-slate-400 bg-white'
                      }`}
                  >
                    <Icon name="check" size={11} />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-ink truncate">Motivo y anamnesis</p>
                    <p className="text-[11px] text-ink-soft truncate">
                      {checkTab1 ? 'Completo' : 'Pendiente'}
                    </p>
                  </div>
                </div>
                <Icon name="chevronRight" size={14} className="text-muted shrink-0" />
              </button>

              {/* 2. Odontograma */}
              <button
                type="button"
                onClick={() => setTabActiva('ODONTOGRAMA')}
                className={`w-full flex items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 text-left transition-colors cursor-pointer ${tabActiva === 'ODONTOGRAMA' ? 'bg-slate-100/90' : 'hover:bg-slate-50'
                  }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`grid size-5 place-items-center rounded-full border shrink-0 ${checkTab2
                        ? 'border-emerald-500 text-emerald-600 bg-emerald-50'
                        : 'border-slate-300 text-slate-400 bg-white'
                      }`}
                  >
                    <Icon name="check" size={11} />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-ink truncate">Odontograma</p>
                    <p className="text-[11px] text-ink-soft truncate">
                      {hallazgosActuales.length > 0
                        ? `${hallazgosActuales.length} ${hallazgosActuales.length === 1 ? 'hallazgo registrado' : 'hallazgos registrados'}`
                        : 'Sin hallazgos registrados'}
                    </p>
                  </div>
                </div>
                <Icon name="chevronRight" size={14} className="text-muted shrink-0" />
              </button>

              {/* 3. Evolución (requerido) */}
              <button
                type="button"
                onClick={() => setTabActiva('EVOLUCION')}
                className={`w-full flex items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 text-left transition-colors cursor-pointer ${tabActiva === 'EVOLUCION' ? 'bg-slate-100/90' : 'hover:bg-slate-50'
                  }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {checkTab3 ? (
                    <span className="grid size-5 place-items-center rounded-full border border-emerald-500 text-emerald-600 bg-emerald-50 shrink-0">
                      <Icon name="check" size={11} />
                    </span>
                  ) : (
                    <span className="grid size-5 place-items-center rounded-full border border-amber-500 text-amber-600 bg-amber-50 shrink-0 font-extrabold text-[11px]">
                      !
                    </span>
                  )}
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-ink truncate">Evolución</p>
                    <p
                      className={`text-[11px] truncate ${checkTab3 ? 'text-ink-soft' : 'font-semibold text-amber-700'
                        }`}
                    >
                      {checkTab3 ? 'Completo' : 'Nota clínica pendiente'}
                    </p>
                  </div>
                </div>
                <Icon name="chevronRight" size={14} className="text-muted shrink-0" />
              </button>

              {/* 4. Plan y receta */}
              <button
                type="button"
                onClick={() => setTabActiva('PLAN_RECETA')}
                className={`w-full flex items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 text-left transition-colors cursor-pointer ${tabActiva === 'PLAN_RECETA' ? 'bg-slate-100/90' : 'hover:bg-slate-50'
                  }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`grid size-5 place-items-center rounded-full border shrink-0 ${totalRegistrosPlan > 0 || recetasSesion.length > 0
                        ? 'border-emerald-500 text-emerald-600 bg-emerald-50'
                        : 'border-slate-300 text-slate-400 bg-white'
                      }`}
                  >
                    <Icon name="check" size={11} />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-ink truncate">Plan y receta</p>
                    <p className="text-[11px] text-ink-soft truncate">
                      {totalRegistrosPlan > 0 || recetasSesion.length > 0
                        ? [
                          totalRegistrosPlan > 0
                            ? `${totalRegistrosPlan} ${totalRegistrosPlan === 1 ? 'tratamiento' : 'tratamientos'}`
                            : null,
                          recetasSesion.length > 0
                            ? `${recetasSesion.length} ${recetasSesion.length === 1 ? 'medicamento' : 'medicamentos'}`
                            : null,
                        ]
                          .filter(Boolean)
                          .join(' · ')
                        : 'Opcional'}
                    </p>
                  </div>
                </div>
                <Icon name="chevronRight" size={14} className="text-muted shrink-0" />
              </button>
            </div>

            {/* Separador + Resumen de monto a cobrar en recepción */}
            <div className="border-t border-line pt-4 space-y-3">
              <div className="space-y-0.5">
                <p className="text-xs font-medium text-ink-soft">
                  Total a cobrar en recepción
                </p>
                <p className="text-2xl font-extrabold text-ink tracking-tight">
                  S/ {totalesPlan.realizadoHoy.toFixed(2)}
                </p>
                <p className="text-[11px] text-muted">
                  {totalesPlan.cantRealizadoHoy > 0
                    ? `${totalesPlan.cantRealizadoHoy} ${totalesPlan.cantRealizadoHoy === 1 ? 'procedimiento realizado hoy' : 'procedimientos realizados hoy'}`
                    : 'Sin procedimientos realizados hoy'}
                </p>
              </div>

              <Button
                type="button"
                variant="primary"
                onClick={handleAbrirFinalizar}
                disabled={procesando || !checkTab3}
                className="w-full justify-center py-2.5 font-bold shadow-sm"
              >
                Finalizar atención
              </Button>

              {!checkTab3 && (
                <p className="text-[11px] font-medium text-amber-700 text-center">
                  Completa la nota de evolución para finalizar.
                </p>
              )}
            </div>
          </Card>

          {/* Card: Datos de la cita */}
          <Card className="p-5 bg-white border border-line shadow-xs space-y-3">
            <h3 className="font-bold text-ink text-sm">Datos de la cita</h3>
            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-ink-soft">Referencia</span>
                <span className="font-bold text-ink">ND-{String(cita.idCita).padStart(6, '0')}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-ink-soft">Servicio</span>
                <span className="font-semibold text-ink text-right truncate max-w-[150px]">{cita.servicioNombre}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-ink-soft">Duración</span>
                <span className="font-semibold text-ink">{cita.duracionMinutos || 30} minutos</span>
              </div>
            </div>
          </Card>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 6. MODALES AUXILIARES: RECETA, ANTECEDENTES Y CONFIRMAR FINALIZAR        */}
      {/* ========================================================================= */}
      <EmitirRecetaModal
        open={modalRecetaOpen}
        onClose={() => {
          setModalRecetaOpen(false)
          setRecetaEditando(null)
        }}
        recetaInicial={recetaEditando?.item ?? null}
        alergiasPaciente={historiaActual?.alergias}
        onEmitir={receta => {
          if (recetaEditando !== null) {
            draft.actualizarRecetaSesion(recetaEditando.index, receta)
          } else {
            draft.agregarRecetaSesion(receta)
          }
          setRecetaEditando(null)
        }}
      />

      <DefinirTratamientoModal
        open={modalTratamientoOpen}
        onClose={() => {
          setModalTratamientoOpen(false)
          setHallazgoParaModal(null)
          setPlanEditando(null)
        }}
        onGuardar={handleGuardarTratamientoModal}
        serviciosCatalogo={serviciosCatalogo}
        hallazgoVinculado={hallazgoParaModal}
        planInicial={planEditando}
        planesExistentes={planesPropuestos}
      />

      <ConfirmDialog
        open={Boolean(confirmarEliminar)}
        title={
          confirmarEliminar?.tipo === 'RECETA'
            ? '¿Eliminar medicamento de la receta?'
            : confirmarEliminar?.tipo === 'PLAN'
              ? '¿Desvincular tratamiento del plan?'
              : confirmarEliminar?.tipo === 'CANCELAR_ITEM_BD'
                ? '¿Cancelar tratamiento del plan?'
                : confirmarEliminar?.tipo === 'DOCUMENTO'
                  ? '¿Eliminar archivo adjunto?'
                  : '¿Eliminar hallazgo dental?'
        }
        description={
          confirmarEliminar?.tipo === 'RECETA'
            ? `Se quitará «${confirmarEliminar.label}» de la receta de esta atención.`
            : confirmarEliminar?.tipo === 'PLAN'
              ? `Se quitará «${confirmarEliminar.label}» del plan de esta sesión. El hallazgo original se conservará intacto en el odontograma.`
              : confirmarEliminar?.tipo === 'CANCELAR_ITEM_BD'
                ? `«${confirmarEliminar.label}» quedará marcado como Cancelado para conservar la trazabilidad clínica.`
                : confirmarEliminar?.tipo === 'DOCUMENTO'
                  ? `Se eliminará «${confirmarEliminar.label}» de los archivos adjuntos de esta atención.`
                  : confirmarEliminar
                    ? `Se quitará «${confirmarEliminar.label}» del odontograma de esta sesión.`
                    : undefined
        }
        confirmLabel={
          confirmarEliminar?.tipo === 'CANCELAR_ITEM_BD'
            ? 'Sí, cancelar tratamiento'
            : confirmarEliminar?.tipo === 'PLAN'
              ? 'Sí, desvincular'
              : 'Sí, eliminar'
        }
        cancelLabel="Cancelar"
        confirmVariant="danger"
        onCancel={() => setConfirmarEliminar(null)}
        onConfirm={() => {
          if (!confirmarEliminar) return
          if (confirmarEliminar.tipo === 'RECETA') {
            draft.eliminarRecetaSesion(confirmarEliminar.index)
          } else if (confirmarEliminar.tipo === 'PLAN') {
            draft.eliminarPlanPropuesto(confirmarEliminar.id)
          } else if (confirmarEliminar.tipo === 'CANCELAR_ITEM_BD') {
            void cancelarItemPrevio(confirmarEliminar.id)
          } else if (confirmarEliminar.tipo === 'DOCUMENTO') {
            void handleEliminarDocumentoSesion(confirmarEliminar.id)
            toast.info(`"${confirmarEliminar.label}" fue eliminado de esta atención.`, 'Archivo eliminado')
          } else {
            draft.eliminarHallazgoSesion(confirmarEliminar.id)
          }
          setConfirmarEliminar(null)
        }}
      />

      <EditarAntecedentesModal
        open={modalAntecedentesOpen}
        onClose={() => setModalAntecedentesOpen(false)}
        historia={historiaActual}
        pacienteNombre={cita.pacienteNombre}
        pacienteDni={cita.pacienteNumeroDocumento}
        onGuardar={handleGuardarAntecedentes}
      />

      <ModalConfirmarFinalizarAtencion
        open={modalFinalizarOpen}
        onClose={() => setModalFinalizarOpen(false)}
        onConfirmar={handleConfirmarFinalizar}
        cita={cita}
        motivoConsulta={motivoConsulta}
        hallazgosCount={hallazgosActuales.length}
        hallazgosResumen={
          hallazgosActuales.length > 0
            ? `Pieza ${hallazgosActuales[0].numeroPieza}, ${hallazgosActuales[0].nombreCondicion || 'caries oclusal'}`
            : undefined
        }
        servicioRequiereOdontograma={servicioRequiereOdontograma}
        procedimiento={procedimientoRealizado}
        notaEvolucion={notaEvolucion}
        planesCount={planes.length}
        planesResumen={
          planes.length > 0
            ? `${planes.length} plan(es) propuesto(s) · S/ ${(planes[0]?.costoTotal || 0).toFixed(2)}`
            : recetasSesion.length > 0
              ? `${recetasSesion.length} medicamento(s) prescrito(s)`
              : undefined
        }
        recetasCount={recetasSesion.length}
        proximaCitaSugerida={proximaCitaSugerida}
        onIrAPaso={paso => setTabActiva(paso)}
        procesando={procesando}
      />
    </div>
  )
}
