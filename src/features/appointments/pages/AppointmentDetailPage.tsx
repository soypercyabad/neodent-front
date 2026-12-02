import { useEffect, useMemo, useState } from 'react'
import { motion } from 'motion/react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import {
  BackLink,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  Icon,
  Toast,
  Tooltip,
  type ToastAviso,
} from '@/shared/components/ui'
import { useAuth } from '@/features/auth/model/useAuth'
import { citaDetalleApi, type DetalleCita, type HistorialCita, type FinalizarAtencionRequest } from '../api/citaDetalleApi'
import { citaReferencia } from '../model/citaReferencia'
import { AppointmentReasonDialog } from '../components/AppointmentReasonDialog'
import { RegistrarAtencionModal } from '../components/RegistrarAtencionModal'
import { RegistrarPagoModal } from '../components/RegistrarPagoModal'
import { AtencionClinicaView } from '../components/AtencionClinicaView'
import { pagoApi, type ResumenPagoCitaResponse, type RegistrarPagoRequest } from '../api/pagoApi'
import { patientsApi, type PacienteResponse } from '@/features/patients/api/patientsApi'
import { clinicalApi, type EvolucionClinicaResponse, type HistoriaClinicaResponse } from '@/features/patients/api/clinicalApi'
import { tratamientoApi, type PlanTratamientoResponse } from '@/features/patients/api/tratamientoApi'
import {
  extraerMedicamentosDeIndicaciones,
  imprimirRecetaMedica,
} from '@/features/patients/utils/imprimirReceta'
import { imprimirComprobantePago } from '../utils/imprimirComprobante'

const fechaFormato = (fecha: string) =>
  new Intl.DateTimeFormat('es-PE', {
    dateStyle: 'full',
  }).format(
    new Date(`${fecha.slice(0, 10)}T12:00:00`),
  )

const fechaHoraFormato = (fecha: string) =>
  new Intl.DateTimeFormat('es-PE', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(fecha))

const horaFormato = (fecha: string) => {
  const [h, m] = fecha.slice(11, 16).split(':').map(Number)

  return `${String(h % 12 || 12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`
}

const tonoEstado = (
  estado: string,
): 'green' | 'blue' | 'amber' | 'red' | 'gray' => {
  if (estado === 'CONFIRMADA' || estado === 'ATENDIDA') return 'green'
  if (estado === 'PROGRAMADA') return 'blue'
  if (estado === 'EN_ATENCION') return 'amber'
  if (estado === 'CANCELADA' || estado === 'NO_ASISTIO') return 'red'
  return 'gray'
}

const formatearTexto = (texto?: string | null) => {
  if (!texto) return ''
  const limpio = texto.replaceAll('_', ' ').toLowerCase()
  return limpio.charAt(0).toUpperCase() + limpio.slice(1)
}

const etiquetaEstado = (estado?: string | null) => {
  if (!estado) return ''
  const estados: Record<string, string> = {
    PROGRAMADA: 'Programada',
    CONFIRMADA: 'Confirmada',
    EN_ATENCION: 'En atención',
    ATENDIDA: 'Atendida',
    CANCELADA: 'Cancelada',
    NO_ASISTIO: 'No asistió',
  }
  return estados[estado] || formatearTexto(estado)
}

const etiquetaAccion = (accion?: string | null) => {
  if (!accion) return ''
  const acciones: Record<string, string> = {
    CREADA: 'Cita creada',
    CREACION: 'Creación de la cita',
    REPROGRAMACION: 'Reprogramación',
    CANCELACION: 'Cancelación',
    CONFIRMACION_ASISTENCIA: 'Confirmación de asistencia',
    INICIO_ATENCION: 'Inicio de atención',
    FIN_ATENCION: 'Finalización de atención',
    NO_ASISTIO: 'Marcada como no asistió',
    CAMBIO_ESTADO: 'Cambio de estado',
  }
  return acciones[accion] || formatearTexto(accion)
}

function Dato({
  titulo,
  valor,
}: {
  titulo: string
  valor: string
}) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium text-ink-soft">
        {titulo}
      </dt>

      <dd className="mt-1 break-words text-sm font-semibold text-ink">
        {valor}
      </dd>
    </div>
  )
}

type AccionMotivo = 'cancelar' | 'no-asistio' | null

export function AppointmentDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const { accessToken, user } = useAuth()

  const esPaciente = location.pathname.startsWith('/mis-citas/')
  const esAdmin = user?.rol === 'Administrador' || Boolean(user?.rolesRaw?.includes('ADMIN'))
  const esRecepcionista = user?.rol === 'Recepcionista' || Boolean(user?.rolesRaw?.includes('RECEPCIONISTA'))
  const esOdontologo = user?.rol === 'Odontólogo' || user?.rol === 'Odontologo' || Boolean(user?.rolesRaw?.includes('ODONTOLOGO'))
  const administrativo = esAdmin || esRecepcionista
  const esOdontologoPuro = esOdontologo && !administrativo
  const puedeAtenderClinico = esOdontologoPuro

  const volver = esPaciente ? '/mis-citas' : '/citas'

  const rawId = id?.toUpperCase().startsWith('ND-') ? id.slice(3) : id
  const citaId = Number(rawId)
  const idValido =
    Number.isSafeInteger(citaId) &&
    citaId > 0

  const [cita, setCita] = useState<DetalleCita | null>(null)
  const [historial, setHistorial] = useState<HistorialCita[]>([])
  const [evolucionCita, setEvolucionCita] = useState<EvolucionClinicaResponse | null>(null)
  const [resumenPago, setResumenPago] = useState<ResumenPagoCitaResponse | null>(null)
  const [pacienteInfo, setPacienteInfo] = useState<PacienteResponse | null>(null)
  const [historiaPaciente, setHistoriaPaciente] = useState<HistoriaClinicaResponse | null>(null)
  const [planesPaciente, setPlanesPaciente] = useState<PlanTratamientoResponse[]>([])
  const [modalPagoOpen, setModalPagoOpen] = useState(false)
  const [esPagoAdicional, setEsPagoAdicional] = useState(false)
  const [procesandoPago, setProcesandoPago] = useState(false)
  const [loading, setLoading] = useState(true)
  const [procesando, setProcesando] = useState(false)
  const [error, setError] = useState('')
  const [aviso, setAviso] = useState<ToastAviso | null>(
    (location.state as { aviso?: ToastAviso } | null)?.aviso ?? null,
  )
  const [actualizacion, setActualizacion] = useState(0)

  const [confirmarAsistencia, setConfirmarAsistencia] = useState(false)
  const [confirmarInicio, setConfirmarInicio] = useState(false)
  const [confirmarFin, setConfirmarFin] = useState(false)
  const [accionMotivo, setAccionMotivo] = useState<AccionMotivo>(null)

  useEffect(() => {
    const state = location.state as {
      aviso?: ToastAviso
    } | null

    if (!state?.aviso) return

    setAviso(state.aviso)
    window.history.replaceState({}, document.title)
  }, [location.state])

  useEffect(() => {
    if (!accessToken || !idValido) {
      setCita(null)
      setError(
        idValido
          ? 'No se encontró una sesión activa.'
          : 'El identificador de la cita no es válido.',
      )
      setLoading(false)
      return
    }

    let activo = true

    setLoading(true)
    setError('')

    const cargar = async () => {
      try {
        const detalle = await citaDetalleApi.detalle(
          accessToken,
          citaId,
        )

        if (!activo) return
        setCita(detalle)

        if (detalle.estado === 'ATENDIDA') {
          try {
            let evo = await citaDetalleApi.obtenerEvolucion(accessToken, citaId)
            if (!evo && detalle.pacienteId) {
              const evos = await clinicalApi.listarEvoluciones(accessToken, detalle.pacienteId)
              evo = evos.find(e => e.citaId === citaId) || evos[0] || null
            }
            if (activo && evo) setEvolucionCita(evo)
          } catch {
            if (activo && detalle.pacienteId) {
              try {
                const evos = await clinicalApi.listarEvoluciones(accessToken, detalle.pacienteId)
                const evo = evos.find(e => e.citaId === citaId) || evos[0] || null
                if (activo) setEvolucionCita(evo)
              } catch {
                if (activo) setEvolucionCita(null)
              }
            } else {
              if (activo) setEvolucionCita(null)
            }
          }
        } else {
          setEvolucionCita(null)
        }

        try {
          const pagoInfo = await pagoApi.obtenerResumen(accessToken, citaId)
          if (activo) setResumenPago(pagoInfo)
        } catch {
          if (activo) setResumenPago(null)
        }

        if (detalle) {
          try {
            const pac = await patientsApi.obtener(accessToken, detalle.pacienteId)
            if (activo) setPacienteInfo(pac)
          } catch {
            // ignore
          }

          if (esOdontologo) {
            try {
              const hist = await clinicalApi.obtenerHistoria(accessToken, detalle.pacienteId)
              if (activo && hist) setHistoriaPaciente(hist)
            } catch {
              // ignore
            }
            try {
              const planes = await tratamientoApi.obtenerPlanes(accessToken, detalle.pacienteId)
              if (activo && planes) setPlanesPaciente(planes)
            } catch {
              // ignore
            }
          }
        }

        if (administrativo) {
          const cambios = await citaDetalleApi.historial(
            accessToken,
            citaId,
          )

          if (activo) setHistorial(cambios)
        } else {
          setHistorial([])
        }
      } catch (e) {
        if (!activo) return

        setCita(null)
        setError(
          e instanceof Error
            ? e.message
            : 'No se pudo obtener el detalle de la cita.',
        )
      } finally {
        if (activo) setLoading(false)
      }
    }

    void cargar()

    return () => {
      activo = false
    }
  }, [accessToken, citaId, idValido, administrativo, actualizacion,])

  const reprogramaciones = useMemo(
    () =>
      historial.filter(h => h.accion === 'REPROGRAMADA',).length,
    [historial],
  )

  const edadPaciente = useMemo(() => {
    if (historiaPaciente?.edad) return historiaPaciente.edad
    const fNac = pacienteInfo?.fechaNacimiento
    if (!fNac) return null
    const nacimiento = new Date(fNac)
    const hoy = new Date()
    let edad = hoy.getFullYear() - nacimiento.getFullYear()
    const m = hoy.getMonth() - nacimiento.getMonth()
    if (m < 0 || (m === 0 && hoy.getDate() < nacimiento.getDate())) {
      edad--
    }
    return edad > 0 && edad < 120 ? edad : null
  }, [pacienteInfo?.fechaNacimiento, historiaPaciente?.edad])

  const inicialesPaciente = useMemo(() => {
    if (!cita?.pacienteNombre) return 'PA'
    const partes = cita.pacienteNombre.trim().split(/\s+/)
    if (partes.length >= 2) {
      return `${partes[0].charAt(0)}${partes[1].charAt(0)}`.toUpperCase()
    }
    return partes[0].slice(0, 2).toUpperCase()
  }, [cita?.pacienteNombre])

  const alertasMedicas = useMemo(() => {
    const alergias = (historiaPaciente?.alergias || '').trim()
    if (!alergias || alergias.toLowerCase().startsWith('no ') || alergias.toLowerCase().startsWith('ningun') || alergias.toLowerCase().startsWith('niega') || alergias.toLowerCase().startsWith('sin ')) {
      return { tiene: false, items: [] as string[], texto: 'Sin alergias ni contraindicaciones reportadas' }
    }
    const items = alergias
      .split(/[,;\n]+/)
      .map(s => s.trim())
      .filter(Boolean)
    return { tiene: true, items, texto: alergias }
  }, [historiaPaciente?.alergias])

  const ultimaAtencionInfo = useMemo(() => {
    if (cita?.estado === 'ATENDIDA') {
      try {
        const fechaObj = new Date(
          cita.fechaHoraInicio.includes('T')
            ? cita.fechaHoraInicio
            : `${cita.fechaHoraInicio.slice(0, 10)}T12:00:00`
        )
        const fechaTexto = fechaObj.toLocaleDateString('es-PE', {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        })
        return {
          esAtendida: true,
          fecha: `Atendida el ${fechaTexto}`,
          detalle: `Por Dr(a). ${cita.odontologoNombre || 'Tratante'}`,
        }
      } catch {
        return {
          esAtendida: true,
          fecha: 'Atendida hoy',
          detalle: `Por Dr(a). ${cita.odontologoNombre || 'Tratante'}`,
        }
      }
    }
    if (historiaPaciente?.fechaCreacion) {
      const f = new Date(historiaPaciente.fechaCreacion).toLocaleDateString('es-PE', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      })
      return {
        esAtendida: false,
        fecha: 'Primera atención',
        detalle: `HC abierta el ${f}`,
      }
    }
    return {
      esAtendida: false,
      fecha: 'Paciente nuevo',
      detalle: 'Sin atenciones registradas previas',
    }
  }, [cita, historiaPaciente])

  const puedeMarcarInasistenciaDoctor = Boolean(
    cita && ['PROGRAMADA', 'CONFIRMADA'].includes(cita.estado),
  )

  const puedeMarcarNoAsistio = useMemo(() => {
    if (!cita) return false
    if (!['PROGRAMADA', 'CONFIRMADA'].includes(cita.estado)) return false
    const limite = new Date(cita.fechaHoraInicio).getTime() + 15 * 60 * 1000
    return Date.now() >= limite
  }, [cita])

  const fechaFutura = cita ? new Date(cita.fechaHoraInicio).getTime() > Date.now() : false
  const puedeConfirmarAsistencia = administrativo && Boolean(cita && cita.estado === 'PROGRAMADA' && fechaFutura)
  const puedeReprogramar = administrativo && Boolean(cita && ['PROGRAMADA', 'CONFIRMADA'].includes(cita.estado) && fechaFutura)
  const puedeCancelar = administrativo && Boolean(cita && ['PROGRAMADA', 'CONFIRMADA'].includes(cita.estado) && fechaFutura)
  const puedeNoAsistio = administrativo && puedeMarcarNoAsistio

  const esMismoDiaCita = useMemo(() => {
    if (!cita) return false
    const fechaCita = cita.fechaHoraInicio.slice(0, 10)
    const hoy = new Date()
    const hoyStr = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`
    return fechaCita === hoyStr
  }, [cita])

  const puedeIniciarAtencion = useMemo(() => {
    if (!puedeAtenderClinico || !cita || cita.estado !== 'CONFIRMADA') return false
    return esMismoDiaCita
  }, [puedeAtenderClinico, cita, esMismoDiaCita])

  const puedeFinalizarAtencion = puedeAtenderClinico && Boolean(cita && cita.estado === 'EN_ATENCION')

  const tieneAcciones = puedeConfirmarAsistencia || puedeReprogramar ||
    puedeCancelar || puedeNoAsistio || puedeIniciarAtencion || puedeFinalizarAtencion || puedeAtenderClinico

  const recargar = (mensaje?: string) => {
    if (mensaje) setAviso({ tipo: 'success', texto: mensaje })
    setActualizacion(n => n + 1)
  }

  const handleRegistrarPago = async (datos: RegistrarPagoRequest) => {
    if (!accessToken || !cita) return
    try {
      setProcesandoPago(true)
      const res = await pagoApi.registrarPago(accessToken, cita.idCita, datos)
      setModalPagoOpen(false)
      recargar(`Pago de S/ ${Number(res.monto).toFixed(2)} registrado (${res.numeroComprobante || res.tipoComprobante}). Check-in completado.`)
    } catch (e) {
      setAviso({
        tipo: 'error',
        texto: e instanceof Error ? e.message : 'Error al registrar el pago.',
      })
    } finally {
      setProcesandoPago(false)
    }
  }

  const ejecutarSimple = async (
    accion: () => Promise<unknown>,
    mensaje: string,
  ) => {
    if (procesando) return

    setProcesando(true)
    setError('')

    try {
      await accion()
      recargar(mensaje)
      return true
    } catch (e) {
      const msg =
        e instanceof Error
          ? e.message
          : 'No se pudo completar la acción.'
      setError(msg)
      setAviso({ tipo: 'error', texto: msg })
      return false
    } finally {
      setProcesando(false)
    }
  }

  const finalizarConAtencion = async (data: FinalizarAtencionRequest) => {
    if (!accessToken || !cita) return false

    const ok = await ejecutarSimple(
      () =>
        citaDetalleApi.finalizarAtencion(
          accessToken,
          cita.idCita,
          data,
        ),
      'Atención clínica registrada y cita finalizada correctamente.',
    )
    if (ok) {
      setConfirmarFin(false)
    }
    return Boolean(ok)
  }

  const ejecutarConMotivo = async (
    motivo: string,
  ) => {
    if (
      !accessToken ||
      !cita ||
      !accionMotivo ||
      procesando
    ) return

    setProcesando(true)
    setError('')

    try {
      if (accionMotivo === 'cancelar') {
        await citaDetalleApi.cancelar(
          accessToken,
          cita.idCita,
          motivo,
        )

        setAviso({ tipo: 'success', texto: 'Cita cancelada correctamente.' })
      }

      if (accionMotivo === 'no-asistio') {
        await citaDetalleApi.noAsistio(
          accessToken,
          cita.idCita,
          motivo,
        )

        setAviso({ tipo: 'success', texto: 'Cita marcada como no asistida.' })
      }

      setAccionMotivo(null)
      setActualizacion(n => n + 1)
    } catch (e) {
      const msg =
        e instanceof Error
          ? e.message
          : 'No se pudo completar la acción.'
      setError(msg)
      setAviso({ tipo: 'error', texto: msg })
    } finally {
      setProcesando(false)
    }
  }

  return (
    <>
      <BackLink
        items={[
          { label: esPaciente ? 'Mis citas' : 'Citas', to: volver },
          {
            label: cita
              ? citaReferencia(cita.idCita)
              : id
                ? `ND-${String(id).padStart(6, '0')}`
                : 'Detalle de cita',
          },
        ]}
      />

      {/* HEADER PARA PACIENTE */}
      {esPaciente && (
        <header className="mb-6 mt-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-[1.8rem] font-bold tracking-tight text-ink">
              Detalle de mi cita
            </h1>
            <p className="mt-1 text-sm text-ink-soft">
              Consulta los datos esenciales de tu cita odontológica.
            </p>
          </div>
        </header>
      )}

      {/* HEADER PARA ADMINISTRATIVO (ADMIN / RECEPCIONISTA) */}
      {!esPaciente && !esOdontologoPuro && (
        <header className="mb-6 mt-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-[1.8rem] font-bold tracking-tight text-ink">
              Detalle de la cita
            </h1>
            <p className="mt-1 text-sm text-ink-soft">
              Consulta el estado, programación y trazabilidad de la cita.
            </p>
          </div>

          {cita && !loading && (
            <Button
              variant="ghost"
              icon="printer"
              onClick={() => window.print()}
              className="print:hidden"
            >
              Imprimir
            </Button>
          )}
        </header>
      )}

      {error && !loading && !cita && (
        <div className="mb-5 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-danger">
          <Icon name="alertCircle" size={18} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading && (
        <Card className="flex items-center justify-center gap-3 p-12">
          <Icon
            name="spinner"
            size={22}
            className="animate-spin text-brand"
          />
          <p className="text-sm font-medium text-ink-soft">
            Cargando información de la cita…
          </p>
        </Card>
      )}

      {!loading && cita && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="space-y-5"
        >
          {esPaciente ? (
            /* ========================================================================= */
            /* 1. VISTA DETALLE DE MI CITA (PACIENTE)                                     */
            /* ========================================================================= */
            <div className="space-y-6">
              {/* HERO CARD OSCURA INSTITUCIONAL (#01031c) */}
              <div
                className="rounded-2xl p-6 sm:p-7 text-white shadow-xl relative overflow-hidden border border-slate-800"
                style={{ backgroundColor: '#01031c' }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <span className="inline-flex items-center rounded-lg border border-white/15 bg-white/10 px-2.5 py-1 text-xs font-semibold text-slate-200 backdrop-blur-sm">
                    Cita odontológica • N.º {citaReferencia(cita.idCita)}
                  </span>
                  <Badge tone={tonoEstado(cita.estado)}>
                    {etiquetaEstado(cita.estado)}
                  </Badge>
                </div>

                <h2 className="mt-3 text-2xl font-bold tracking-tight text-white sm:text-[1.75rem]">
                  {cita.servicioNombre}
                </h2>
                <p className="mt-1 text-sm font-medium text-slate-300">
                  {cita.especialidadNombre || 'Consulta Odontológica'} · {cita.sedeNombre}
                </p>

                <div className="mt-6 grid gap-3 sm:grid-cols-3">
                  <div className="relative overflow-hidden rounded-xl border border-white/[0.14] bg-white/[0.07] p-4 backdrop-blur-md shadow-[inset_0_1px_1px_0_rgba(255,255,255,0.18),0_8px_16px_-4px_rgba(0,0,0,0.35)] transition-all duration-200 hover:bg-white/[0.10] hover:border-white/25">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
                      <Icon name="calendar" size={14} className="text-slate-300" />
                      <span>Fecha</span>
                    </div>
                    <p className="mt-1.5 text-sm sm:text-base font-bold text-white capitalize">
                      {fechaFormato(cita.fechaHoraInicio)}
                    </p>
                    <p className="text-xs text-slate-300/80 mt-0.5 font-medium">
                      {cita.estado === 'EN_ATENCION' ? 'Atención en curso' : 'Cita programada'}
                    </p>
                  </div>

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

                  <div className="relative overflow-hidden rounded-xl border border-white/[0.14] bg-white/[0.07] p-4 backdrop-blur-md shadow-[inset_0_1px_1px_0_rgba(255,255,255,0.18),0_8px_16px_-4px_rgba(0,0,0,0.35)] transition-all duration-200 hover:bg-white/[0.10] hover:border-white/25">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
                      <Icon name="user" size={14} className="text-slate-300" />
                      <span>Tu odontólogo</span>
                    </div>
                    <p className="mt-1.5 text-sm sm:text-base font-bold text-white truncate">
                      Dr(a). {cita.odontologoNombre}
                    </p>
                    <p className="text-xs text-slate-300/80 mt-0.5 font-medium truncate">
                      {cita.especialidadNombre || 'Odontología'}
                    </p>
                  </div>
                </div>
              </div>

              {/* GRID 2 COLUMNAS */}
              <div className="grid gap-6 lg:grid-cols-2 items-start">
                {/* COLUMNA IZQUIERDA: INFORMACIÓN DE MI ATENCIÓN */}
                <Card className="p-6 space-y-5">
                  <div className="flex items-center gap-3">
                    <span className="grid size-9 place-items-center rounded-xl bg-blue-50 text-brand">
                      <Icon name="tooth" size={18} />
                    </span>
                    <h3 className="font-bold text-ink text-base">
                      Información de mi atención
                    </h3>
                  </div>

                  <div className="divide-y divide-slate-100 text-sm">
                    <div className="py-3 flex justify-between items-center gap-4">
                      <span className="text-ink-soft">Servicio</span>
                      <span className="font-semibold text-ink text-right">{cita.servicioNombre}</span>
                    </div>
                    <div className="py-3 flex justify-between items-center gap-4">
                      <span className="text-ink-soft">Duración estimada</span>
                      <div className="text-right">
                        <span className="font-bold text-ink">{cita.duracionMinutos || 30} minutos</span>
                        <p className="text-xs text-ink-soft">{horaFormato(cita.fechaHoraInicio)} - {horaFormato(cita.fechaHoraFin)}</p>
                      </div>
                    </div>
                  </div>

                  {cita.precioReferencial !== null && (
                    <div className="rounded-xl bg-alt/60 border border-line p-4 flex items-center justify-between">
                      <span className="text-sm text-ink-soft">Precio referencial</span>
                      <span className="text-xl font-bold text-ink">S/ {Number(cita.precioReferencial).toFixed(2)}</span>
                    </div>
                  )}

                  <div className="rounded-xl border border-blue-100 bg-blue-50/70 p-4 text-xs text-blue-900 leading-relaxed">
                    <p className="font-bold mb-1 flex items-center gap-1.5 text-blue-950">
                      <Icon name="info" size={14} />
                      Antes de tu cita
                    </p>
                    Para tu próxima visita, recuerda llegar 10 minutos antes y llevar tu documento de identidad.
                  </div>
                </Card>

                {/* COLUMNA DERECHA: ¿DÓNDE ME ATENDERÁN? */}
                <Card className="p-6 space-y-5">
                  <div className="flex items-center gap-3">
                    <span className="grid size-9 place-items-center rounded-xl bg-blue-50 text-brand">
                      <Icon name="mapPin" size={18} />
                    </span>
                    <h3 className="font-bold text-ink text-base">
                      ¿Dónde me atenderán?
                    </h3>
                  </div>

                  <div>
                    <h4 className="font-bold text-ink text-base">{cita.sedeNombre}</h4>
                    <p className="text-xs text-ink-soft mt-0.5">{cita.sedeDireccion}</p>
                  </div>

                  {/* MAPA ESTILIZADO CON PIN */}
                  <div className="relative h-36 w-full rounded-xl bg-blue-50/80 border border-blue-100 overflow-hidden flex items-center justify-center">
                    <svg className="absolute inset-0 size-full opacity-30 text-blue-200" xmlns="http://www.w3.org/2000/svg">
                      <line x1="0" y1="35" x2="100%" y2="75" stroke="currentColor" strokeWidth="18" />
                      <line x1="25%" y1="0" x2="65%" y2="100%" stroke="currentColor" strokeWidth="22" />
                      <line x1="0" y1="100" x2="100%" y2="25" stroke="currentColor" strokeWidth="14" />
                    </svg>
                    <div className="relative z-10 flex flex-col items-center">
                      <div className="grid size-10 place-items-center rounded-full bg-brand text-white shadow-lg animate-bounce">
                        <Icon name="mapPin" size={20} />
                      </div>
                      <span className="mt-1 rounded-full bg-white/95 px-2.5 py-0.5 text-[11px] font-bold text-ink shadow-sm">
                        {cita.sedeNombre}
                      </span>
                    </div>
                  </div>

                  <div>
                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${cita.sedeNombre} ${cita.sedeDireccion}`)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand hover:underline"
                    >
                      <span>Ver ubicación en Google Maps</span>
                      <Icon name="externalLink" size={13} />
                    </a>
                  </div>

                  <div className="pt-2 flex items-center gap-3">
                    <Button
                      variant="primary"
                      onClick={() => navigate('/mis-citas')}
                      className="flex-1 justify-center"
                    >
                      Volver a mis citas
                    </Button>
                    <Button
                      variant="outline"
                      icon="printer"
                      onClick={() => window.print()}
                      className="print:hidden"
                    >
                      Imprimir
                    </Button>
                  </div>
                </Card>
              </div>

              {/* DETALLE CLÍNICO Y PAGOS PARA PACIENTE (CITA ATENDIDA) */}
              {cita.estado === 'ATENDIDA' && (
                <div className="grid gap-6 lg:grid-cols-2 items-start">
                  {/* RESUMEN CLÍNICO Y RECETA */}
                  <Card className="p-6 space-y-4">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span className="grid size-9 place-items-center rounded-xl bg-emerald-50 text-emerald-600">
                          <Icon name="file" size={18} />
                        </span>
                        <div>
                          <h3 className="font-bold text-ink text-base">Resumen de mi atención</h3>
                          <p className="text-xs text-ink-soft">Diagnóstico, procedimiento e indicaciones</p>
                        </div>
                      </div>
                      {evolucionCita && (
                        <Button
                          variant="outline"
                          size="sm"
                          icon="printer"
                          className="print:hidden"
                          onClick={async () => {
                            let itemsReceta: Array<{ nombre: string; dosis?: string; frecuencia?: string; duracion?: string }> = []
                            try {
                              if (accessToken && cita.pacienteId) {
                                const recetas = await clinicalApi.listarRecetasPaciente(accessToken, cita.pacienteId)
                                const deEstaCita = recetas.filter(r => r.citaId === cita.idCita)
                                const rec = deEstaCita[0] || recetas[0]
                                if (rec && rec.detalles?.length > 0) {
                                  itemsReceta = rec.detalles.map(d => ({
                                    nombre: d.medicamento,
                                    dosis: d.dosis || undefined,
                                    frecuencia: d.frecuencia || undefined,
                                    duracion: d.duracion || undefined,
                                  }))
                                }
                              }
                            } catch {
                              // fallback sin detalles estructurados
                            }
                            const rawIndic = evolucionCita.indicaciones || ''
                            const sinReceta = rawIndic
                              .replace(/\[Receta Médica\]:[\s\S]*?(?=\n\n|$)/i, '')
                              .replace(/\[Próxima cita sugerida\]:[\s\S]*$/i, '')
                              .trim()
                            imprimirRecetaMedica({
                              codigoCita: `ND-${String(cita.idCita).padStart(6, '0')}`,
                              fechaTexto: fechaFormato(cita.fechaHoraInicio),
                              pacienteNombre: cita.pacienteNombre,
                              odontologoNombre: cita.odontologoNombre,
                              indicacionesGenerales: sinReceta || undefined,
                              medicamentos: itemsReceta,
                            })
                          }}
                        >
                          Receta médica
                        </Button>
                      )}
                    </div>

                    {evolucionCita ? (
                      <div className="space-y-3 text-sm">
                        {evolucionCita.diagnostico && (
                          <div className="rounded-xl bg-alt/60 border border-line p-3.5">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-ink-soft mb-1">Diagnóstico</p>
                            <p className="text-ink font-medium">{evolucionCita.diagnostico}</p>
                          </div>
                        )}
                        {evolucionCita.procedimiento && (
                          <div className="rounded-xl bg-alt/60 border border-line p-3.5">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-ink-soft mb-1">Procedimiento realizado</p>
                            <p className="text-ink">{evolucionCita.procedimiento}</p>
                          </div>
                        )}
                        {evolucionCita.indicaciones && (
                          <div className="rounded-xl bg-blue-50/60 border border-blue-100 p-3.5">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-brand mb-1">Indicaciones y recomendaciones</p>
                            <p className="text-ink whitespace-pre-line">
                              {evolucionCita.indicaciones
                                .replace(/\[Receta Médica\]:[\s\S]*?(?=\n\n|$)/i, '')
                                .trim() || 'Ver receta médica adjunta.'}
                            </p>
                          </div>
                        )}
                      </div>
                    ) : (
                      <p className="text-sm text-ink-soft py-2">
                        Tu atención fue registrada. Si necesitas tu receta o detalle clínico, consúltalo en recepción o con tu odontólogo.
                      </p>
                    )}
                  </Card>

                  {/* PAGOS Y BOLETAS */}
                  <Card className="p-6 space-y-4">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span className="grid size-9 place-items-center rounded-xl bg-blue-50 text-brand">
                          <Icon name="creditCard" size={18} />
                        </span>
                        <div>
                          <h3 className="font-bold text-ink text-base">Pagos y comprobantes</h3>
                          <p className="text-xs text-ink-soft">Resumen de tu facturación y boletas</p>
                        </div>
                      </div>
                      {resumenPago?.estadoPagoCita === 'PAGADO_TOTAL' ? (
                        <Badge tone="green">Pagado</Badge>
                      ) : resumenPago?.estadoPagoCita === 'CON_SALDO_PENDIENTE' ? (
                        <Badge tone="amber">Saldo pendiente</Badge>
                      ) : null}
                    </div>

                    <div className="grid grid-cols-3 gap-2.5 text-center">
                      <div className="rounded-xl bg-alt/60 border border-line p-3">
                        <p className="text-[11px] text-ink-soft">Costo</p>
                        <p className="text-sm font-bold text-ink">
                          S/ {Number(resumenPago?.costoServicio ?? cita.precioReferencial ?? 0).toFixed(2)}
                        </p>
                      </div>
                      <div className="rounded-xl bg-emerald-50/70 border border-emerald-100 p-3">
                        <p className="text-[11px] text-emerald-700">Pagado</p>
                        <p className="text-sm font-bold text-emerald-700">
                          S/ {Number(resumenPago?.totalPagado ?? 0).toFixed(2)}
                        </p>
                      </div>
                      <div className="rounded-xl bg-alt/60 border border-line p-3">
                        <p className="text-[11px] text-ink-soft">Saldo</p>
                        <p className="text-sm font-bold text-ink">
                          S/ {Number(resumenPago?.saldoPendiente ?? 0).toFixed(2)}
                        </p>
                      </div>
                    </div>

                    {resumenPago && resumenPago.pagos.length > 0 ? (
                      <div className="space-y-2">
                        <p className="text-xs font-bold text-ink">Comprobantes registrados</p>
                        <div className="space-y-2">
                          {resumenPago.pagos.map(p => (
                            <div key={p.idPago} className="flex items-center justify-between rounded-xl bg-alt/50 border border-line px-3.5 py-2.5 text-xs">
                              <div>
                                <p className="font-semibold text-ink">
                                  {p.tipoComprobante || 'Comprobante'} {p.numeroComprobante ? `· ${p.numeroComprobante}` : ''}
                                </p>
                                <p className="text-ink-soft">{p.metodoPago} · {fechaHoraFormato(p.fechaPago)}</p>
                              </div>
                              <span className="font-bold text-ink">S/ {Number(p.monto).toFixed(2)}</span>
                            </div>
                          ))}
                        </div>
                        <Button
                          variant="outline"
                          icon="printer"
                          className="w-full justify-center print:hidden mt-2"
                          onClick={() => imprimirComprobantePago(cita, resumenPago)}
                        >
                          Imprimir / Descargar boleta de pago
                        </Button>
                      </div>
                    ) : (
                      <p className="text-sm text-ink-soft py-2">
                        Aún no se registran comprobantes de pago para esta cita.
                      </p>
                    )}
                  </Card>
                </div>
              )}
            </div>
          ) : esOdontologoPuro ? (
            /* ========================================================================= */
            /* 2. VISTA ODONTÓLOGO (EN ATENCIÓN O CONSULTA DE CITA)                       */
            /* ========================================================================= */
            cita.estado === 'EN_ATENCION' ? (
              <AtencionClinicaView
                cita={cita}
                accessToken={accessToken || ''}
                historiaPaciente={historiaPaciente}
                edadPaciente={edadPaciente}
                inicialesPaciente={inicialesPaciente}
                evolucionCita={evolucionCita}
                onFinalizarAtencion={async data => {
                  return await finalizarConAtencion(data)
                }}
                onRecargar={recargar}
                onNavegarHistoriaCompleta={() =>
                  navigate(`/pacientes/${cita.pacienteId}/historia-clinica?citaId=${cita.idCita}`)
                }
                procesando={procesando}
              />
            ) : (
              <div className="space-y-5">
                {/* HERO CARD OSCURA INSTITUCIONAL ODONTÓLOGO (#01031c) */}
                <div
                  className="rounded-2xl p-6 sm:p-7 text-white shadow-xl relative overflow-hidden border border-slate-800"
                  style={{ backgroundColor: '#01031c' }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <span className="inline-flex items-center rounded-lg border border-white/15 bg-white/10 px-2.5 py-1 text-xs font-semibold text-slate-200 backdrop-blur-sm">
                      Cita odontológica • N.º {citaReferencia(cita.idCita)}
                    </span>
                    <div className="flex items-center gap-2">
                      <Badge tone={tonoEstado(cita.estado)}>
                        {etiquetaEstado(cita.estado)}
                      </Badge>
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

                    {puedeIniciarAtencion && (
                      <Button
                        variant="primary"
                        onClick={() => setConfirmarInicio(true)}
                        disabled={procesando}
                        className="gap-2 px-6 py-2.5 font-bold shadow-md self-start sm:self-center"
                      >
                        <span>▷ Iniciar atención</span>
                      </Button>
                    )}
                  </div>

                  <div className="mt-6 grid gap-3 sm:grid-cols-3">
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
                        {historiaPaciente || cita.pacienteId ? ` · HC-${String(historiaPaciente?.id || cita.pacienteId).padStart(6, '0')}` : ''}
                      </p>
                    </div>

                    <div className="relative overflow-hidden rounded-xl border border-white/[0.14] bg-white/[0.07] p-4 backdrop-blur-md shadow-[inset_0_1px_1px_0_rgba(255,255,255,0.18),0_8px_16px_-4px_rgba(0,0,0,0.35)] transition-all duration-200 hover:bg-white/[0.10] hover:border-white/25">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
                        <Icon name="calendar" size={14} className="text-slate-300" />
                        <span>Fecha</span>
                      </div>
                      <p className="mt-1.5 text-sm sm:text-base font-bold text-white capitalize">
                        {fechaFormato(cita.fechaHoraInicio)}
                      </p>
                      <p className="text-xs text-slate-300/80 mt-0.5 font-medium">
                        Cita programada
                      </p>
                    </div>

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

                {/* 3 TARJETAS CLÍNICAS */}
                <div className="grid gap-4 sm:grid-cols-3">
                  <Card className="p-4 bg-white border border-line shadow-sm">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-ink-soft">
                      MOTIVO DE LA CITA
                    </p>
                    <p className="mt-1 text-sm font-semibold text-ink leading-snug">
                      {(() => {
                        const matchMotivo = evolucionCita?.observaciones?.match(
                          /\[Motivo de consulta\]:\s*([\s\S]*?)(?=\n\n\[|$)/,
                        )
                        if (matchMotivo && matchMotivo[1].trim()) return matchMotivo[1].trim()
                        if (cita.estado === 'ATENDIDA' && cita.motivo?.startsWith('Atención finalizada:')) {
                          return cita.servicioNombre || 'Consulta Odontológica'
                        }
                        return cita.motivo?.trim() || cita.servicioNombre
                      })()}
                    </p>
                  </Card>

                  <Card className={`p-4 bg-white border shadow-sm ${alertasMedicas.tiene ? 'border-red-200' : 'border-line'}`}>
                    <div className="flex items-center justify-between gap-1.5">
                      <p className={`text-[11px] font-bold uppercase tracking-wider ${alertasMedicas.tiene ? 'text-red-700' : 'text-ink-soft'}`}>
                        ALERTAS MÉDICAS
                      </p>
                      {alertasMedicas.tiene && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-red-100 text-red-800 text-[10px] font-bold px-1.5 py-0.2">
                          <Icon name="warning" size={10} className="text-red-600" />
                          {alertasMedicas.items.length} {alertasMedicas.items.length === 1 ? 'alerta' : 'alertas'}
                        </span>
                      )}
                    </div>

                    {alertasMedicas.tiene ? (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {alertasMedicas.items.map((item, idx) => (
                          <span
                            key={idx}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-red-50 border border-red-200/80 px-2 py-0.5 text-xs font-bold text-red-700"
                          >
                            <span className="size-1.5 rounded-full bg-red-500 shrink-0" />
                            {item}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <div className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-emerald-700 ">
                        <Icon name="shieldCheck" size={13} className="shrink-0" />
                        <span>Sin alergias reportadas</span>
                      </div>
                    )}
                  </Card>

                  <Card className="p-4 bg-white border border-line shadow-sm">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-ink-soft">
                      ÚLTIMA ATENCIÓN
                    </p>
                    <div className="mt-1">
                      <div className="flex items-center gap-1.5">
                        {ultimaAtencionInfo.esAtendida && (
                          <span className="size-2 rounded-full bg-emerald-500 shrink-0" />
                        )}
                        <p className="text-sm font-semibold text-ink leading-snug">
                          {ultimaAtencionInfo.fecha}
                        </p>
                      </div>
                      <p className="text-xs text-ink-soft mt-0.5">
                        {ultimaAtencionInfo.detalle}
                      </p>
                    </div>
                  </Card>
                </div>

                {/* PLAN DE TRATAMIENTO */}
                <Card className="p-4 bg-white border border-line shadow-sm">
                  <h3 className="font-bold text-ink text-sm sm:text-base">
                    Plan de tratamiento
                  </h3>
                  {planesPaciente && planesPaciente.filter(p => (p.items && p.items.length > 0) || Number(p.costoTotal || 0) > 0).length > 0 ? (
                    <div className="space-y-1">
                      {planesPaciente
                        .filter(p => (p.items && p.items.length > 0) || Number(p.costoTotal || 0) > 0)
                        .map(p => (
                        <div key={p.id} className="flex items-center justify-between text-xs sm:text-sm py-1 border-b border-line last:border-b-0">
                          <span className="font-semibold text-ink">{p.nombre || `Plan #${p.id}`}</span>
                          <span className="text-ink-soft">
                            S/ {Number(p.costoTotal || 0).toFixed(2)} ·{' '}
                            {p.estado === 'FINALIZADO'
                              ? 'Finalizado'
                              : p.estado === 'EN_PROCESO'
                                ? 'En curso'
                                : p.estado === 'CANCELADO'
                                  ? 'Cancelado'
                                  : 'Presupuestado'}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-1 text-xs sm:text-sm text-ink-soft">
                      El paciente no tiene un plan de tratamiento activo.
                    </p>
                  )}
                </Card>

                {/* RESUMEN CLÍNICO COMPLETO (SI LA CITA ESTÁ ATENDIDA) */}
                {cita.estado === 'ATENDIDA' && (
                  <Card className="border border-line bg-white shadow-sm overflow-hidden p-0">
                    {/* Header del resumen clínico */}
                    <div className="bg-slate-50/80 border-b border-line p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span className="grid size-10 place-items-center rounded-xl bg-brand/10 text-brand shrink-0">
                          <Icon name="shieldCheck" size={20} />
                        </span>
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="font-bold text-ink text-sm sm:text-base">
                              Atención Clínica Concluida
                            </h3>
                            <span className="inline-flex items-center rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 px-2 py-0.5 text-[11px] font-bold">
                              Firmada digitalmente
                            </span>
                          </div>
                          <p className="text-xs text-ink-soft mt-0.5">
                            Atendido por el <strong className="text-ink font-semibold">{evolucionCita?.odontologoNombre || cita.odontologoNombre}</strong>
                            {evolucionCita?.numeroColegiatura
                              ? ` · ${evolucionCita.numeroColegiatura.toUpperCase().startsWith('COP') ? evolucionCita.numeroColegiatura : `COP: ${evolucionCita.numeroColegiatura}`}`
                              : ''}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <Button
                          variant="outline"
                          size="sm"
                          icon="printer"
                          onClick={async () => {
                            const rawIndic = evolucionCita?.indicaciones || ''
                            let meds = extraerMedicamentosDeIndicaciones(rawIndic)

                            if (accessToken) {
                              try {
                                const recetas = await clinicalApi.listarRecetasPaciente(accessToken, cita.pacienteId)
                                const deEstaCita = recetas.filter(r => r.citaId === cita.idCita)
                                if (deEstaCita.length > 0) {
                                  meds = deEstaCita.flatMap(rec =>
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
                                }
                              } catch {
                                // fallback a texto de indicaciones
                              }
                            }

                            const sinReceta = rawIndic
                              .replace(/\[Receta Médica\]:[\s\S]*?(?=\n\n|$)/i, '')
                              .replace(/\[Próxima cita sugerida\]:[\s\S]*$/i, '')
                              .trim()
                            imprimirRecetaMedica({
                              codigoCita: `ND-${String(cita.idCita).padStart(6, '0')}`,
                              fechaTexto: new Date().toLocaleDateString('es-PE'),
                              pacienteNombre: cita.pacienteNombre,
                              odontologoNombre: evolucionCita?.odontologoNombre || cita.odontologoNombre,
                              numeroColegiatura: evolucionCita?.numeroColegiatura,
                              medicamentos: meds,
                              indicacionesGenerales: sinReceta || undefined,
                            })
                          }}
                          className="font-semibold text-xs"
                        >
                          Imprimir receta
                        </Button>

                        <Button
                          variant="primary"
                          size="sm"
                          icon="tooth"
                          onClick={() => navigate(`/pacientes/${cita.pacienteId}/historia-clinica?citaId=${cita.idCita}`)}
                          className="font-semibold text-xs"
                        >
                          Ver en Historia Clínica
                        </Button>
                      </div>
                    </div>

                    {/* Grilla con los 4 bloques clínicos esenciales */}
                    <div className="p-4 sm:p-5 grid gap-4 sm:grid-cols-2">
                      {/* 1. Diagnóstico */}
                      <div className="rounded-xl border border-line bg-slate-50/60 p-3.5 space-y-1.5">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-ink-soft flex items-center gap-1.5">
                          <Icon name="activity" size={13} className="text-brand" />
                          Diagnóstico
                        </span>
                        <div className="space-y-1 text-xs sm:text-sm font-semibold text-ink leading-relaxed">
                          {(evolucionCita?.diagnostico || cita.servicioNombre || 'Atención odontológica integral')
                            .split('·')
                            .map(d => d.trim())
                            .filter(Boolean)
                            .map((d, i) => (
                              <p key={i} className="flex items-start gap-1.5">
                                <span className="text-brand mt-0.5">•</span>
                                <span>{d}</span>
                              </p>
                            ))}
                        </div>
                      </div>

                      {/* 2. Procedimiento realizado */}
                      <div className="rounded-xl border border-line bg-slate-50/60 p-3.5 space-y-1.5">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-ink-soft flex items-center gap-1.5">
                          <Icon name="checkCircle" size={13} className="text-emerald-600" />
                          Procedimiento Realizado
                        </span>
                        <div className="space-y-1 text-xs sm:text-sm font-semibold text-ink leading-relaxed">
                          {(() => {
                            const realizadosCita = (planesPaciente || [])
                              .flatMap(p => p.items || [])
                              .filter(it => it.estado === 'REALIZADO' && it.citaId === cita.idCita)
                            const lista =
                              realizadosCita.length > 0
                                ? realizadosCita.map(it =>
                                    it.numeroPieza
                                      ? `${it.procedimientoSugerido || it.servicioNombre} (Pieza ${it.numeroPieza})`
                                      : it.procedimientoSugerido || it.servicioNombre || 'Procedimiento',
                                  )
                                : (
                                    evolucionCita?.procedimiento ||
                                    (cita.motivo?.startsWith('Atención finalizada:')
                                      ? cita.motivo.replace('Atención finalizada:', '').trim()
                                      : cita.motivo) ||
                                    cita.servicioNombre ||
                                    'Procedimiento clínico completado'
                                  )
                                    .split(',')
                                    .map(s => s.trim())
                                    .filter(Boolean)

                            return lista.map((procItem, i) => (
                              <p key={i} className="flex items-start gap-1.5">
                                <span className="text-emerald-600 mt-0.5">•</span>
                                <span>{procItem}</span>
                              </p>
                            ))
                          })()}
                        </div>
                      </div>

                      {/* 3. Evolución y Notas Clínicas (solo Nota de evolución limpia) */}
                      <div className="rounded-xl border border-line bg-slate-50/60 p-3.5 space-y-1">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-ink-soft flex items-center gap-1.5">
                          <Icon name="fileText" size={13} className="text-brand" />
                          Evolución / Observaciones
                        </span>
                        <p className="text-xs text-ink leading-relaxed whitespace-pre-line">
                          {(() => {
                            const rawObs = evolucionCita?.observaciones || cita.observaciones || ''
                            if (!rawObs) return 'Sin observaciones clínicas registradas.'
                            const matchNota = rawObs.match(
                              /\[Nota de evolución\]:\s*([\s\S]*?)(?=\n\n\[(?:Motivo de consulta|Anamnesis \/ Enfermedad actual)\]:|$)/,
                            )
                            if (matchNota && matchNota[1].trim()) return matchNota[1].trim()
                            const limpio = rawObs
                              .replace(/\[Motivo de consulta\]:\s*[\s\S]*?(?=\n\n\[|$)/, '')
                              .replace(/\[Anamnesis \/ Enfermedad actual\]:\s*[\s\S]*?(?=\n\n\[|$)/, '')
                              .trim()
                            return limpio || rawObs
                          })()}
                        </p>
                      </div>

                      {/* 4. Indicaciones al Paciente (sin corchetes) */}
                      <div className="rounded-xl border border-line bg-slate-50/60 p-3.5 space-y-1.5">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-ink-soft flex items-center gap-1.5">
                          <Icon name="clipboard" size={13} className="text-amber-600" />
                          Indicaciones y Cuidados
                        </span>
                        {(() => {
                          const rawIndic = evolucionCita?.indicaciones || ''
                          if (!rawIndic) {
                            return <p className="text-xs text-ink leading-relaxed">Sin indicaciones registradas.</p>
                          }
                          const sinReceta = rawIndic
                            .replace(/\[Receta Médica\]:[\s\S]*?(?=\n\n|$)/i, '')
                            .trim()
                          const matchProx = sinReceta.match(/\[Próxima cita sugerida\]:\s*([\s\S]*)$/i)
                          const textoIndic = sinReceta
                            .replace(/\[Próxima cita sugerida\]:[\s\S]*$/i, '')
                            .trim()
                          const textoProx = matchProx ? matchProx[1].trim() : ''

                          return (
                            <div className="text-xs text-ink leading-relaxed space-y-1.5">
                              {textoIndic && <p className="whitespace-pre-line">{textoIndic}</p>}
                              {textoProx && (
                                <p className="pt-1 border-t border-line/60">
                                  <strong className="font-bold text-ink">Próxima cita sugerida: </strong>
                                  <span>{textoProx}</span>
                                </p>
                              )}
                            </div>
                          )
                        })()}
                      </div>
                    </div>
                  </Card>
                )}

                {/* BARRA DE ACCIONES CLÍNICAS */}
                <div className="flex flex-wrap items-center gap-3 pt-3">
                  {puedeIniciarAtencion && (
                    <Button
                      variant="primary"
                      onClick={() => setConfirmarInicio(true)}
                      disabled={procesando}
                      className="gap-2 px-6 py-2.5 font-bold shadow-md"
                    >
                      <span>▷ Iniciar atención</span>
                    </Button>
                  )}

                  {!esMismoDiaCita && cita.estado === 'CONFIRMADA' && (
                    <div className="px-5 py-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 font-medium flex items-center gap-2">
                      <Icon name="clock" size={14} />
                      <span>
                        Podrás iniciar la atención el mismo día.
                      </span>
                    </div>
                  )}

                  {puedeMarcarInasistenciaDoctor && (
                    <button
                      type="button"
                      onClick={() => setAccionMotivo('no-asistio')}
                      disabled={procesando}
                      className="text-xs sm:text-sm font-semibold text-danger hover:underline ml-2 cursor-pointer transition-colors"
                    >
                      Marcar inasistencia
                    </button>
                  )}
                </div>
              </div>
            )
          ) : (
            /* ========================================================================= */
            /* 3. VISTA ADMINISTRATIVA (ADMINISTRADOR / RECEPCIONISTA)                    */
            /* ========================================================================= */
            <div className="space-y-5">
              {/* HERO CARD OSCURA INSTITUCIONAL (#01031c) */}
              <div
                className="rounded-2xl p-6 sm:p-7 text-white shadow-xl relative overflow-hidden border border-slate-800"
                style={{ backgroundColor: '#01031c' }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <span className="inline-flex items-center rounded-lg border border-white/15 bg-white/10 px-2.5 py-1 text-xs font-semibold text-slate-200 backdrop-blur-sm">
                    Cita odontológica • N.º {citaReferencia(cita.idCita)}
                  </span>

                  <Badge tone={tonoEstado(cita.estado)}>
                    {etiquetaEstado(cita.estado)}
                  </Badge>
                </div>

                <h2 className="mt-3 text-2xl font-bold tracking-tight text-white sm:text-[1.75rem]">
                  {cita.servicioNombre}
                </h2>

                <p className="mt-1 text-sm font-medium text-slate-300">
                  {cita.especialidadNombre || 'Consulta Odontológica'} · {cita.sedeNombre}
                </p>

                <div className="mt-6 grid gap-3 sm:grid-cols-3">
                  <div className="relative overflow-hidden rounded-xl border border-white/[0.14] bg-white/[0.07] p-4 backdrop-blur-md shadow-[inset_0_1px_1px_0_rgba(255,255,255,0.18),0_8px_16px_-4px_rgba(0,0,0,0.35)] transition-all duration-200 hover:bg-white/[0.10] hover:border-white/25">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
                      <Icon name="calendar" size={14} className="text-slate-300" />
                      <span>Fecha</span>
                    </div>
                    <p className="mt-1.5 text-sm sm:text-base font-bold text-white capitalize">
                      {fechaFormato(cita.fechaHoraInicio)}
                    </p>
                    <p className="text-xs text-slate-300/80 mt-0.5 font-medium">
                      {cita.estado === 'EN_ATENCION' ? 'Atención en curso' : 'Cita programada'}
                    </p>
                  </div>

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

                  <div className="relative overflow-hidden rounded-xl border border-white/[0.14] bg-white/[0.07] p-4 backdrop-blur-md shadow-[inset_0_1px_1px_0_rgba(255,255,255,0.18),0_8px_16px_-4px_rgba(0,0,0,0.35)] transition-all duration-200 hover:bg-white/[0.10] hover:border-white/25">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
                      <Icon name="user" size={14} className="text-slate-300" />
                      <span>Especialista</span>
                    </div>
                    <Tooltip content={`Dr(a). ${cita.odontologoNombre}`} side="top">
                      <p className="mt-1.5 truncate text-sm sm:text-base font-bold text-white cursor-default">
                        Dr(a). {cita.odontologoNombre}
                      </p>
                    </Tooltip>
                    <p className="text-xs text-slate-300/80 mt-0.5 font-medium truncate">
                      {cita.especialidadNombre || 'Odontología'}
                    </p>
                  </div>
                </div>
              </div>

              {/* BANNER DE CITA CANCELADA O NO ASISTIÓ */}
              {cita.estado?.toUpperCase() === 'CANCELADA' && (
                <Card className="border border-red-200 bg-red-50/80 p-5 shadow-sm">
                  <div className="flex items-start gap-3.5">
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-red-100 text-red-600">
                      <Icon name="xCircle" size={22} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <h3 className="text-base font-bold text-red-900">
                        Cita cancelada
                      </h3>
                      <p className="mt-1 text-sm text-red-700">
                        Esta cita fue cancelada y no se llevará a cabo en la fecha programada.
                      </p>
                      <div className="mt-3 rounded-lg border border-red-200/80 bg-white/90 p-3.5">
                        <p className="text-xs font-semibold uppercase tracking-wider text-red-800">
                          Motivo de la cancelación
                        </p>
                        <p className="mt-1 text-sm font-medium text-ink">
                          {cita.motivo?.trim() || 'No se especificó un motivo para la cancelación.'}
                        </p>
                      </div>
                    </div>
                  </div>
                </Card>
              )}

              {cita.estado?.toUpperCase() === 'NO_ASISTIO' && (
                <Card className="border border-amber-200 bg-amber-50/80 p-5 shadow-sm">
                  <div className="flex items-center gap-3.5">
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-amber-100 text-amber-700">
                      <Icon name="user" size={22} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <h3 className="text-base font-bold text-amber-900">
                        Cita marcada como no asistió
                      </h3>
                      {cita.motivo && cita.motivo.trim().toLowerCase() !== 'cita programada' && (
                        <div className="mt-3 rounded-lg border border-amber-200/80 bg-white/90 p-3.5">
                          <p className="text-xs font-semibold uppercase tracking-wider text-amber-800">
                            Motivo / Observación
                          </p>
                          <p className="mt-1 text-sm font-medium text-ink">
                            {cita.motivo}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                </Card>
              )}

              {/* ACCIONES (solo si hay acciones disponibles) */}
              {!esPaciente && tieneAcciones && (
                <Card className="p-5">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <h3 className="font-bold text-ink">
                        Gestión de la cita
                      </h3>

                      <p className="mt-1 text-sm text-ink-soft">
                        Acciones operativas disponibles para el estado actual.
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {puedeConfirmarAsistencia && (
                        <Button
                          icon="checkCircle"
                          onClick={() => setConfirmarAsistencia(true)}
                          disabled={procesando}
                        >
                          Confirmar asistencia
                        </Button>
                      )}

                      {puedeReprogramar && (
                        <Button
                          variant="outline"
                          icon="calendarEdit"
                          onClick={() =>
                            navigate(`/citas/${cita.idCita}/reprogramar`)
                          }
                          disabled={procesando}
                        >
                          Reprogramar
                        </Button>
                      )}

                      {puedeCancelar && (
                        <Button
                          variant="danger"
                          icon="xCircle"
                          onClick={() => setAccionMotivo('cancelar')}
                          disabled={procesando}
                        >
                          Cancelar
                        </Button>
                      )}

                      {puedeNoAsistio && (
                        <Button
                          variant="danger"
                          icon="user"
                          onClick={() => setAccionMotivo('no-asistio')}
                          disabled={procesando}
                        >
                          Paciente No asistió
                        </Button>
                      )}

                      {puedeIniciarAtencion && esOdontologoPuro && (
                        <Button
                          icon="checkCircle"
                          onClick={() => setConfirmarInicio(true)}
                          disabled={procesando}
                        >
                          Iniciar atención
                        </Button>
                      )}

                      {puedeFinalizarAtencion && esOdontologoPuro && (
                        <Button
                          onClick={() => setConfirmarFin(true)}
                          disabled={procesando}
                        >
                          Finalizar atención
                        </Button>
                      )}
                    </div>
                  </div>
                </Card>
              )}

              <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(20rem,1fr)]">
                <div className="space-y-5">
                  {/* RESUMEN CLÍNICO DE LA ATENCIÓN */}
                  {evolucionCita && (
                    <Card className="border-brand/40 bg-brand-soft/20 p-6">
                      <div className="flex items-center justify-between gap-3 flex-wrap">
                        <div className="flex items-center gap-3">
                          <span className="grid size-10 place-items-center rounded-xl bg-brand text-white shrink-0">
                            <Icon name="checkCircle" size={20} />
                          </span>
                          <div>
                            <h3 className="font-bold text-ink">
                              Registro Clínico de la Consulta
                            </h3>
                            <p className="text-xs text-muted">
                              Atendido por: {evolucionCita.odontologoNombre}
                              {evolucionCita.numeroColegiatura
                                ? ` · ${evolucionCita.numeroColegiatura.toUpperCase().startsWith('COP') ? evolucionCita.numeroColegiatura : `COP: ${evolucionCita.numeroColegiatura}`}`
                                : ''}
                            </p>
                          </div>
                        </div>

                        <Button
                          variant="outline"
                          size="sm"
                          icon="tooth"
                          onClick={() => navigate(`/pacientes/${cita.pacienteId}/historia-clinica?citaId=${cita.idCita}`)}
                        >
                          Ver en Historia Clínica
                        </Button>
                      </div>

                      <dl className="mt-5 grid gap-4 sm:grid-cols-2">
                        <Dato
                          titulo="Diagnóstico Médico"
                          valor={
                            evolucionCita.diagnostico
                              ? evolucionCita.diagnostico.split('·').map(d => `• ${d.trim()}`).join('\n')
                              : 'Sin diagnóstico'
                          }
                        />
                        <Dato
                          titulo="Procedimiento Realizado"
                          valor={
                            evolucionCita.procedimiento
                              ? evolucionCita.procedimiento.split(',').map(p => `• ${p.trim()}`).join('\n')
                              : 'No especificado'
                          }
                        />
                        {evolucionCita.indicaciones && (
                          <Dato
                            titulo="Indicaciones al Paciente"
                            valor={
                              evolucionCita.indicaciones
                                .replace(/\[Receta Médica\]:[\s\S]*?(?=\n\n|$)/i, '')
                                .replace(/\[Próxima cita sugerida\]:\s*/i, '\nPróxima cita sugerida: ')
                                .trim() || 'Ver receta médica en Historia Clínica'
                            }
                          />
                        )}
                        {evolucionCita.observaciones && (
                          <Dato
                            titulo="Nota de Evolución"
                            valor={
                              evolucionCita.observaciones.match(
                                /\[Nota de evolución\]:\s*([\s\S]*?)(?=\n\n\[(?:Motivo de consulta|Anamnesis \/ Enfermedad actual)\]:|$)/,
                              )?.[1]?.trim() ||
                              evolucionCita.observaciones
                                .replace(/\[Motivo de consulta\]:\s*[\s\S]*?(?=\n\n\[|$)/, '')
                                .replace(/\[Anamnesis \/ Enfermedad actual\]:\s*[\s\S]*?(?=\n\n\[|$)/, '')
                                .trim()
                            }
                          />
                        )}
                      </dl>
                    </Card>
                  )}

                  {/* ATENCIÓN */}
                  <Card className="p-6">
                    <div className="flex items-center gap-3">
                      <span className="grid size-10 place-items-center rounded-xl bg-brand-soft text-brand">
                        <Icon name="calendar" size={20} />
                      </span>

                      <h3 className="font-bold text-ink">
                        Información de la atención
                      </h3>
                    </div>

                    <dl className="mt-5 grid gap-5 sm:grid-cols-2">
                      <Dato
                        titulo="Fecha"
                        valor={fechaFormato(cita.fechaHoraInicio)}
                      />

                      <Dato
                        titulo="Hora de inicio"
                        valor={horaFormato(cita.fechaHoraInicio)}
                      />

                      <Dato
                        titulo="Hora de finalización"
                        valor={horaFormato(cita.fechaHoraFin)}
                      />

                      <Dato
                        titulo="Duración"
                        valor={
                          cita.duracionMinutos != null
                            ? `${cita.duracionMinutos} minutos`
                            : 'No especificada'
                        }
                      />

                      <Dato
                        titulo="Especialista"
                        valor={`Dr(a). ${cita.odontologoNombre}`}
                      />

                      <Dato
                        titulo="Especialidad"
                        valor={cita.especialidadNombre}
                      />

                      {cita.motivo && cita.motivo.trim().toLowerCase() !== 'cita programada' && (
                        <div className="sm:col-span-2">
                          <Dato
                            titulo={cita.estado?.toUpperCase() === 'CANCELADA' ? 'Motivo de cancelación' : 'Motivo registrado'}
                            valor={cita.motivo}
                          />
                        </div>
                      )}
                    </dl>
                  </Card>

                  {/* SERVICIO */}
                  <Card className="p-6">
                    <div className="flex items-center gap-3">
                      <span className="grid size-10 place-items-center rounded-xl bg-brand-soft text-brand">
                        <Icon name="tooth" size={20} />
                      </span>

                      <h3 className="font-bold text-ink">
                        Servicio solicitado
                      </h3>
                    </div>

                    <dl className="mt-5 grid gap-5 sm:grid-cols-2">
                      <Dato
                        titulo="Servicio"
                        valor={cita.servicioNombre}
                      />

                      <Dato
                        titulo="Precio referencial"
                        valor={
                          cita.precioReferencial != null
                            ? `S/ ${Number(cita.precioReferencial).toFixed(2)}`
                            : 'No definido'
                        }
                      />
                    </dl>

                    {cita.servicioDescripcion && (
                      <p className="mt-5 rounded-xl bg-alt p-4 text-sm leading-relaxed text-ink-soft">
                        {cita.servicioDescripcion}
                      </p>
                    )}
                  </Card>

                  {/* HISTORIAL */}
                  {administrativo && (
                    <Card className="p-6">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <h3 className="font-bold text-ink">
                            Historial de la cita
                          </h3>

                          <p className="mt-1 text-sm text-ink-soft">
                            Cambios administrativos y de estado registrados.
                          </p>
                        </div>

                        <Badge tone={reprogramaciones > 0 ? 'amber' : 'gray'}>
                          {reprogramaciones} reprogramación
                          {reprogramaciones === 1 ? '' : 'es'}
                        </Badge>
                      </div>

                      {historial.length === 0 ? (
                        <div className="mt-5 rounded-xl bg-alt p-5 text-center text-sm font-medium text-ink-soft">
                          Esta cita todavía no tiene cambios registrados.
                        </div>
                      ) : (
                        <div className="mt-6 space-y-0">
                          {historial.map((h, index) => (
                            <div
                              key={h.id}
                              className="relative flex gap-4 pb-6 last:pb-0"
                            >
                              {index < historial.length - 1 && (
                                <span className="absolute left-[17px] top-9 h-[calc(100%-1rem)] w-px bg-line" />
                              )}

                              <span className="relative z-10 grid size-9 shrink-0 place-items-center rounded-full bg-brand-soft text-brand shadow-xs">
                                <Icon name="calendarEdit" size={17} />
                              </span>

                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <h4 className="text-sm font-bold text-ink sm:text-base">
                                    {etiquetaAccion(h.accion)}
                                  </h4>

                                  <span className="text-xs font-medium text-ink-soft">
                                    {fechaHoraFormato(h.fechaCreacion)}
                                  </span>
                                </div>

                                {h.motivo && (
                                  <p className="mt-2 text-sm text-ink-soft">
                                    <span className="font-medium text-ink">
                                      Motivo:
                                    </span>{' '}
                                    {h.motivo}
                                  </p>
                                )}

                                <p className="mt-1.5 text-sm text-ink-soft">
                                  <span className="font-medium text-ink">
                                    Usuario:
                                  </span>{' '}
                                  <span className="font-semibold text-ink">
                                    {h.realizadoPor || 'Sistema'}
                                  </span>
                                </p>

                                {(h.estadoAnterior || h.estadoNuevo) && (
                                  <div className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-ink-soft">
                                    <span className="font-medium text-ink">Estado:</span>
                                    {h.accion !== 'CREADA' ? (
                                      <>
                                        <span>{etiquetaEstado(h.estadoAnterior) || '-'}</span>
                                        <span className="text-ink-soft">→</span>
                                      </>
                                    ) : null}
                                    <span className="font-semibold text-ink">{etiquetaEstado(h.estadoNuevo) || '-'}</span>
                                  </div>
                                )}

                                {h.accion === 'CREADA' && h.fechaHoraNueva && (
                                  <div className="mt-3 rounded-xl border border-line bg-alt/50 p-3">
                                    <span className="text-xs font-medium text-ink-soft">
                                      Horario programado
                                    </span>

                                    <p className="mt-0.5 text-sm font-semibold text-ink">
                                      {fechaHoraFormato(h.fechaHoraNueva)}
                                    </p>
                                  </div>
                                )}

                                {h.accion === 'REPROGRAMADA' && h.fechaHoraAnterior && h.fechaHoraNueva && (
                                  <div className="mt-3 mb-1 grid gap-2.5 rounded-xl border border-line bg-alt/50 p-3 sm:grid-cols-2">
                                    <div>
                                      <span className="text-xs font-medium text-ink-soft">
                                        Horario anterior
                                      </span>
                                      <p className="mt-0.5 text-sm font-semibold text-ink">
                                        {fechaHoraFormato(h.fechaHoraAnterior)}
                                      </p>
                                    </div>

                                    <div>
                                      <span className="text-xs font-medium text-ink-soft">
                                        Nuevo horario
                                      </span>
                                      <p className="mt-0.5 text-sm font-semibold text-ink">
                                        {fechaHoraFormato(h.fechaHoraNueva)}
                                      </p>
                                    </div>
                                  </div>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </Card>
                  )}
                </div>

                <div className="space-y-5">
                  {/* PACIENTE */}
                  {!esPaciente && (
                    <Card className="p-6">
                      <div className="flex items-center gap-3">
                        <span className="grid size-10 place-items-center rounded-xl bg-brand-soft text-brand">
                          <Icon name="user" size={20} />
                        </span>

                        <h3 className="font-bold text-ink">
                          Información del paciente
                        </h3>
                      </div>

                      <dl className="mt-5 grid gap-4">
                        <Dato
                          titulo="Paciente"
                          valor={cita.pacienteNombre}
                        />

                        <Dato
                          titulo="Documento"
                          valor={`${cita.pacienteTipoDocumento} · ${cita.pacienteNumeroDocumento}`}
                        />

                        <Dato
                          titulo="Teléfono"
                          valor={cita.pacienteTelefono || 'No registrado'}
                        />

                        <Dato
                          titulo="Correo"
                          valor={cita.pacienteCorreo || 'No registrado'}
                        />
                      </dl>
                    </Card>
                  )}

                  {/* SEDE */}
                  <Card className="p-6">
                    <div className="flex items-center gap-3">
                      <span className="grid size-10 place-items-center rounded-xl bg-brand-soft text-brand">
                        <Icon name="mapPin" size={20} />
                      </span>

                      <h3 className="font-bold text-ink">
                        Lugar de atención
                      </h3>
                    </div>

                    <div className="mt-5">
                      <p className="font-semibold text-ink">
                        {cita.sedeNombre}
                      </p>

                      <p className="mt-1 text-sm leading-relaxed text-ink-soft">
                        {cita.sedeDireccion}
                      </p>
                    </div>
                  </Card>

                  {/* CONTROL ADMINISTRATIVO */}
                  {!esPaciente && (
                    <Card className="p-6">
                      <div className="flex items-center gap-3">
                        <span className="grid size-10 place-items-center rounded-xl bg-brand-soft text-brand">
                          <Icon name="lock" size={20} />
                        </span>

                        <div>
                          <h3 className="font-bold text-ink">
                            Control administrativo
                          </h3>
                          <p className="text-xs text-ink-soft">
                            Trazabilidad y auditoría
                          </p>
                        </div>
                      </div>

                      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                        {/* Creado por */}
                        <div className="rounded-xl border border-line bg-surface p-3.5">
                          <p className="text-xs font-medium text-ink-soft">
                            Creado por
                          </p>
                          <p className="mt-1.5 text-sm font-semibold text-ink">
                            {cita.creadoPor || 'Sistema'}
                          </p>
                        </div>

                        {/* Confirmación */}
                        <div className="rounded-xl border border-line bg-surface p-3.5">
                          <p className="text-xs font-medium text-ink-soft">
                            Confirmación
                          </p>
                          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                            {cita.confirmadaEn ? (
                              <>
                                <Badge tone="green">Confirmada</Badge>
                                <span className="text-xs font-medium text-ink-soft">
                                  {fechaHoraFormato(cita.confirmadaEn)}
                                </span>
                              </>
                            ) : (
                              <Badge tone="amber">Pendiente</Badge>
                            )}
                          </div>
                        </div>

                        {/* Fecha de registro */}
                        <div className="rounded-xl border border-line bg-surface p-3.5">
                          <p className="text-xs font-medium text-ink-soft">
                            Fecha de registro
                          </p>
                          <p className="mt-1.5 text-sm font-semibold text-ink">
                            {cita.fechaCreacion
                              ? fechaHoraFormato(cita.fechaCreacion)
                              : 'No disponible'}
                          </p>
                        </div>

                        {/* Última actualización */}
                        <div className="rounded-xl border border-line bg-surface p-3.5">
                          <p className="text-xs font-medium text-ink-soft">
                            Última actualización
                          </p>
                          <p className="mt-1.5 text-sm font-semibold text-ink">
                            {cita.fechaActualizacion
                              ? fechaHoraFormato(cita.fechaActualizacion)
                              : 'No disponible'}
                          </p>
                        </div>
                      </div>
                    </Card>
                  )}

                  {/* CARD DE PAGOS Y COMPROBANTES - ESTRUCTURA VISUAL NEODENT */}
                  {cita.estado !== 'CANCELADA' && cita.estado !== 'NO_ASISTIO' && (
                  <Card className="p-6">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <span className="grid size-10 place-items-center rounded-xl bg-brand-soft text-brand">
                          <Icon name="wallet" size={20} />
                        </span>
                        <div>
                          <h3 className="text-base font-bold text-ink">Pagos y comprobantes</h3>
                          <p className="text-xs text-ink-soft">
                            {cita.servicioNombre || 'Consulta odontológica'} · Gestión de cobros
                          </p>
                        </div>
                      </div>

                      {resumenPago?.estadoPagoCita === 'PAGADO_TOTAL' ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/70 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                          <span className="size-1.5 rounded-full bg-emerald-600"></span>
                          Pagado
                        </span>
                      ) : resumenPago?.estadoPagoCita === 'CON_SALDO_PENDIENTE' ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200/70 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700">
                          <span className="size-1.5 rounded-full bg-amber-500"></span>
                          Saldo pendiente
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200/70 bg-amber-50 px-3.5 py-1 text-xs font-semibold text-amber-800">
                          <span className="size-1.5 rounded-full bg-amber-500"></span>
                          Pendiente de pago
                        </span>
                      )}
                    </div>

                    {/* 3 Cajas de Métricas en Grid */}
                    <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-3.5">
                      <div className="rounded-2xl border border-line bg-surface p-4 flex flex-col justify-between">
                        <span className="text-xs text-ink-soft font-medium">Total a cobrar</span>
                        <p className="mt-2 text-2xl font-black text-ink">
                          S/ {Number(resumenPago?.costoServicio ?? cita.precioReferencial ?? 0).toFixed(2)}
                        </p>
                      </div>
                      <div className="rounded-2xl border border-line bg-surface p-4 flex flex-col justify-between">
                        <span className="text-xs text-ink-soft font-medium">Total pagado</span>
                        <p className="mt-2 text-2xl font-black text-emerald-600">
                          S/ {Number(resumenPago?.totalPagado ?? 0).toFixed(2)}
                        </p>
                      </div>
                      <div className="rounded-2xl border border-line bg-surface p-4 flex flex-col justify-between">
                        <span className="text-xs text-ink-soft font-medium">Saldo pendiente</span>
                        <p className="mt-2 text-2xl font-black text-ink">
                          S/ {Number(resumenPago?.saldoPendiente ?? cita.precioReferencial ?? 0).toFixed(2)}
                        </p>
                      </div>
                    </div>

                    {/* Comprobantes emitidos (si existen) */}
                    {resumenPago && resumenPago.pagos.length > 0 && (
                      <div className="mt-5 space-y-2 border-t border-line pt-4">
                        <span className="text-xs font-bold text-ink">Comprobantes y Pagos Registrados</span>
                        <div className="space-y-2">
                          {resumenPago.pagos.map((p) => (
                            <div key={p.idPago} className="flex items-center justify-between rounded-xl bg-alt/60 p-3 text-xs border border-line">
                              <div>
                                <div className="flex items-center gap-2">
                                  <span className="font-bold text-ink">{p.numeroComprobante || p.tipoComprobante}</span>
                                  <span className="rounded bg-brand/10 px-1.5 py-0.5 text-[10px] font-semibold text-brand">
                                    {p.metodoPago}
                                  </span>
                                  {p.esAdicional && (
                                    <span className="rounded bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-amber-600">
                                      Adicional
                                    </span>
                                  )}
                                </div>
                                <p className="mt-1 text-[11px] text-ink-soft">
                                  {p.concepto} {p.numeroOperacion ? `(Op: ${p.numeroOperacion})` : ''} • Por {p.registradoPorNombre}
                                </p>
                              </div>
                              <div className="text-right">
                                <span className="font-bold text-ink text-sm">S/ {Number(p.monto).toFixed(2)}</span>
                                <p className="text-[10px] text-ink-soft">{fechaHoraFormato(p.fechaPago)}</p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Footer con aviso y botón + Registrar pago */}
                    {administrativo && (
                      <div className="mt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                        {(!resumenPago || resumenPago.pagos.length === 0) ? (
                          <div className="flex items-center gap-2 text-xs text-ink-soft font-medium">
                            <span className="size-2 rounded-full bg-amber-500"></span>
                            <span>Aún no se registran pagos para esta atención.</span>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2 text-xs text-emerald-700 font-medium">
                            <span className="size-2 rounded-full bg-emerald-500"></span>
                            <span>Pagos conciliados para esta atención.</span>
                          </div>
                        )}

                        {(!resumenPago || Number(resumenPago.saldoPendiente ?? 0) > 0) ? (
                          <button
                            type="button"
                            onClick={() => {
                              setEsPagoAdicional(Boolean(resumenPago && Number(resumenPago.totalPagado ?? 0) > 0))
                              setModalPagoOpen(true)
                            }}
                            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#00875a] hover:bg-[#00704a] text-white text-sm font-bold px-5 py-2.5 shadow-sm transition-colors cursor-pointer"
                          >
                            <span>Registrar pago</span>
                          </button>
                        ) : resumenPago && resumenPago.pagos.length > 0 ? (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            icon="printer"
                            onClick={() => imprimirComprobantePago(cita, resumenPago)}
                            className="font-semibold text-xs"
                          >
                            Imprimir comprobante
                          </Button>
                        ) : null}
                      </div>
                    )}
                  </Card>
                  )}
                </div>
              </div>
            </div>
          )}
        </motion.div>
      )}

      <ConfirmDialog
        open={confirmarAsistencia}
        title="¿Confirmar asistencia?"
        description="La cita cambiará de PROGRAMADA a CONFIRMADA."
        confirmLabel={procesando ? 'Confirmando…' : 'Confirmar'}
        cancelLabel="Volver"
        onCancel={() => {
          if (!procesando) setConfirmarAsistencia(false)
        }}
        onConfirm={() => {
          if (!accessToken || !cita) return

          void ejecutarSimple(
            () =>
              citaDetalleApi.confirmarAsistencia(
                accessToken,
                cita.idCita,
              ),
            'Asistencia confirmada correctamente.',
          ).then(() => setConfirmarAsistencia(false))
        }}
      />

      <ConfirmDialog
        open={confirmarInicio}
        title="¿Iniciar atención?"
        description="La cita pasará a estado EN ATENCIÓN."
        confirmLabel={procesando ? 'Iniciando…' : 'Iniciar atención'}
        onCancel={() => {
          if (!procesando) setConfirmarInicio(false)
        }}
        onConfirm={() => {
          if (!accessToken || !cita) return

          void ejecutarSimple(
            () =>
              citaDetalleApi.iniciarAtencion(
                accessToken,
                cita.idCita,
              ),
            'Atención iniciada correctamente.',
          ).then(() => setConfirmarInicio(false))
        }}
      />

      {cita && (
        <RegistrarAtencionModal
          open={confirmarFin}
          cita={cita}
          loading={procesando}
          onCancel={() => {
            if (!procesando) setConfirmarFin(false)
          }}
          onConfirm={data => void finalizarConAtencion(data)}
        />
      )}

      {cita && (
        <RegistrarPagoModal
          open={modalPagoOpen}
          cita={cita}
          saldoSugerido={resumenPago?.saldoPendiente}
          esAdicional={esPagoAdicional}
          loading={procesandoPago}
          onCancel={() => {
            if (!procesandoPago) setModalPagoOpen(false)
          }}
          onConfirm={data => void handleRegistrarPago(data)}
        />
      )}

      <AppointmentReasonDialog
        open={accionMotivo === 'cancelar'}
        title="Cancelar cita"
        description="La cita quedará en estado CANCELADA y conservará su historial."
        confirmLabel="Cancelar cita"
        required
        loading={procesando}
        onCancel={() => {
          if (!procesando) setAccionMotivo(null)
        }}
        onConfirm={motivo => void ejecutarConMotivo(motivo)}
      />

      <AppointmentReasonDialog
        open={accionMotivo === 'no-asistio'}
        title="Marcar como no asistió"
        description="Esta cita quedará cerrada como NO ASISTIO. Si el paciente desea otra atención, se deberá programar una nueva cita."
        confirmLabel="Marcar no asistió"
        loading={procesando}
        onCancel={() => {
          if (!procesando) setAccionMotivo(null)
        }}
        onConfirm={motivo => void ejecutarConMotivo(motivo)}
      />

      <Toast aviso={aviso} onClose={() => setAviso(null)} />
    </>
  )
}