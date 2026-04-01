import { useEffect, useState } from 'react'
import { getAttendance, getEmployees } from '../services/api'
import { format } from 'date-fns'
import { Search, Filter, LogIn, LogOut, ChevronLeft, ChevronRight } from 'lucide-react'

export default function Attendance() {
  const [records, setRecords] = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [employees, setEmployees] = useState([])
  const [filters, setFilters] = useState({
    employee_id: '', date_from: format(new Date(), 'yyyy-MM-dd'), date_to: format(new Date(), 'yyyy-MM-dd')
  })
  const [loading, setLoading] = useState(false)
  const PER_PAGE = 50

  useEffect(() => { getEmployees().then(setEmployees) }, [])

  const load = async (p = 1) => {
    setLoading(true)
    try {
      const params = { page: p, per_page: PER_PAGE }
      if (filters.employee_id) params.employee_id = filters.employee_id
      if (filters.date_from) params.date_from = filters.date_from + 'T00:00:00'
      if (filters.date_to) params.date_to = filters.date_to + 'T23:59:59'
      const data = await getAttendance(params)
      setRecords(data.items)
      setTotal(data.total)
      setPage(p)
    } finally { setLoading(false) }
  }

  useEffect(() => { load(1) }, [])

  const totalPages = Math.ceil(total / PER_PAGE)

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-slate-800">Registros de Asistencia</h1>

      {/* Filters */}
      <div className="card">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Empleado</label>
            <select className="input" value={filters.employee_id}
              onChange={e => setFilters(f => ({ ...f, employee_id: e.target.value }))}>
              <option value="">Todos</option>
              {employees.map(e => <option key={e.id} value={e.id}>{e.full_name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Desde</label>
            <input type="date" className="input" value={filters.date_from}
              onChange={e => setFilters(f => ({ ...f, date_from: e.target.value }))} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Hasta</label>
            <input type="date" className="input" value={filters.date_to}
              onChange={e => setFilters(f => ({ ...f, date_to: e.target.value }))} />
          </div>
          <div className="flex items-end">
            <button onClick={() => load(1)} className="btn-primary w-full flex items-center justify-center gap-2">
              <Search size={16} /> Buscar
            </button>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="card p-0 overflow-hidden">
        <div className="px-6 py-4 border-b flex items-center justify-between">
          <span className="text-sm text-slate-500">{total} registros encontrados</span>
          {loading && <span className="text-xs text-brand-500 animate-pulse">Cargando...</span>}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50">
              <tr className="text-left text-xs text-slate-500 uppercase tracking-wider">
                <th className="px-6 py-3 font-medium">Empleado</th>
                <th className="px-6 py-3 font-medium">No.</th>
                <th className="px-6 py-3 font-medium">Departamento</th>
                <th className="px-6 py-3 font-medium">Fecha y Hora</th>
                <th className="px-6 py-3 font-medium">Tipo</th>
                <th className="px-6 py-3 font-medium">Dispositivo</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {records.map(r => (
                <tr key={r.id} className="hover:bg-slate-50 transition-colors">
                  <td className="px-6 py-3 font-medium text-slate-800">{r.employee_name}</td>
                  <td className="px-6 py-3 text-slate-400 font-mono text-xs">{r.employee_workno}</td>
                  <td className="px-6 py-3 text-slate-500">{r.department || '—'}</td>
                  <td className="px-6 py-3 font-mono text-slate-600">
                    {format(new Date(r.checktime), 'dd/MM/yyyy HH:mm:ss')}
                  </td>
                  <td className="px-6 py-3">
                    {r.is_entry
                      ? <span className="badge-green"><LogIn size={11} />{r.checktype_label}</span>
                      : <span className="badge-blue"><LogOut size={11} />{r.checktype_label}</span>
                    }
                  </td>
                  <td className="px-6 py-3 text-slate-400 text-xs">{r.device_name || '—'}</td>
                </tr>
              ))}
              {records.length === 0 && !loading && (
                <tr><td colSpan={6} className="px-6 py-12 text-center text-slate-400">Sin registros</td></tr>
              )}
            </tbody>
          </table>
        </div>
        {/* Pagination */}
        {totalPages > 1 && (
          <div className="px-6 py-4 border-t flex items-center justify-between text-sm">
            <span className="text-slate-500">Página {page} de {totalPages}</span>
            <div className="flex gap-2">
              <button disabled={page <= 1} onClick={() => load(page - 1)}
                className="btn-secondary px-3 py-1.5 disabled:opacity-40">
                <ChevronLeft size={16} />
              </button>
              <button disabled={page >= totalPages} onClick={() => load(page + 1)}
                className="btn-secondary px-3 py-1.5 disabled:opacity-40">
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
