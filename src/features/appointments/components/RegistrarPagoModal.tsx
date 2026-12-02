import { useEffect, useId, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Icon } from '@/shared/components/ui'
import type { RegistrarPagoRequest } from '../api/pagoApi'
import type { DetalleCita } from '../api/citaDetalleApi'

interface Props {
  open: boolean
  cita: DetalleCita
  saldoSugerido?: number
  esAdicional?: boolean
  loading?: boolean
  onConfirm: (data: RegistrarPagoRequest) => void
  onCancel: () => void
}

const METODOS_PAGO = [
  { id: 'EFECTIVO', label: 'Efectivo', icon: 'wallet' },
  { id: 'YAPE', label: 'Yape', icon: 'phone' },
] as const

export function RegistrarPagoModal({
  open,
  cita,
  saldoSugerido,
  esAdicional = false,
  loading = false,
  onConfirm,
  onCancel,
}: Props) {
  const titleId = useId()
  const costoTotal = Number(cita.precioReferencial ?? 80)
  const saldoActual = saldoSugerido != null ? Number(saldoSugerido) : costoTotal
  const pagadoAnteriormente = Math.max(0, costoTotal - saldoActual)

  const [monto, setMonto] = useState<string>(String(saldoActual > 0 ? saldoActual : ''))
  const [metodoPago, setMetodoPago] = useState<string>('EFECTIVO')
  const [numeroOperacion, setNumeroOperacion] = useState('')
  const [concepto, setConcepto] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (open) {
      const initialMonto = saldoSugerido != null ? Number(saldoSugerido) : (cita.precioReferencial != null ? Number(cita.precioReferencial) : 80)
      setMonto(initialMonto > 0 ? Number(initialMonto).toFixed(2) : '')
      setMetodoPago('EFECTIVO')
      setNumeroOperacion('')
      setConcepto(cita.servicioNombre || 'Consulta odontológica')
      setError('')
    }
  }, [open, saldoSugerido, cita.precioReferencial, cita.servicioNombre, esAdicional])

  const estePagoNum = parseFloat(monto) || 0
  const saldoRestante = Math.max(0, saldoActual - estePagoNum)

  const handleConfirm = () => {
    const numMonto = parseFloat(monto)
    if (isNaN(numMonto) || numMonto <= 0) {
      setError('Por favor ingresa un monto válido mayor a 0.')
      return
    }

    onConfirm({
      monto: numMonto,
      metodoPago,
      tipoComprobante: 'BOLETA',
      numeroOperacion: numeroOperacion.trim() || undefined,
      concepto: concepto.trim() || undefined,
      esAdicional,
    })
  }

  return (
    <AnimatePresence>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onCancel}
            className="fixed inset-0 bg-ink/40 backdrop-blur-sm"
          />

          {/* Modal Panel - Ancho y estilos idénticos a Imagen 2 */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            className="relative z-10 w-full max-w-2xl overflow-hidden rounded-3xl bg-surface p-6 sm:p-7 shadow-2xl border border-line my-8"
          >
            {/* Header con botón X */}
            <div className="flex items-center justify-between pb-2">
              <div className="flex items-center gap-3">
                <span className="grid size-11 place-items-center rounded-2xl border border-emerald-200/60 bg-emerald-50 text-emerald-600">
                  <Icon name="wallet" size={22} />
                </span>
                <div>
                  <h3 id={titleId} className="text-lg font-black text-ink">
                    Registrar pago
                  </h3>
                  <p className="text-xs text-ink-soft">
                    Atención #AT-{String(cita.idCita).padStart(6, '0')} · Recepción
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onCancel}
                disabled={loading}
                className="grid size-8 place-items-center rounded-full text-ink-soft hover:bg-alt hover:text-ink transition-colors cursor-pointer"
              >
                <Icon name="x" size={18} />
              </button>
            </div>

            {/* Banner de Información de Paciente */}
            <div className="mt-4 rounded-2xl border border-slate-200/70 bg-slate-50/80 p-4 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-ink-soft">
                  PACIENTE
                </span>
                <p className="text-sm font-bold text-ink">{cita.pacienteNombre}</p>
                <p className="text-xs text-ink-soft">{cita.servicioNombre || 'Consulta odontológica'}</p>
              </div>
              <div className="text-right">
                <span className="text-[11px] text-ink-soft block">Saldo actual</span>
                <p className="text-xl font-black text-ink">S/ {saldoActual.toFixed(2)}</p>
              </div>
            </div>

            {/* Cuerpo en 2 Columnas (Layout de la imagen 2) */}
            <div className="mt-5 grid grid-cols-1 md:grid-cols-12 gap-6">
              {/* Columna Izquierda: Formulario (7 columnas) */}
              <div className="md:col-span-7 space-y-4 text-xs">
                {error && (
                  <div className="rounded-xl bg-red-50 p-3 text-xs text-red-600 font-medium border border-red-200/60">
                    {error}
                  </div>
                )}

                {/* Monto recibido */}
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1.5">
                    Monto recibido (S/) <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 text-sm font-bold text-ink">
                      S/
                    </span>
                    <input
                      type="number"
                      step="0.10"
                      min="0"
                      value={monto}
                      onChange={(e) => {
                        setMonto(e.target.value)
                        setError('')
                      }}
                      placeholder="0.00"
                      className="w-full rounded-2xl border border-line bg-surface py-2.5 pl-10 pr-4 text-base font-black text-ink focus:border-[#00875a] focus:outline-none focus:ring-1 focus:ring-[#00875a]"
                    />
                  </div>
                  <p className="mt-1 text-[11px] text-ink-soft">Puedes registrar abonos parciales.</p>
                </div>

                {/* Método de Pago */}
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1.5">
                    Método de pago <span className="text-red-500">*</span>
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    {METODOS_PAGO.map((m) => {
                      const isSelected = metodoPago === m.id
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setMetodoPago(m.id)}
                          className={`flex items-center justify-center gap-2 rounded-2xl border py-3 px-4 text-sm transition-all cursor-pointer ${isSelected
                              ? 'border-2 border-[#00875a] bg-emerald-50/50 text-[#00875a] font-bold shadow-xs'
                              : 'border-line text-ink-soft hover:bg-alt'
                            }`}
                        >
                          <Icon name={m.icon as any} size={18} />
                          <span>{m.label}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Si selecciona Yape: código de operación opcional */}
                {metodoPago === 'YAPE' && (
                  <div>
                    <label className="block text-xs font-semibold text-ink mb-1.5">
                      N° de Operación / Código Yape (Opcional)
                    </label>
                    <input
                      type="text"
                      value={numeroOperacion}
                      onChange={(e) => setNumeroOperacion(e.target.value)}
                      placeholder="Ej. 123456"
                      className="w-full rounded-xl border border-line bg-surface px-3.5 py-2 text-xs text-ink focus:border-[#00875a] focus:outline-none focus:ring-1 focus:ring-[#00875a]"
                    />
                  </div>
                )}

                {/* Concepto / Detalle */}
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1.5">
                    Concepto / Detalle
                  </label>
                  <input
                    type="text"
                    value={concepto}
                    onChange={(e) => setConcepto(e.target.value)}
                    placeholder="Detalle del cobro"
                    className="w-full rounded-2xl border border-line bg-surface px-3.5 py-2.5 text-xs text-ink focus:border-[#00875a] focus:outline-none focus:ring-1 focus:ring-[#00875a]"
                  />
                </div>

                {/* Tipo de Comprobante */}
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1.5">
                    Tipo de comprobante <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <div className="w-full rounded-2xl border border-line bg-surface py-2.5 px-3.5 text-xs font-semibold text-ink flex items-center justify-between">
                      <span>Boleta simple - Serie B001</span>
                      <Icon name="chevronDown" size={16} className="text-ink-soft" />
                    </div>
                  </div>
                  <p className="mt-1 text-[11px] text-ink-soft">
                    Serie ilustrativa. El sistema real debe validar los datos fiscales.
                  </p>
                </div>
              </div>

              {/* Columna Derecha: Resumen de Cobro y Mensajes (5 columnas) */}
              <div className="md:col-span-5 space-y-3.5 text-xs flex flex-col justify-between">
                {/* Caja de RESUMEN DE COBRO */}
                <div className="rounded-2xl border border-line bg-slate-50/60 p-4 space-y-2.5">
                  <h4 className="text-[10px] font-bold tracking-wider uppercase text-ink-soft">
                    RESUMEN DE COBRO
                  </h4>

                  <div className="flex items-center justify-between text-xs">
                    <span className="text-ink-soft">Consulta</span>
                    <span className="font-bold text-ink">S/ {costoTotal.toFixed(2)}</span>
                  </div>

                  <div className="flex items-center justify-between text-xs">
                    <span className="text-ink-soft">Pagado anteriormente</span>
                    <span className="font-bold text-ink">S/ {pagadoAnteriormente.toFixed(2)}</span>
                  </div>

                  <div className="flex items-center justify-between text-xs">
                    <span className="text-ink-soft">Este pago</span>
                    <span className="font-bold text-ink">S/ {estePagoNum.toFixed(2)}</span>
                  </div>

                  <div className="border-t border-dashed border-line my-1.5" />

                  <div className="flex items-center justify-between pt-1">
                    <span className="font-bold text-ink text-xs">Saldo restante</span>
                    <span className="text-xl font-black text-ink">S/ {saldoRestante.toFixed(2)}</span>
                  </div>

                  <div className="pt-1.5">
                    {saldoRestante <= 0 ? (
                      <div className="rounded-xl bg-emerald-100/90 py-1.5 text-center text-xs font-bold text-emerald-800">
                        ✓ Pago completo
                      </div>
                    ) : (
                      <div className="rounded-xl bg-amber-100/90 py-1.5 text-center text-xs font-bold text-amber-800">
                        Abono parcial
                      </div>
                    )}
                  </div>
                </div>

                {/* Caja Verde Informativa */}
                <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/70 p-3.5 space-y-1">
                  <p className="font-bold text-xs text-emerald-900">
                    ✓ Registro en recepción
                  </p>
                  <p className="text-[11px] leading-relaxed text-emerald-800">
                    El cobro quedará registrado en la atención. El comprobante estará disponible después de confirmar su emisión.
                  </p>
                </div>

                {/* Caja Ámbar de Validación */}
                <div className="rounded-2xl border border-amber-200/80 bg-amber-0/70 p-3 text-[11px] leading-relaxed text-amber-900">
                  Verifica que el importe y el método coincidan con el dinero realmente recibido antes de confirmar.
                </div>
              </div>
            </div>

            {/* Footer con acciones */}
            <div className="mt-6 flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-line pt-4">
              <span className="text-xs text-ink-soft">Campos con * obligatorios</span>

              <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
                <button
                  type="button"
                  onClick={onCancel}
                  disabled={loading}
                  className="rounded-2xl border border-line bg-surface px-5 py-2.5 text-sm font-semibold text-ink hover:bg-alt transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleConfirm}
                  disabled={loading}
                  className="rounded-2xl bg-[#00875a] hover:bg-[#00704a] text-white px-6 py-2.5 text-sm font-bold shadow-sm transition-colors cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
                >
                  <span>{loading ? 'Procesando...' : 'Confirmar pago'}</span>
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
