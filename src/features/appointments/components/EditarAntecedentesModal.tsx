import { useState, useEffect } from 'react'
import { Button, Input, Icon } from '@/shared/components/ui'
import type { HistoriaClinicaResponse } from '@/features/patients/api/clinicalApi'

interface EditarAntecedentesModalProps {
  open: boolean
  onClose: () => void
  historia: HistoriaClinicaResponse | null
  pacienteNombre: string
  pacienteDni?: string
  onGuardar: (datos: {
    alergias: string
    antecedentesMedicos: string
    medicamentosActuales: string
    habitos: string
    antecedentesOdontologicos: string
  }) => Promise<void>
  loading?: boolean
}

const ALERGIAS_SUGERIDAS = [
  'Penicilina / Amoxicilina',
  'Aspirina / AINEs (Ibuprofeno)',
  'Anestesia local (Lidocaína)',
  'Látex',
  'Sulfas',
  'Metronidazol',
  'Codeína',
]

const PATOLOGIAS_SUGERIDAS = [
  'Hipertensión Arterial',
  'Diabetes Mellitus',
  'Cardiopatías / Soplo',
  'Trastornos de Coagulación',
  'Hepatitis',
  'Asma',
  'Insuficiencia Renal',
]

const HABITOS_SUGERIDOS = [
  'Bruxismo / Apretamiento dental',
  'Tabaquismo habitual',
  'Consumo frecuente de alcohol',
  'Hábito de morder objetos',
]

const MEDICAMENTOS_SUGERIDOS = [
  'Losartán 50mg',
  'Metformina 850mg',
  'Enalapril 10mg',
  'Levotiroxina',
  'Aspirina 100mg',
  'Omeprazol',
]

export function EditarAntecedentesModal({
  open,
  onClose,
  historia,
  pacienteNombre,
  pacienteDni,
  onGuardar,
  loading,
}: EditarAntecedentesModalProps) {
  const [alergiasList, setAlergiasList] = useState<string[]>([])
  const [otraAlergia, setOtraAlergia] = useState('')

  const [patologiasList, setPatologiasList] = useState<string[]>([])
  const [otraPatologia, setOtraPatologia] = useState('')

  const [medicamentosList, setMedicamentosList] = useState<string[]>([])
  const [otroMedicamento, setOtroMedicamento] = useState('')

  const [habitosList, setHabitosList] = useState<string[]>([])
  const [otroHabito, setOtroHabito] = useState('')

  const [antecedentesOdontologicos, setAntecedentesOdontologicos] = useState('')

  useEffect(() => {
    if (historia) {
      if (historia.alergias) {
        setAlergiasList(
          historia.alergias.split(/[,;\n]+/).map(s => s.trim()).filter(Boolean),
        )
      }
      if (historia.antecedentesMedicos || historia.antecedentes) {
        const txt = historia.antecedentesMedicos || historia.antecedentes || ''
        setPatologiasList(txt.split(/[,;\n]+/).map(s => s.trim()).filter(Boolean))
      }
      if (historia.medicamentosActuales) {
        setMedicamentosList(
          historia.medicamentosActuales.split(/[,;\n]+/).map(s => s.trim()).filter(Boolean),
        )
      }
      if (historia.habitos) {
        setHabitosList(
          historia.habitos.split(/[,;\n]+/).map(s => s.trim()).filter(Boolean),
        )
      }
      if (historia.antecedentesOdontologicos) {
        setAntecedentesOdontologicos(historia.antecedentesOdontologicos)
      }
    }
  }, [historia, open])

  if (!open) return null

  const handleAgregarAlergia = () => {
    if (!otraAlergia.trim()) return
    if (!alergiasList.includes(otraAlergia.trim())) {
      setAlergiasList(prev => [...prev, otraAlergia.trim()])
    }
    setOtraAlergia('')
  }

  const handleToggleAlergia = (item: string) => {
    setAlergiasList(prev =>
      prev.includes(item) ? prev.filter(x => x !== item) : [...prev, item],
    )
  }

  const handleAgregarPatologia = () => {
    if (!otraPatologia.trim()) return
    if (!patologiasList.includes(otraPatologia.trim())) {
      setPatologiasList(prev => [...prev, otraPatologia.trim()])
    }
    setOtraPatologia('')
  }

  const handleTogglePatologia = (item: string) => {
    setPatologiasList(prev =>
      prev.includes(item) ? prev.filter(x => x !== item) : [...prev, item],
    )
  }

  const handleAgregarMedicamento = () => {
    if (!otroMedicamento.trim()) return
    if (!medicamentosList.includes(otroMedicamento.trim())) {
      setMedicamentosList(prev => [...prev, otroMedicamento.trim()])
    }
    setOtroMedicamento('')
  }

  const handleToggleMedicamento = (item: string) => {
    setMedicamentosList(prev =>
      prev.includes(item) ? prev.filter(x => x !== item) : [...prev, item],
    )
  }

  const handleAgregarHabito = () => {
    if (!otroHabito.trim()) return
    if (!habitosList.includes(otroHabito.trim())) {
      setHabitosList(prev => [...prev, otroHabito.trim()])
    }
    setOtroHabito('')
  }

  const handleToggleHabito = (item: string) => {
    setHabitosList(prev =>
      prev.includes(item) ? prev.filter(x => x !== item) : [...prev, item],
    )
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    await onGuardar({
      alergias: alergiasList.join(', '),
      antecedentesMedicos: patologiasList.join(', '),
      medicamentosActuales: medicamentosList.join(', '),
      habitos: habitosList.join(', '),
      antecedentesOdontologicos: antecedentesOdontologicos.trim(),
    })
    onClose()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm transition-opacity" onClick={onClose} />

      <div className="relative w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl bg-white shadow-2xl border border-line overflow-hidden z-10 animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-line px-6 py-4 bg-slate-50/50">
          <div>
            <div className="flex items-center gap-2">
              <span className="grid size-8 place-items-center rounded-lg bg-blue-100 text-brand">
                <Icon name="edit" size={16} />
              </span>
              <h2 className="text-lg font-bold text-ink">Editar Ficha de Historia Clínica</h2>
              <span className="text-[11px] font-semibold text-brand bg-brand/10 px-2 py-0.5 rounded-full border border-brand/20">
                NTS N.º 139-MINSA
              </span>
            </div>
            <p className="mt-1 text-xs text-ink-soft">
              Paciente: <strong className="text-ink font-semibold">{pacienteNombre}</strong> {pacienteDni ? `· DNI: ${pacienteDni}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-ink-soft hover:bg-slate-100 transition-colors"
          >
            <Icon name="x" size={18} />
          </button>
        </div>

        {/* Formulario */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* 1. Alergias */}
          <div className="rounded-xl border border-line p-4 bg-slate-50/40">
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-bold text-ink flex items-center gap-1.5">
                <span className="grid size-5 place-items-center rounded-full bg-brand text-white text-[10px]">1</span>
                ALERGIAS A MEDICAMENTOS O MATERIALES *
              </label>
              <span className="text-[10px] font-bold text-danger bg-red-50 border border-red-200 px-2 py-0.5 rounded-full">
                Alerta clínica
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5 mb-3">
              {ALERGIAS_SUGERIDAS.map(item => {
                const checked = alergiasList.includes(item)
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => handleToggleAlergia(item)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                      checked
                        ? 'bg-danger text-white font-bold'
                        : 'bg-white border border-line text-ink hover:bg-slate-50'
                    }`}
                  >
                    {checked ? '✓ ' : '+ '}
                    {item}
                  </button>
                )
              })}
            </div>
            <div className="flex gap-2">
              <Input
                placeholder="¿Otra alergia no listada? Escribe aquí y pulsa Agregar..."
                value={otraAlergia}
                onChange={e => setOtraAlergia(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    handleAgregarAlergia()
                  }
                }}
              />
              <Button type="button" variant="outline" size="sm" onClick={handleAgregarAlergia}>
                Agregar
              </Button>
            </div>
          </div>

          {/* 2. Antecedentes médicos */}
          <div className="rounded-xl border border-line p-4 bg-slate-50/40">
            <label className="text-xs font-bold text-ink flex items-center gap-1.5 mb-2">
              <span className="grid size-5 place-items-center rounded-full bg-brand text-white text-[10px]">2</span>
              ANTECEDENTES MÉDICOS SISTÉMICOS Y PATOLOGÍAS *
            </label>
            <div className="flex flex-wrap gap-1.5 mb-3">
              {PATOLOGIAS_SUGERIDAS.map(item => {
                const checked = patologiasList.includes(item)
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => handleTogglePatologia(item)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                      checked
                        ? 'bg-brand text-white font-bold'
                        : 'bg-white border border-line text-ink hover:bg-slate-50'
                    }`}
                  >
                    {checked ? '✓ ' : '+ '}
                    {item}
                  </button>
                )
              })}
            </div>
            <div className="flex gap-2">
              <Input
                placeholder="¿Otra patología médica? Escribe aquí y pulsa Agregar..."
                value={otraPatologia}
                onChange={e => setOtraPatologia(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    handleAgregarPatologia()
                  }
                }}
              />
              <Button type="button" variant="outline" size="sm" onClick={handleAgregarPatologia}>
                Agregar
              </Button>
            </div>
          </div>

          {/* 3. Medicamentos de uso habitual */}
          <div className="rounded-xl border border-line p-4 bg-slate-50/40">
            <label className="text-xs font-bold text-ink flex items-center gap-1.5 mb-2">
              <span className="grid size-5 place-items-center rounded-full bg-brand text-white text-[10px]">3</span>
              MEDICAMENTOS DE USO HABITUAL
            </label>
            <div className="flex flex-wrap gap-1.5 mb-3">
              {MEDICAMENTOS_SUGERIDOS.map(item => {
                const checked = medicamentosList.includes(item)
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => handleToggleMedicamento(item)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                      checked
                        ? 'bg-blue-600 text-white font-bold'
                        : 'bg-white border border-line text-ink hover:bg-slate-50'
                    }`}
                  >
                    {checked ? '✓ ' : '+ '}
                    {item}
                  </button>
                )
              })}
            </div>
            <div className="flex gap-2">
              <Input
                placeholder="Selecciona o escribe medicamento..."
                value={otroMedicamento}
                onChange={e => setOtroMedicamento(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    handleAgregarMedicamento()
                  }
                }}
              />
              <Button type="button" variant="outline" size="sm" onClick={handleAgregarMedicamento}>
                Agregar
              </Button>
            </div>
          </div>

          {/* 4. Hábitos */}
          <div className="rounded-xl border border-line p-4 bg-slate-50/40">
            <label className="text-xs font-bold text-ink flex items-center gap-1.5 mb-2">
              <span className="grid size-5 place-items-center rounded-full bg-brand text-white text-[10px]">4</span>
              HÁBITOS Y FACTORES DE RIESGO BUCODENTALES
            </label>
            <div className="flex flex-wrap gap-1.5 mb-3">
              {HABITOS_SUGERIDOS.map(item => {
                const checked = habitosList.includes(item)
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => handleToggleHabito(item)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                      checked
                        ? 'bg-amber-600 text-white font-bold'
                        : 'bg-white border border-line text-ink hover:bg-slate-50'
                    }`}
                  >
                    {checked ? '✓ ' : '+ '}
                    {item}
                  </button>
                )
              })}
            </div>
            <div className="flex gap-2">
              <Input
                placeholder="¿Otro hábito detectado?..."
                value={otroHabito}
                onChange={e => setOtroHabito(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    handleAgregarHabito()
                  }
                }}
              />
              <Button type="button" variant="outline" size="sm" onClick={handleAgregarHabito}>
                Agregar
              </Button>
            </div>
          </div>

          {/* 5. Antecedentes odontológicos previos */}
          <div className="rounded-xl border border-line p-4 bg-slate-50/40">
            <label className="text-xs font-bold text-ink flex items-center gap-1.5 mb-2">
              <span className="grid size-5 place-items-center rounded-full bg-brand text-white text-[10px]">5</span>
              ANTECEDENTES ODONTOLÓGICOS PREVIOS
            </label>
            <textarea
              className="w-full rounded-xl border border-line bg-white p-3 text-xs sm:text-sm text-ink focus:border-brand focus:outline-none resize-none h-20"
              placeholder="Tratamientos previos de endodoncia, ortodoncia, prótesis, extracciones complejas..."
              value={antecedentesOdontologicos}
              onChange={e => setAntecedentesOdontologicos(e.target.value)}
            />
          </div>

          <div className="flex items-center justify-between pt-4 border-t border-line">
            <span className="text-[11px] text-ink-soft flex items-center gap-1">
              <Icon name="shield" size={13} />
              Formulario clínico formal conforme a la NTS N.º 139-MINSA
            </span>
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={onClose} disabled={loading}>
                Cancelar
              </Button>
              <Button type="submit" variant="primary" disabled={loading}>
                Guardar Historia Clínica
              </Button>
            </div>
          </div>
        </form>
      </div>
    </div>
  )
}

