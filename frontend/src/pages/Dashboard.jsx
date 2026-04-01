import { useEffect, useState } from 'react'
import { getDashboardStats, getDailySummary, getDashboardAnalytics } from '../services/api'
import { Users, CheckCircle2, XCircle, Bell, Clock, RefreshCw, Trophy, TrendingUp } from 'lucide-react'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  LineChart, Line, Legend,
} from 'recharts'

const StatCard = ({ icon: Icon, label, value, color, sub }) => (
  <div className="card flex items-start gap-4">
    <div className={`w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0 ${color}`}>
      <Icon size={22} className="text-white" />
    </div>
    <div>
      <p className="text-slate-500 text-sm">{label}</p>
      <p className="text-3xl font-bold text-slate-800 leading-none mt-0.5">{value ?? '—'}</p>
      {sub && <p className="text-xs text-slate-400 mt-1">{sub}</p>}
    </div>
  </div>
)

const ChartCard = ({ title, icon: Icon, children, className = '' }) => (
  <div className={`card space-y-4 ${className}`}>
    <h2 className="font-semibold text-slate-700 flex items-center gap-2">
      <Icon size={18} className="text-brand-500" />
      {title}
    </h2>
    {children}
  </div>
)

const COLORS = { late: '#f59e0b', absent: '#ef4444', early_exit: '#3b82f6' }

export default function Dashboard() {
  const [stats, setStats] = useState(null)
  const [summary, setSummary] = useState(null)
  const [analytics, setAnalytics] = useState(null)
  const [loading, setLoading] = useState(true)
  const today = format(new Date(), "EEEE d 'de' MMMM yyyy", { locale: es })

  const load = async () => {
    setLoading(true)
    try {
      const [s, d, a] = await Promise.all([getDashboardStats(), getDailySummary(), getDashboardAnalytics(30)])
      setStats(s)
      setSummary(d)
      setAnalytics(a)
    } catch (e) { console.error(e) }
    finally { setLoading(false) }
  }

  useEffect(() => { load() }, [])

  const noAnalytics = !analytics || (
    analytics.dept_punctuality.length === 0 &&
    analytics.top_absences.length === 0 &&
    analytics.incidents_by_day.length === 0
  )

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Dashboard</h1>
          <p className="text-slate-500 text-sm capitalize">{today}</p>
        </div>
        <button onClick={load} className="btn-secondary flex items-center gap-2 text-sm">
          <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
          Actualizar
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard icon={Users} label="Total Empleados" value={stats?.total_employees} color="bg-brand-500" />
        <StatCard icon={CheckCircle2} label="Presentes Hoy" value={stats?.present_today} color="bg-emerald-500" sub={`de ${stats?.total_employees ?? '?'} activos`} />
        <StatCard icon={XCircle} label="Ausentes Hoy" value={stats?.absent_today} color="bg-red-400" />
        <StatCard icon={Bell} label="Alertas Pendientes" value={stats?.pending_alerts} color="bg-amber-500" />
      </div>

      {/* Analytics charts */}
      {!noAnalytics && (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">

            {/* Departamento más puntual */}
            {analytics.dept_punctuality.length > 0 && (
              <ChartCard title="Puntualidad por Departamento" icon={Trophy}>
                <p className="text-xs text-slate-400 -mt-2">Últimos 30 días — menor incidencia = más puntual</p>
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={analytics.dept_punctuality} layout="vertical" margin={{ left: 8, right: 16 }}>
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                    <XAxis type="number" tick={{ fontSize: 11 }} allowDecimals={false} />
                    <YAxis type="category" dataKey="dept" tick={{ fontSize: 11 }} width={90} />
                    <Tooltip
                      formatter={(v, name) => [v, name === 'late' ? 'Tardanzas' : name === 'absent' ? 'Ausencias' : 'Salidas tempranas']}
                      contentStyle={{ fontSize: 12 }}
                    />
                    <Legend formatter={name => name === 'late' ? 'Tardanzas' : name === 'absent' ? 'Ausencias' : 'Salidas temp.'} wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="late" stackId="a" fill={COLORS.late} radius={[0, 0, 0, 0]} />
                    <Bar dataKey="absent" stackId="a" fill={COLORS.absent} />
                    <Bar dataKey="early_exit" stackId="a" fill={COLORS.early_exit} radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </ChartCard>
            )}

            {/* Empleado más puntual */}
            {analytics.top_punctual.length > 0 && (
              <ChartCard title="Empleados Más Puntuales" icon={Trophy}>
                <p className="text-xs text-slate-400 -mt-2">Últimos 30 días — menor número de incidencias</p>
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={analytics.top_punctual} layout="vertical" margin={{ left: 8, right: 16 }}>
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                    <XAxis type="number" tick={{ fontSize: 11 }} allowDecimals={false} />
                    <YAxis type="category" dataKey="name" tick={{ fontSize: 11 }} width={110} />
                    <Tooltip contentStyle={{ fontSize: 12 }} formatter={v => [v, 'Incidencias']} />
                    <Bar dataKey="total" fill="#10b981" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </ChartCard>
            )}

            {/* Mayores faltas */}
            {analytics.top_absences.length > 0 && (
              <ChartCard title="Empleados con Más Faltas" icon={XCircle}>
                <p className="text-xs text-slate-400 -mt-2">Últimos 30 días</p>
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={analytics.top_absences} layout="vertical" margin={{ left: 8, right: 16 }}>
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                    <XAxis type="number" tick={{ fontSize: 11 }} allowDecimals={false} />
                    <YAxis type="category" dataKey="name" tick={{ fontSize: 11 }} width={110} />
                    <Tooltip
                      contentStyle={{ fontSize: 12 }}
                      formatter={(v, name) => [v, name === 'absent' ? 'Ausencias' : name === 'late' ? 'Tardanzas' : 'Salidas temp.']}
                    />
                    <Legend formatter={name => name === 'absent' ? 'Ausencias' : name === 'late' ? 'Tardanzas' : 'Salidas temp.'} wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="absent" stackId="a" fill={COLORS.absent} />
                    <Bar dataKey="late" stackId="a" fill={COLORS.late} />
                    <Bar dataKey="early_exit" stackId="a" fill={COLORS.early_exit} radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </ChartCard>
            )}

            {/* Días con más incidencia */}
            {analytics.incidents_by_day.length > 0 && (
              <ChartCard title="Incidencias por Día" icon={TrendingUp}>
                <p className="text-xs text-slate-400 -mt-2">Últimos 30 días</p>
                <ResponsiveContainer width="100%" height={220}>
                  <LineChart data={analytics.incidents_by_day} margin={{ left: 0, right: 16 }}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" tick={{ fontSize: 10 }}
                      tickFormatter={d => format(new Date(d + 'T00:00:00'), 'dd/MM')} />
                    <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                    <Tooltip
                      labelFormatter={d => format(new Date(d + 'T00:00:00'), "d 'de' MMM", { locale: es })}
                      formatter={v => [v, 'Incidencias']}
                      contentStyle={{ fontSize: 12 }}
                    />
                    <Line type="monotone" dataKey="incidents" stroke="#6366f1" strokeWidth={2} dot={{ r: 3 }} activeDot={{ r: 5 }} />
                  </LineChart>
                </ResponsiveContainer>
              </ChartCard>
            )}
          </div>
        </>
      )}

      {noAnalytics && !loading && (
        <div className="card text-center text-slate-400 py-8 text-sm">
          Las gráficas aparecerán cuando haya datos de alertas registrados.
        </div>
      )}

      {/* Resumen del día */}
      <div className="card">
        <h2 className="font-semibold text-slate-700 mb-4 flex items-center gap-2">
          <Clock size={18} className="text-brand-500" />
          Actividad de Hoy
        </h2>
        {loading ? (
          <div className="text-center py-8 text-slate-400 text-sm">Cargando...</div>
        ) : summary?.employees?.length === 0 ? (
          <div className="text-center py-8 text-slate-400 text-sm">No hay registros biométricos para hoy</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-slate-500 text-xs uppercase tracking-wider">
                  <th className="pb-3 font-medium">Empleado</th>
                  <th className="pb-3 font-medium">Departamento</th>
                  <th className="pb-3 font-medium">Primera Entrada</th>
                  <th className="pb-3 font-medium">Última Salida</th>
                  <th className="pb-3 font-medium">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {summary?.employees?.map(emp => (
                  <tr key={emp.employee_id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3 font-medium text-slate-800">{emp.employee_name}</td>
                    <td className="py-3 text-slate-500">{emp.department || '—'}</td>
                    <td className="py-3 font-mono text-sm text-slate-600">
                      {emp.first_entry ? format(new Date(emp.first_entry), 'HH:mm') : '—'}
                    </td>
                    <td className="py-3 font-mono text-sm text-slate-600">
                      {emp.last_exit ? format(new Date(emp.last_exit), 'HH:mm') : '—'}
                    </td>
                    <td className="py-3">
                      {emp.status === 'present'
                        ? <span className="badge-green"><span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />Presente</span>
                        : <span className="badge-red"><span className="w-1.5 h-1.5 rounded-full bg-red-500" />Ausente</span>
                      }
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
