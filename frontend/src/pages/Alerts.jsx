import { useEffect, useState } from 'react'
import { getAlerts, resolveAlert } from '../services/api'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { AlertTriangle, Clock, UserX, CheckCircle2 } from 'lucide-react'

const TYPE_META = {
  late:       { label: 'Tardanza',  icon: Clock,          cls: 'badge-yellow' },
  absent:     { label: 'Ausencia',  icon: UserX,          cls: 'badge-red'    },
  early_exit: { label: 'Salida Temprana', icon: AlertTriangle, cls: 'badge-blue' },
}

export default function Alerts() {
  const [alerts, setAlerts] = useState([])
  const [filter, setFilter] = useState({ resolved: false, alert_type: '' })
  const [loading, setLoading] = useState(false)

  const load = async () => {
    setLoading(true)
    try {
      const params = { resolved: filter.resolved }
      if (filter.alert_type) params.alert_type = filter.alert_type
      setAlerts(await getAlerts(params))
    } finally { setLoading(false) }
  }

  useEffect(() => { load() }, [filter])

  const resolve = async (id) => {
    await resolveAlert(id)
    load()
  }

  const pending = alerts.filter(a => !a.resolved).length

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Alertas</h1>
          {pending > 0 && !filter.resolved && (
            <p className="text-sm text-amber-600 font-medium">{pending} alerta{pending !== 1 ? 's' : ''} pendiente{pending !== 1 ? 's' : ''}</p>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="card">
        <div className="flex flex-wrap gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Estado</label>
            <select className="input w-40"
              value={String(filter.resolved)}
              onChange={e => setFilter(f => ({ ...f, resolved: e.target.value === 'true' }))}>
              <option value="false">Pendientes</option>
              <option value="true">Resueltas</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Tipo</label>
            <select className="input w-44"
              value={filter.alert_type}
              onChange={e => setFilter(f => ({ ...f, alert_type: e.target.value }))}>
              <option value="">Todos</option>
              <option value="late">Tardanza</option>
              <option value="absent">Ausencia</option>
              <option value="early_exit">Salida temprana</option>
            </select>
          </div>
        </div>
      </div>

      {/* Alerts list */}
      <div className="space-y-3">
        {loading && <p className="text-center text-slate-400 py-8">Cargando...</p>}
        {!loading && alerts.length === 0 && (
          <div className="card text-center text-slate-400 py-12">
            <CheckCircle2 size={40} className="mx-auto mb-3 text-emerald-300" />
            No hay alertas {filter.resolved ? 'resueltas' : 'pendientes'}
          </div>
        )}
        {alerts.map(a => {
          const meta = TYPE_META[a.alert_type] || { label: a.alert_type, icon: AlertTriangle, cls: 'badge-yellow' }
          const Icon = meta.icon
          return (
            <div key={a.id} className={`card flex items-center gap-4 ${a.resolved ? 'opacity-60' : ''}`}>
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0
                ${a.alert_type === 'late' ? 'bg-amber-50' : a.alert_type === 'absent' ? 'bg-red-50' : 'bg-blue-50'}`}>
                <Icon size={18} className={a.alert_type === 'late' ? 'text-amber-600' : a.alert_type === 'absent' ? 'text-red-600' : 'text-blue-600'} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-semibold text-slate-800">{a.employee_name}</span>
                  <span className={meta.cls}>{meta.label}</span>
                  {a.resolved && <span className="badge-green">Resuelta</span>}
                </div>
                <p className="text-sm text-slate-500 mt-0.5">{a.message}</p>
                <p className="text-xs text-slate-400 mt-0.5">
                  {format(new Date(a.date), "EEEE d 'de' MMMM yyyy", { locale: es })} · {a.department}
                </p>
              </div>
              {!a.resolved && (
                <button onClick={() => resolve(a.id)}
                  className="flex-shrink-0 btn-secondary text-xs flex items-center gap-1.5">
                  <CheckCircle2 size={14} /> Resolver
                </button>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
