import { useState } from 'react'
import { getAttendanceReport, downloadAttendanceExcel, getEmployees } from '../services/api'
import { useEffect } from 'react'
import { format } from 'date-fns'
import { Download, Search, BarChart2 } from 'lucide-react'

export default function Reports() {
  const [employees, setEmployees] = useState([])
  const [filters, setFilters] = useState({
    date_from: format(new Date(new Date().setDate(1)), 'yyyy-MM-dd'),
    date_to: format(new Date(), 'yyyy-MM-dd'),
    employee_id: '',
  })
  const [records, setRecords] = useState(null)
  const [loading, setLoading] = useState(false)
  const [downloading, setDownloading] = useState(false)

  useEffect(() => { getEmployees().then(setEmployees) }, [])

  const search = async () => {
    setLoading(true)
    try {
      const params = { date_from: filters.date_from, date_to: filters.date_to }
      if (filters.employee_id) params.employee_id = filters.employee_id
      const data = await getAttendanceReport(params)
      setRecords(data)
    } finally { setLoading(false) }
  }

  const download = async () => {
    setDownloading(true)
    try {
      const params = { date_from: filters.date_from, date_to: filters.date_to }
      if (filters.employee_id) params.employee_id = filters.employee_id
      const blob = await downloadAttendanceExcel(params)
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `asistencia_${filters.date_from}_${filters.date_to}.xlsx`
      a.click()
      URL.revokeObjectURL(url)
    } finally { setDownloading(false) }
  }

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-slate-800">Reportes</h1>

      <div className="card">
        <h2 className="font-semibold text-slate-700 mb-4 flex items-center gap-2">
          <BarChart2 size={18} className="text-brand-500" /> Reporte de Asistencia
        </h2>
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
          <div className="flex items-end gap-2">
            <button onClick={search} className="btn-primary flex-1 flex items-center justify-center gap-1.5">
              <Search size={15} /> Generar
            </button>
            <button onClick={download} disabled={downloading} className="btn-secondary flex items-center gap-1.5 px-3">
              <Download size={15} />
            </button>
          </div>
        </div>
      </div>

      {records && (
        <div className="card p-0 overflow-hidden">
          <div className="px-6 py-4 border-b">
            <span className="text-sm text-slate-500">{records.total} registros · {filters.date_from} al {filters.date_to}</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50">
                <tr className="text-left text-xs text-slate-500 uppercase tracking-wider">
                  {records.records[0] && Object.keys(records.records[0]).map(k => (
                    <th key={k} className="px-6 py-3 font-medium">{k}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {records.records.slice(0, 200).map((r, i) => (
                  <tr key={i} className="hover:bg-slate-50">
                    {Object.values(r).map((v, j) => (
                      <td key={j} className="px-6 py-2.5 text-slate-600 whitespace-nowrap">{v}</td>
                    ))}
                  </tr>
                ))}
                {records.records.length > 200 && (
                  <tr><td colSpan={99} className="px-6 py-3 text-center text-slate-400 text-xs">
                    Mostrando 200 de {records.total} — Descarga el Excel para ver todos
                  </td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {loading && <p className="text-center text-slate-400">Generando reporte...</p>}
    </div>
  )
}
