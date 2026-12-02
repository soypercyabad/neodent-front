import { useEffect, useId, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Button, Icon } from '@/shared/components/ui'
import type { FinalizarAtencionRequest, DetalleCita } from '../api/citaDetalleApi'

interface Props {
  open: boolean
  cita: DetalleCita
  loading?: boolean
  onConfirm: (data: FinalizarAtencionRequest) => void
  onCancel: () => void
}

export function RegistrarAtencionModal({
  open,
  cita,
  loading = false,
  onConfirm,
  onCancel,
}: Props) {
  const titleId = useId()
  const [diagnostico, setDiagnostico] = useState('')
  const [procedimiento, setProcedimiento] = useState(cita.servicioNombre || '')
  const [indicaciones, setIndicaciones] = useState('')
  const [observaciones, setObservaciones] = useState('')
  const [actualizarOdontograma, setActualizarOdontograma] = useState(false)
  const [obsOdontograma, setObsOdontograma] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (open) {
      setDiagnostico('')
      setProcedimiento(cita.servicioNombre || '')
      setIndicaciones('')
      setObservaciones('')
      setActualizarOdontograma(false)
      setObsOdontograma('')
      setError('')
    }
  }, [open, cita.servicioNombre])

  const handleConfirm = () => {
    if (!diagnostico.trim()) {
      setError('El diagnóstico clínico es obligatorio para cerrar la atención.')
      return
    }

    onConfirm({
      diagnostico: diagnostico.trim(),
      procedimiento: procedimiento.trim() || undefined,
      indicaciones: indicaciones.trim() || undefined,
      observaciones: observaciones.trim() || undefined,
      actualizarOdontograma,
      observacionesOdontograma: actualizarOdontograma && obsOdontograma.trim() ? obsOdontograma.trim() : undefined,
    })
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[100] grid place-items-center bg-ink/40 p-4 backdrop-blur-xs overflow-y-auto"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={e => {
            if (e.target === e.currentTarget && !loading) onCancel()
          }}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            initial={{ opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.97 }}
            className="w-full max-w-2xl rounded-2xl border border-line bg-surface p-6 shadow-2xl my-8 max-h-[90vh] flex flex-col"
          >
            {/* Header */}
            <div className="flex items-start gap-4 pb-4 border-b border-line shrink-0">
              <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand">
                <Icon name="checkCircle" size={24} />
              </span>

              <div className="min-w-0 flex-1">
                <h2 id={titleId} className="text-xl font-bold text-ink truncate">
                  Registrar Atención Clínica
                </h2>
                <p className="mt-0.5 text-sm text-muted">
                  Paciente: <strong className="text-ink font-semibold">{cita.pacienteNombre}</strong>
                  {cita.pacienteNumeroDocumento ? ` (DNI: ${cita.pacienteNumeroDocumento})` : ''}
                </p>
              </div>
            </div>

            {/* Scrollable Form Body */}
            <div className="mt-5 space-y-4 overflow-y-auto pr-1 flex-1">
              {/* Diagnóstico (Obligatorio) */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-sm font-bold text-ink">
                    Diagnóstico Clínico <span className="text-danger">*</span>
                  </label>
                  <span className="text-xs text-muted">{diagnostico.length}/255</span>
                </div>
                <input
                  type="text"
                  maxLength={255}
                  disabled={loading}
                  value={diagnostico}
                  onChange={e => {
                    setDiagnostico(e.target.value)
                    setError('')
                  }}
                  placeholder="Ej. Caries de esmalte y dentina en pieza 16, Gingivitis marginal…"
                  className="w-full rounded-control border border-line bg-surface px-4 py-2.5 text-sm text-ink outline-none transition focus:border-brand"
                  autoFocus
                />
                {error && <p className="mt-1 text-xs text-danger font-medium">{error}</p>}
              </div>

              {/* Procedimiento Realizado */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-sm font-bold text-ink">
                    Procedimiento Realizado
                  </label>
                  <span className="text-xs text-muted">{procedimiento.length}/255</span>
                </div>
                <input
                  type="text"
                  maxLength={255}
                  disabled={loading}
                  value={procedimiento}
                  onChange={e => setProcedimiento(e.target.value)}
                  placeholder="Ej. Apertura, aislamiento absoluto y obturación con resina composite…"
                  className="w-full rounded-control border border-line bg-surface px-4 py-2.5 text-sm text-ink outline-none transition focus:border-brand"
                />
              </div>

              {/* Indicaciones al Paciente */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-sm font-bold text-ink">
                    Indicaciones / Receta al Paciente
                  </label>
                  <span className="text-xs text-muted">{indicaciones.length}/500</span>
                </div>
                <textarea
                  maxLength={500}
                  disabled={loading}
                  value={indicaciones}
                  onChange={e => setIndicaciones(e.target.value)}
                  rows={2}
                  placeholder="Ej. Evitar alimentos duros o calientes por 24 horas. Ibuprofeno 400mg cada 8 horas si hay dolor…"
                  className="w-full resize-y rounded-control border border-line bg-surface px-4 py-2.5 text-sm text-ink outline-none transition focus:border-brand"
                />
              </div>

              {/* Observaciones Internas */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-sm font-bold text-ink">
                    Observaciones Internas (Historia Clínica)
                  </label>
                  <span className="text-xs text-muted">{observaciones.length}/500</span>
                </div>
                <textarea
                  maxLength={500}
                  disabled={loading}
                  value={observaciones}
                  onChange={e => setObservaciones(e.target.value)}
                  rows={2}
                  placeholder="Notas internas de evolución para futuras citas…"
                  className="w-full resize-y rounded-control border border-line bg-surface px-4 py-2.5 text-sm text-ink outline-none transition focus:border-brand"
                />
              </div>

              {/* Sección Odontograma Opcional */}
              <div className="rounded-xl border border-line bg-surface-soft/60 p-4">
                <label className="flex items-center gap-3 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={actualizarOdontograma}
                    onChange={e => setActualizarOdontograma(e.target.checked)}
                    disabled={loading}
                    className="size-4.5 rounded border-line text-brand accent-brand transition"
                  />
                  <div>
                    <span className="text-sm font-bold text-ink block">
                      ¿Se actualizaron piezas en el Odontograma durante esta cita?
                    </span>
                    <span className="text-xs text-muted">
                      Vinculará el estado dental de esta atención a la historia clínica.
                    </span>
                  </div>
                </label>

                {actualizarOdontograma && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="mt-3.5 space-y-3 pt-3 border-t border-line/70"
                  >
                    <input
                      type="text"
                      maxLength={200}
                      value={obsOdontograma}
                      onChange={e => setObsOdontograma(e.target.value)}
                      placeholder="Nota dental rápida (ej. Pieza 16 restaurada con resina Z350)"
                      className="w-full rounded-control border border-line bg-surface px-4 py-2 text-xs text-ink outline-none transition focus:border-brand"
                    />

                    <div className="flex items-center justify-between text-xs text-muted">
                      <span>Puedes abrir el odontograma completo del paciente:</span>
                      <a
                        href={`/pacientes/${cita.pacienteId}/historia-clinica`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-brand hover:underline"
                      >
                        Abrir Odontograma interactivo <Icon name="externalLink" size={13} />
                      </a>
                    </div>
                  </motion.div>
                )}
              </div>
            </div>

            {/* Footer Buttons */}
            <div className="mt-6 flex items-center justify-between gap-3 pt-4 border-t border-line shrink-0">
              <Button variant="outline" onClick={onCancel} disabled={loading}>
                Cancelar
              </Button>

              <Button
                variant="primary"
                onClick={handleConfirm}
                disabled={loading || !diagnostico.trim()}
              >
                {loading ? 'Guardando en Historia Clínica…' : 'Guardar y Finalizar Atención'}
              </Button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

