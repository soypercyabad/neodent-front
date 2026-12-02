import { useEffect, useState } from 'react'
import { Button, Icon, Input } from '@/shared/components/ui'
import type { DiagnosticoClinicoDraft } from '../hooks/useAtencionClinicaDraft'

interface AgregarDiagnosticoModalProps {
  open: boolean
  onClose: () => void
  onAgregar: (diag: Omit<DiagnosticoClinicoDraft, 'id'>) => void
  diagnosticosExistentes: DiagnosticoClinicoDraft[]
}

const DIAGNOSTICOS_FRECUENTES = [
  'Caries dental de dentina',
  'Caries dental limitada al esmalte',
  'Pulpitis reversible',
  'Pulpitis irreversible',
  'Gingivitis crónica',
  'Periodontitis crónica',
  'Necrosis pulpar',
  'Fractura coronaria',
  'Absceso periapical',
  'Edentulismo parcial',
]

export function AgregarDiagnosticoModal({
  open,
  onClose,
  onAgregar,
  diagnosticosExistentes,
}: AgregarDiagnosticoModalProps) {
  const [nombre, setNombre] = useState('')
  const [tipo, setTipo] = useState<'PRESUNTIVO' | 'DEFINITIVO'>('DEFINITIVO')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setNombre('')
    setTipo('DEFINITIVO')
    setError(null)
  }, [open])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const limpio = nombre.trim()
    if (!limpio) {
      setError('Ingresa el nombre del diagnóstico clínico.')
      return
    }
    const yaExiste = diagnosticosExistentes.some(
      d => d.nombre.trim().toLowerCase() === limpio.toLowerCase(),
    )
    if (yaExiste) {
      setError(`El diagnóstico "${limpio}" ya fue agregado a esta evolución.`)
      return
    }
    onAgregar({ nombre: limpio, tipo })
    onClose()
  }

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-[2px] p-4 animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-labelledby="titulo-agregar-diagnostico"
    >
      <div className="w-full max-w-md rounded-2xl border border-line bg-white shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between border-b border-line px-6 py-4">
          <div>
            <h3 id="titulo-agregar-diagnostico" className="text-base font-bold text-ink">
              Agregar diagnóstico clínico
            </h3>
            <p className="text-xs text-ink-soft mt-0.5">
              Conclusión clínica de la evaluación odontológica.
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

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-ink">
              Diagnóstico <span className="text-danger">*</span>
            </label>
            <Input
              placeholder="Ej.: Caries dental de dentina, Pulpitis irreversible..."
              value={nombre}
              onChange={e => {
                setNombre(e.target.value)
                setError(null)
              }}
              autoFocus
            />
            <div className="flex flex-wrap gap-1.5 pt-1.5">
              {DIAGNOSTICOS_FRECUENTES.map(sug => (
                <button
                  key={sug}
                  type="button"
                  onClick={() => {
                    setNombre(sug)
                    setError(null)
                  }}
                  className="rounded-lg border border-line bg-slate-50 px-2 py-1 text-[11px] font-medium text-ink-soft hover:border-brand/40 hover:bg-brand-soft/40 hover:text-brand transition-colors cursor-pointer"
                >
                  {sug}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-ink">Tipo de diagnóstico</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setTipo('DEFINITIVO')}
                className={`rounded-xl border px-3 py-2 text-xs font-bold transition-colors cursor-pointer ${
                  tipo === 'DEFINITIVO'
                    ? 'border-brand bg-brand-soft/50 text-brand'
                    : 'border-line bg-white text-ink-soft hover:bg-slate-50'
                }`}
              >
                Definitivo
              </button>
              <button
                type="button"
                onClick={() => setTipo('PRESUNTIVO')}
                className={`rounded-xl border px-3 py-2 text-xs font-bold transition-colors cursor-pointer ${
                  tipo === 'PRESUNTIVO'
                    ? 'border-amber-400 bg-amber-50 text-amber-800'
                    : 'border-line bg-white text-ink-soft hover:bg-slate-50'
                }`}
              >
                Presuntivo
              </button>
            </div>
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-danger/30 bg-danger/5 px-3.5 py-2.5 text-xs font-medium text-danger">
              <Icon name="warning" size={15} className="shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 border-t border-line pt-4">
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" size="sm" icon="check">
              Agregar diagnóstico
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
