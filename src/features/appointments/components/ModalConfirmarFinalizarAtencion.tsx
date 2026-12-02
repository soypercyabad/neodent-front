import { useState } from 'react'
import { Button, Icon } from '@/shared/components/ui'
import type { DetalleCita } from '../api/citaDetalleApi'

interface ModalConfirmarFinalizarAtencionProps {
  open: boolean
  onClose: () => void
  onConfirmar: () => Promise<void>
  cita: DetalleCita
  motivoConsulta: string
  hallazgosCount: number
  hallazgosResumen?: string
  servicioRequiereOdontograma: boolean
  procedimiento: string
  notaEvolucion: string
  planesCount: number
  planesResumen?: string
  recetasCount: number
  proximaCitaSugerida?: string
  onIrAPaso: (paso: 'ANAMNESIS' | 'ODONTOGRAMA' | 'EVOLUCION' | 'PLAN_RECETA') => void
  procesando?: boolean
}

export function ModalConfirmarFinalizarAtencion({
  open,
  onClose,
  onConfirmar,
  cita,
  motivoConsulta,
  hallazgosCount,
  hallazgosResumen,
  servicioRequiereOdontograma,
  procedimiento,
  notaEvolucion,
  planesCount,
  planesResumen,
  recetasCount,
  proximaCitaSugerida = '',
  onIrAPaso,
  procesando = false,
}: ModalConfirmarFinalizarAtencionProps) {
  const [enviando, setEnviando] = useState(false)
  const bloqueado = Boolean(procesando) || enviando

  if (!open) return null

  // Validaciones de completitud según reglas clínicas
  const tieneMotivo = Boolean(motivoConsulta.trim())
  const faltaEvolucion = !notaEvolucion.trim()
  const tieneOdontograma = hallazgosCount > 0
  const tienePlan = Boolean(planesResumen || planesCount > 0 || recetasCount > 0)

  // Puede finalizar si la evolución (requerida por ley) está completa
  const puedeFinalizar = !faltaEvolucion && !procesando

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop oscuro semitransparente */}
      <div
        className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity"
        onClick={procesando ? undefined : onClose}
      />

      {/* Tarjeta Modal Principal con tokens de diseño NeoDent */}
      <div className="relative w-full max-w-[530px] rounded-2xl bg-surface p-6 sm:p-7 shadow-2xl z-10 space-y-5 animate-in fade-in zoom-in-95 duration-150 border border-line">
        {/* Cabecera */}
        <div>
          <h2 className="text-xl font-bold text-ink tracking-tight leading-tight">
            Finalizar atención
          </h2>
          <p className="text-xs sm:text-sm text-ink-soft mt-1">
            {cita.pacienteNombre} · {cita.servicioNombre} · {cita.fechaHoraInicio.slice(11, 16)}-{cita.fechaHoraFin.slice(11, 16)}
          </p>
        </div>

        {/* 4 Tarjetas de resumen del flujo */}
        <div className="space-y-3">
          {/* 1. Motivo y anamnesis */}
          {tieneMotivo ? (
            <div className="flex items-center gap-3.5 rounded-xl border border-line bg-surface px-4 py-3 shadow-2xs">
              <span className="grid size-7 place-items-center rounded-full bg-emerald-600 text-white shrink-0 shadow-2xs">
                <Icon name="check" size={13} />
              </span>
              <div className="min-w-0 flex-1">
                <h4 className="text-xs sm:text-sm font-bold text-ink">Motivo y anamnesis</h4>
                <p className="text-xs text-ink-soft truncate mt-0.5">
                  {motivoConsulta.trim()}
                </p>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-3.5 rounded-xl border border-line bg-surface px-4 py-3 shadow-2xs">
              <div className="flex items-center gap-3.5 min-w-0 flex-1">
                <span className="grid size-7 place-items-center rounded-full bg-canvas text-muted font-bold text-xs shrink-0 border border-line">
                  1
                </span>
                <div className="min-w-0 flex-1">
                  <h4 className="text-xs sm:text-sm font-bold text-ink">Motivo y anamnesis</h4>
                  <p className="text-xs text-muted italic truncate mt-0.5">
                    Pendiente de registrar (opcional)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose()
                  onIrAPaso('ANAMNESIS')
                }}
                className="text-xs font-bold text-brand hover:underline cursor-pointer shrink-0"
              >
                Completar
              </button>
            </div>
          )}

          {/* 2. Odontograma */}
          {tieneOdontograma ? (
            <div className="flex items-center gap-3.5 rounded-xl border border-line bg-surface px-4 py-3 shadow-2xs">
              <span className="grid size-7 place-items-center rounded-full bg-emerald-600 text-white shrink-0 shadow-2xs">
                <Icon name="check" size={13} />
              </span>
              <div className="min-w-0 flex-1">
                <h4 className="text-xs sm:text-sm font-bold text-ink">Odontograma</h4>
                <p className="text-xs text-ink-soft truncate mt-0.5">
                  {hallazgosCount} hallazgo · {hallazgosResumen || 'caries oclusal registrada'}
                </p>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-3.5 rounded-xl border border-line bg-surface px-4 py-3 shadow-2xs">
              <div className="flex items-center gap-3.5 min-w-0 flex-1">
                <span className="grid size-7 place-items-center rounded-full bg-emerald-600 text-white shrink-0 shadow-2xs">
                  <Icon name="check" size={13} />
                </span>
                <div className="min-w-0 flex-1">
                  <h4 className="text-xs sm:text-sm font-bold text-ink">Odontograma</h4>
                  <p className="text-xs text-ink-soft truncate mt-0.5">
                    {servicioRequiereOdontograma
                      ? 'Sin nuevos hallazgos patológicos'
                      : 'No requerido de forma obligatoria para este servicio'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose()
                  onIrAPaso('ODONTOGRAMA')
                }}
                className="text-xs font-bold text-brand hover:underline cursor-pointer shrink-0"
              >
                Revisar
              </button>
            </div>
          )}

          {/* 3. Evolución (Requerida por normativa médica) */}
          {faltaEvolucion ? (
            <div className="flex items-center justify-between gap-3.5 rounded-xl border border-warn/40 bg-warn-soft/40 px-4 py-3 shadow-2xs">
              <div className="flex items-center gap-3.5 min-w-0 flex-1">
                <span className="grid size-7 place-items-center rounded-full bg-amber-600 text-white font-black text-xs shrink-0 shadow-2xs">
                  !
                </span>
                <div className="min-w-0 flex-1">
                  <h4 className="text-xs sm:text-sm font-bold text-ink">Evolución</h4>
                  <p className="text-xs font-semibold text-warn mt-0.5">
                    Falta la nota de la sesión (requerida)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose()
                  onIrAPaso('EVOLUCION')
                }}
                className="text-xs font-bold text-brand hover:underline cursor-pointer shrink-0"
              >
                Completar ahora
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-3.5 rounded-xl border border-line bg-surface px-4 py-3 shadow-2xs">
              <span className="grid size-7 place-items-center rounded-full bg-emerald-600 text-white shrink-0 shadow-2xs">
                <Icon name="check" size={13} />
              </span>
              <div className="min-w-0 flex-1">
                <h4 className="text-xs sm:text-sm font-bold text-ink">Evolución</h4>
                <p className="text-xs text-ink-soft truncate mt-0.5">
                  {procedimiento.trim() || notaEvolucion.trim()}
                </p>
              </div>
            </div>
          )}

          {/* 4. Plan de tratamiento */}
          <div className="flex items-center gap-3.5 rounded-xl border border-line bg-surface px-4 py-3 shadow-2xs">
            <span className="grid size-7 place-items-center rounded-full bg-emerald-600 text-white shrink-0 shadow-2xs">
              <Icon name="check" size={13} />
            </span>
            <div className="min-w-0 flex-1">
              <h4 className="text-xs sm:text-sm font-bold text-ink">Plan de tratamiento</h4>
              <p className="text-xs text-ink-soft truncate mt-0.5">
                {planesResumen ||
                  (tienePlan
                    ? `${planesCount > 0 ? `${planesCount} tratamiento(s)` : ''}${recetasCount > 0 ? ` · ${recetasCount} receta(s)` : ''}${proximaCitaSugerida ? ` · Próxima cita: ${proximaCitaSugerida}` : ''}`
                    : 'Sin tratamientos adicionales requeridos')}
              </p>
            </div>
          </div>
        </div>

        {/* Nota informativa de firma digital y registro (reemplaza a los checkboxes redundantes) */}
        <div className="pt-2">
          <div className="rounded-xl bg-slate-50 border border-line/70 p-3 flex items-center gap-2.5 text-xs text-ink-soft">
            <span className="grid size-6 place-items-center rounded-lg bg-emerald-50 text-emerald-600 shrink-0">
              <Icon name="shieldCheck" size={15} />
            </span>
            <p className="flex-1 leading-snug">
              Esta atención quedará registrada y firmada digitalmente por el <strong className="text-ink font-semibold">Dr(a). {cita.odontologoNombre}</strong>.
            </p>
          </div>
        </div>

        {/* Línea divisoria y Botones del footer con componentes oficiales */}
        <div className="border-t border-line pt-4 flex items-center justify-end gap-3">
          <Button
            type="button"
            variant="outline"
            disabled={bloqueado}
            onClick={onClose}
          >
            Volver a la atención
          </Button>

          {!puedeFinalizar ? (
            <button
              type="button"
              disabled
              className="rounded-control bg-canvas text-muted px-5 py-2 text-xs sm:text-sm font-semibold cursor-not-allowed select-none border border-line"
            >
              Falta registrar la evolución
            </button>
          ) : (
            <Button
              type="button"
              variant="primary"
              disabled={bloqueado}
              onClick={async () => {
                if (bloqueado) return
                setEnviando(true)
                try {
                  await onConfirmar()
                } finally {
                  setEnviando(false)
                }
              }}
            >
              {bloqueado ? 'Finalizando…' : 'Finalizar atención'}
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
