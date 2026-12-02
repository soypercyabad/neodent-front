import { useEffect, useMemo, useState } from 'react'
import { Button, Icon, Input, AnimatedSelect } from '@/shared/components/ui'
import type { Servicio } from '@/features/servicios/api/serviciosApi'
import type {
  HallazgoAtencionDraft,
  PlanPropuestoDraft,
} from '../hooks/useAtencionClinicaDraft'

interface DefinirTratamientoModalProps {
  open: boolean
  onClose: () => void
  onGuardar: (plan: PlanPropuestoDraft) => void
  serviciosCatalogo: Servicio[]
  /** Presente cuando se vincula un hallazgo del odontograma */
  hallazgoVinculado?: HallazgoAtencionDraft | null
  /** Presente cuando se edita un ítem ya agregado al plan de la sesión */
  planInicial?: PlanPropuestoDraft | null
  /** Ítems existentes en la sesión para evitar duplicados exactos en la misma pieza */
  planesExistentes: PlanPropuestoDraft[]
}

const OTRO_PROCEDIMIENTO_VALUE = '__OTRO__'

function formatearCara(superficie?: string) {
  if (!superficie || superficie.toUpperCase() === 'GENERAL') return 'Toda la pieza'
  const s = superficie.toLowerCase()
  return `Cara ${s.charAt(0).toUpperCase()}${s.slice(1)}`
}

function sugerirServicioPorHallazgo(
  hallazgo: HallazgoAtencionDraft | null | undefined,
  servicios: Servicio[],
): Servicio | undefined {
  if (!hallazgo) return undefined
  const condNorm = (hallazgo.nombreCondicion || '').toLowerCase()
  return servicios.find(s => {
    const nom = s.nombre.toLowerCase()
    if (condNorm.includes('caries') && (nom.includes('curaci') || nom.includes('resina') || nom.includes('restauraci'))) return true
    if (condNorm.includes('endodoncia') && (nom.includes('endodoncia') || nom.includes('conducto'))) return true
    if (condNorm.includes('implante') && nom.includes('implante')) return true
    if (condNorm.includes('extracci') && (nom.includes('extracci') || nom.includes('exodoncia'))) return true
    if (condNorm.includes('corona') && nom.includes('corona')) return true
    if (condNorm.includes('sellante') && nom.includes('sellante')) return true
    return nom.includes(condNorm) && condNorm.length >= 4
  })
}

export function DefinirTratamientoModal({
  open,
  onClose,
  onGuardar,
  serviciosCatalogo,
  hallazgoVinculado,
  planInicial,
  planesExistentes,
}: DefinirTratamientoModalProps) {
  const [servicioSelect, setServicioSelect] = useState<string>('')
  const [nombrePersonalizado, setNombrePersonalizado] = useState<string>('')
  const [prioridad, setPrioridad] = useState<'ALTA' | 'MEDIA' | 'BAJA'>('MEDIA')
  const [precioStr, setPrecioStr] = useState<string>('')
  const [estado, setEstado] = useState<'PRESUPUESTADO' | 'REALIZADO'>('PRESUPUESTADO')
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const esEdicion = Boolean(planInicial)

  // Datos de hallazgo vinculado (ya sea al crear desde hallazgo o al editar uno de origen odontograma)
  const infoHallazgo = useMemo(() => {
    if (hallazgoVinculado) {
      return {
        pieza: hallazgoVinculado.numeroPieza,
        diagnostico: hallazgoVinculado.nombreCondicion,
        superficie: hallazgoVinculado.superficie,
        origen: 'ODONTOGRAMA' as const,
      }
    }
    if (planInicial && planInicial.piezaDental != null) {
      return {
        pieza: planInicial.piezaDental,
        diagnostico: planInicial.diagnostico || 'Hallazgo clínico',
        superficie: planInicial.superficie,
        origen: planInicial.origen || ('ODONTOGRAMA' as const),
      }
    }
    return null
  }, [hallazgoVinculado, planInicial])

  useEffect(() => {
    if (!open) return
    setErrorMsg(null)

    if (planInicial) {
      if (planInicial.servicioId) {
        setServicioSelect(String(planInicial.servicioId))
        setNombrePersonalizado('')
      } else {
        setServicioSelect(OTRO_PROCEDIMIENTO_VALUE)
        setNombrePersonalizado(planInicial.tratamiento || '')
      }
      setPrioridad(planInicial.prioridad || 'MEDIA')
      setPrecioStr(
        planInicial.precioReferencial != null ? String(planInicial.precioReferencial) : '0',
      )
      setEstado(planInicial.estado === 'REALIZADO' ? 'REALIZADO' : 'PRESUPUESTADO')
      return
    }

    if (hallazgoVinculado) {
      const sugerido = sugerirServicioPorHallazgo(hallazgoVinculado, serviciosCatalogo)
      if (sugerido) {
        setServicioSelect(String(sugerido.id))
        setPrecioStr(
          sugerido.precioReferencial != null ? String(Number(sugerido.precioReferencial)) : '',
        )
      } else {
        setServicioSelect('')
        setPrecioStr('')
      }
      setNombrePersonalizado('')
      const condNorm = (hallazgoVinculado.nombreCondicion || '').toLowerCase()
      setPrioridad(
        condNorm.includes('caries') || condNorm.includes('endodoncia') || condNorm.includes('absceso')
          ? 'ALTA'
          : 'MEDIA',
      )
      setEstado('PRESUPUESTADO')
      return
    }

    // Modo manual (+ Procedimiento general)
    setServicioSelect('')
    setNombrePersonalizado('')
    setPrioridad('MEDIA')
    setPrecioStr('')
    setEstado('PRESUPUESTADO')
  }, [open, planInicial, hallazgoVinculado, serviciosCatalogo])

  const opcionesServicios = useMemo(
    () => [
      ...serviciosCatalogo.map(s => ({
        value: String(s.id),
        label: `${s.nombre}${s.precioReferencial != null ? ` · S/ ${Number(s.precioReferencial).toFixed(2)}` : ''}`,
      })),
      { value: OTRO_PROCEDIMIENTO_VALUE, label: 'Otro procedimiento (personalizado)' },
    ],
    [serviciosCatalogo],
  )

  const handleCambioServicio = (val: string) => {
    setServicioSelect(val)
    setErrorMsg(null)
    if (val && val !== OTRO_PROCEDIMIENTO_VALUE) {
      const srv = serviciosCatalogo.find(s => String(s.id) === val)
      if (srv && srv.precioReferencial != null) {
        setPrecioStr(String(Number(srv.precioReferencial)))
      }
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)

    const esOtro = servicioSelect === OTRO_PROCEDIMIENTO_VALUE
    const srvSeleccionado = !esOtro
      ? serviciosCatalogo.find(s => String(s.id) === servicioSelect)
      : undefined

    const nombreTratamiento = esOtro
      ? nombrePersonalizado.trim()
      : srvSeleccionado?.nombre?.trim() || ''

    if (!nombreTratamiento) {
      setErrorMsg(
        esOtro
          ? 'Ingresa el nombre del procedimiento personalizado.'
          : 'Selecciona un tratamiento o servicio del catálogo.',
      )
      return
    }

    const precioNum = Math.max(0, Number(precioStr) || 0)
    const piezaActual = infoHallazgo?.pieza

    // Regla de negocio: evitar duplicar el mismo procedimiento en la misma pieza,
    // pero permitir varios procedimientos distintos sobre un mismo hallazgo/pieza.
    const duplicado = planesExistentes.some(p => {
      if (planInicial && p.id === planInicial.id) return false
      const mismaPieza = (p.piezaDental ?? null) === (piezaActual ?? null)
      if (!mismaPieza) return false
      if (srvSeleccionado && p.servicioId) {
        return p.servicioId === srvSeleccionado.id
      }
      return p.tratamiento.trim().toLowerCase() === nombreTratamiento.toLowerCase()
    })

    if (duplicado) {
      setErrorMsg(
        piezaActual
          ? `Ya existe "${nombreTratamiento}" registrado para la pieza Nº ${piezaActual}. Puedes agregar otro procedimiento distinto si lo necesitas.`
          : `Ya existe "${nombreTratamiento}" en el plan general de esta atención.`,
      )
      return
    }

    const resultado: PlanPropuestoDraft = {
      id: planInicial?.id || `plan-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      hallazgoId: planInicial?.hallazgoId ?? hallazgoVinculado?.id,
      servicioId: srvSeleccionado?.id,
      piezaDental: piezaActual,
      superficie: infoHallazgo?.superficie,
      diagnostico: infoHallazgo?.diagnostico,
      tratamiento: nombreTratamiento,
      prioridad,
      origen: infoHallazgo ? infoHallazgo.origen : 'MANUAL',
      estado,
      precioReferencial: precioNum,
    }

    onGuardar(resultado)
    onClose()
  }

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-[2px] p-4 animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-labelledby="titulo-definir-tratamiento"
    >
      <div className="w-full max-w-lg rounded-2xl border border-line bg-white shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-line px-6 py-4">
          <div>
            <h3 id="titulo-definir-tratamiento" className="text-base font-bold text-ink">
              {esEdicion
                ? 'Editar tratamiento'
                : infoHallazgo
                  ? 'Definir tratamiento'
                  : 'Agregar procedimiento'}
            </h3>
            <p className="text-xs text-ink-soft mt-0.5">
              {infoHallazgo
                ? 'Asigna el procedimiento, prioridad, precio y estado para este hallazgo.'
                : 'Procedimiento general o preventivo sin pieza dental específica.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar modal"
            className="grid size-8 place-items-center rounded-lg text-muted hover:bg-slate-100 hover:text-ink transition-colors cursor-pointer"
          >
            <Icon name="x" size={18} />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {/* Hallazgo vinculado · Solo lectura */}
          {infoHallazgo && (
            <div className="rounded-xl border border-line bg-slate-50/90 px-4 py-3 space-y-0.5">
              <p className="text-[11px] font-semibold text-muted">
                Hallazgo vinculado · Solo lectura
              </p>
              <p className="text-sm font-extrabold text-ink">
                Pieza {infoHallazgo.pieza} - {infoHallazgo.diagnostico}
              </p>
              <p className="text-xs text-ink-soft">
                {formatearCara(infoHallazgo.superficie)} · Origen: odontograma
              </p>
            </div>
          )}

          {/* 1. Tratamiento / servicio */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-ink">
              Tratamiento / servicio <span className="text-danger">*</span>
            </label>
            <AnimatedSelect
              label="Seleccionar tratamiento"
              value={servicioSelect}
              options={opcionesServicios}
              onChange={handleCambioServicio}
              searchable
              searchPlaceholder="Buscar tratamiento o servicio..."
              className="w-full"
            />
            {servicioSelect === OTRO_PROCEDIMIENTO_VALUE && (
              <div className="pt-1.5">
                <Input
                  placeholder="Ej.: Curación simple, Destartraje parcial..."
                  value={nombrePersonalizado}
                  onChange={e => {
                    setNombrePersonalizado(e.target.value)
                    setErrorMsg(null)
                  }}
                  autoFocus
                />
              </div>
            )}
          </div>

          {/* 2. Prioridad clínica + 3. Precio (S/) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-ink">Prioridad clínica</label>
              <AnimatedSelect
                label="Prioridad"
                value={prioridad}
                options={[
                  { value: 'ALTA', label: 'Alta' },
                  { value: 'MEDIA', label: 'Media' },
                  { value: 'BAJA', label: 'Baja' },
                ]}
                onChange={val => setPrioridad(val as 'ALTA' | 'MEDIA' | 'BAJA')}
                className="w-full"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-ink">Precio (S/)</label>
              <Input
                type="number"
                min={0}
                step="0.50"
                placeholder="0.00"
                value={precioStr}
                onChange={e => setPrecioStr(e.target.value)}
              />
            </div>
          </div>

          {/* 4. Estado del tratamiento */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-ink">Estado del tratamiento</label>
            <AnimatedSelect
              label="Estado"
              value={estado}
              options={[
                { value: 'PRESUPUESTADO', label: 'Presupuestado (próximas citas)' },
                { value: 'REALIZADO', label: 'Realizado hoy (incluir en cobro)' },
              ]}
              onChange={val => setEstado(val as 'PRESUPUESTADO' | 'REALIZADO')}
              className="w-full"
            />
            <p className="text-[11px] text-ink-soft">
              {estado === 'REALIZADO'
                ? 'Se marcará como ejecutado en esta atención y pasará automáticamente al cobro en recepción.'
                : 'Quedará guardado en el presupuesto del paciente para ejecutarse en una próxima cita.'}
            </p>
          </div>

          {errorMsg && (
            <div className="flex items-start gap-2 rounded-xl border border-danger/30 bg-danger/5 px-3.5 py-2.5 text-xs font-medium text-danger">
              <Icon name="warning" size={15} className="shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Footer */}
          <div className="flex items-center justify-end gap-2.5 border-t border-line pt-4">
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" size="sm" icon="check">
              {esEdicion ? 'Guardar cambios' : 'Guardar tratamiento'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
