import { useEffect, useState } from 'react'
import { getSchedules, createSchedule, createScheduleBulk, deleteSchedule, getEmployees } from '../services/api'
import { Plus, Trash2, X, Clock, Users, Coffee } from 'lucide-react'

const DAYS = [
  { key: 'monday', label: 'L' }, { key: 'tuesday', label: 'M' },
  { key: 'wednesday', label: 'X' }, { key: 'thursday', label: 'J' },
  { key: 'friday', label: 'V' }, { key: 'saturday', label: 'S' },
  { key: 'sunday', label: 'D' },
]

const EMPTY = {
  employee_id: '', name: 'Horario Principal',
  monday: true, tuesday: true, wednesday: true, thursday: true, friday: true, saturday: false, sunday: false,
  entry_time: '08:00', exit_time: '17:00', tolerance_minutes: 10,
  break_start: '', break_end: '', lunch_start: '', lunch_end: '',
}

export default function Schedules() {
  const [schedules, setSchedules] = useState([])
  const [employees, setEmployees] = useState([])
  const [showModal, setShowModal] = useState(false)
  const [applyAll, setApplyAll] = useState(false)
  const [form, setForm] = useState(EMPTY)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [successMsg, setSuccessMsg] = useState('')

  const load = async () => {
    const [s, e] = await Promise.all([getSchedules(), getEmployees()])
    setSchedules(s)
    setEmployees(e)
  }

  useEffect(() => { load() }, [])

  const openModal = () => {
    setForm(EMPTY); setError(''); setSuccessMsg(''); setApplyAll(false); setShowModal(true)
  }

  const save = async () => {
    if (!applyAll && !form.employee_id) return setError('Selecciona un empleado')
    setSaving(true); setError('')
    try {
      const payload = {
        ...form,
        break_start: form.break_start || null,
        break_end: form.break_end || null,
        lunch_start: form.lunch_start || null,
        lunch_end: form.lunch_end || null,
      }
      if (applyAll) {
        const res = await createScheduleBulk(payload)
        setSuccessMsg(`Horario aplicado a ${res.created} empleados (${res.skipped} ya tenían este horario)`)
        setTimeout(() => { setShowModal(false); setSuccessMsg(''); load() }, 2500)
      } else {
        await createSchedule({ ...payload, employee_id: Number(form.employee_id) })
        setShowModal(false); load()
      }
    } catch (e) { setError(e.response?.data?.detail || 'Error al guardar') }
    finally { setSaving(false) }
  }

  const del = async (id) => {
    if (!confirm('¿Eliminar este horario?')) return
    await deleteSchedule(id); load()
  }

  const toggleDay = (key) => setForm(f => ({ ...f, [key]: !f[key] }))

  const TimeField = ({ label, name }) => (
    <div>
      <label className="block text-xs font-medium text-slate-500 mb-1">{label}</label>
      <input type="time" className="input font-mono" value={form[name]}
        onChange={e => setForm(f => ({ ...f, [name]: e.target.value }))} />
    </div>
  )

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-800">Horarios</h1>
        <button onClick={openModal} className="btn-primary flex items-center gap-2">
          <Plus size={16} /> Nuevo Horario
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {schedules.map(s => (
          <div key={s.id} className="card space-y-3">
            <div className="flex items-start justify-between">
              <div>
                <p className="font-semibold text-slate-800">{s.employee_name}</p>
                <p className="text-xs text-slate-400">{s.name}</p>
              </div>
              <button onClick={() => del(s.id)} className="text-slate-300 hover:text-red-500 transition-colors">
                <Trash2 size={15} />
              </button>
            </div>
            <div className="flex gap-1">
              {DAYS.map(d => (
                <div key={d.key}
                  className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold
                    ${s.days[d.key] ? 'bg-brand-500 text-white' : 'bg-slate-100 text-slate-300'}`}>
                  {d.label}
                </div>
              ))}
            </div>
            <div className="flex items-center gap-3 text-sm text-slate-600">
              <Clock size={14} className="text-brand-500" />
              <span className="font-mono">{s.entry_time}</span>
              <span className="text-slate-300">—</span>
              <span className="font-mono">{s.exit_time}</span>
              <span className="text-xs text-slate-400 ml-auto">±{s.tolerance_minutes}min</span>
            </div>
            {(s.break_start || s.lunch_start) && (
              <div className="flex flex-wrap gap-2 pt-1 border-t border-slate-50">
                {s.break_start && s.break_end && (
                  <span className="flex items-center gap-1 text-xs text-slate-500 bg-slate-50 px-2 py-1 rounded-lg">
                    <Coffee size={11} /> Descanso {s.break_start}–{s.break_end}
                  </span>
                )}
                {s.lunch_start && s.lunch_end && (
                  <span className="flex items-center gap-1 text-xs text-slate-500 bg-slate-50 px-2 py-1 rounded-lg">
                    <Coffee size={11} /> Almuerzo {s.lunch_start}–{s.lunch_end}
                  </span>
                )}
              </div>
            )}
          </div>
        ))}
        {schedules.length === 0 && (
          <div className="col-span-3 card text-center text-slate-400 py-12">No hay horarios configurados</div>
        )}
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-6 py-4 border-b sticky top-0 bg-white z-10">
              <h2 className="font-semibold text-slate-800">Nuevo Horario</h2>
              <button onClick={() => setShowModal(false)}><X size={20} className="text-slate-400" /></button>
            </div>
            <div className="p-6 space-y-4">

              {/* Toggle aplicar a todos */}
              <div
                onClick={() => setApplyAll(v => !v)}
                className={`flex items-center gap-3 p-3 rounded-xl cursor-pointer border-2 transition-all ${
                  applyAll ? 'border-brand-500 bg-brand-50' : 'border-slate-200 hover:border-slate-300'
                }`}>
                <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${
                  applyAll ? 'border-brand-500 bg-brand-500' : 'border-slate-300'
                }`}>
                  {applyAll && <div className="w-2 h-2 rounded-full bg-white" />}
                </div>
                <div>
                  <div className="flex items-center gap-1.5 text-sm font-medium text-slate-700">
                    <Users size={14} /> Aplicar a todos los empleados
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5">Crea este horario para todos los empleados activos</p>
                </div>
              </div>

              {!applyAll && (
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">Empleado</label>
                  <select className="input" value={form.employee_id} onChange={e => setForm(f => ({ ...f, employee_id: e.target.value }))}>
                    <option value="">Seleccionar...</option>
                    {employees.map(e => <option key={e.id} value={e.id}>{e.full_name}</option>)}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Nombre del Horario</label>
                <input className="input" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-500 mb-2">Días Activos</label>
                <div className="flex gap-2">
                  {DAYS.map(d => (
                    <button key={d.key} type="button" onClick={() => toggleDay(d.key)}
                      className={`w-9 h-9 rounded-xl text-sm font-bold transition-all ${
                        form[d.key] ? 'bg-brand-500 text-white' : 'bg-slate-100 text-slate-400'
                      }`}>
                      {d.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <TimeField label="Hora Entrada" name="entry_time" />
                <TimeField label="Hora Salida" name="exit_time" />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Tolerancia (minutos)</label>
                <input type="number" className="input" value={form.tolerance_minutes} min={0} max={60}
                  onChange={e => setForm(f => ({ ...f, tolerance_minutes: Number(e.target.value) }))} />
              </div>

              {/* Descanso */}
              <div className="border-t pt-4">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                  <Coffee size={12} /> Descansos (opcional)
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <TimeField label="Inicio Descanso" name="break_start" />
                  <TimeField label="Fin Descanso" name="break_end" />
                </div>
                <div className="grid grid-cols-2 gap-3 mt-3">
                  <TimeField label="Inicio Almuerzo" name="lunch_start" />
                  <TimeField label="Fin Almuerzo" name="lunch_end" />
                </div>
              </div>

              {error && <p className="text-red-500 text-sm">{error}</p>}
              {successMsg && <p className="text-emerald-600 text-sm font-medium">{successMsg}</p>}
            </div>
            <div className="flex gap-3 px-6 py-4 border-t justify-end sticky bottom-0 bg-white">
              <button onClick={() => setShowModal(false)} className="btn-secondary">Cancelar</button>
              <button onClick={save} disabled={saving} className="btn-primary">
                {saving ? 'Guardando...' : applyAll ? 'Aplicar a todos' : 'Guardar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
