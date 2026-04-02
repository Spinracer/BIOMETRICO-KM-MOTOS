import { useEffect, useState } from 'react'
import { getConfig, updateConfig } from '../services/api'

export default function Config() {
  const [config, setConfig] = useState(null)
  const [form, setForm] = useState({
    CROSSCHEX_API_URL: '',
    CROSSCHEX_API_KEY: '',
    CROSSCHEX_API_SECRET: '',
    SYNC_INTERVAL_MINUTES: '',
    LATE_TOLERANCE_MINUTES: '',
    FRONTEND_URL: '',
  })
  const [msg, setMsg] = useState(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    const load = async () => {
      try {
        const cfg = await getConfig()
        setConfig(cfg)
        setForm({
          CROSSCHEX_API_URL: cfg.CROSSCHEX_API_URL || '',
          CROSSCHEX_API_KEY: cfg.CROSSCHEX_API_KEY || '',
          CROSSCHEX_API_SECRET: cfg.CROSSCHEX_API_SECRET || '',
          SYNC_INTERVAL_MINUTES: cfg.SYNC_INTERVAL_MINUTES ? String(cfg.SYNC_INTERVAL_MINUTES) : '',
          LATE_TOLERANCE_MINUTES: cfg.LATE_TOLERANCE_MINUTES ? String(cfg.LATE_TOLERANCE_MINUTES) : '',
          FRONTEND_URL: cfg.FRONTEND_URL || '',
        })
      } catch (e) {
        setMsg({ type: 'error', text: 'No se pudo cargar la configuración.' })
      }
    }
    load()
  }, [])

  const handleChange = (e) => {
    const { name, value } = e.target
    setForm(f => ({ ...f, [name]: value }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    setMsg(null)
    try {
      for (const key of ['CROSSCHEX_API_URL', 'CROSSCHEX_API_KEY', 'CROSSCHEX_API_SECRET', 'SYNC_INTERVAL_MINUTES', 'LATE_TOLERANCE_MINUTES', 'FRONTEND_URL']) {
        await updateConfig(key, form[key])
      }
      setMsg({ type: 'ok', text: 'Configuración actualizada correctamente.' })
      setConfig({ ...config, ...form })
    } catch (error) {
      setMsg({ type: 'error', text: 'Error actualizando configuración.' })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="bg-white p-6 rounded-xl shadow-lg">
      <h1 className="text-xl font-semibold mb-4">Configuración del sistema</h1>
      <p className="text-sm text-slate-500 mb-4">Actualiza los parámetros de CrossChex y sincronización.</p>
      {msg && (
        <div className={`mb-4 px-4 py-2 text-sm rounded ${msg.type === 'ok' ? 'bg-emerald-200 text-emerald-900' : 'bg-red-200 text-red-900'}`}>
          {msg.text}
        </div>
      )}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-slate-700">CrossChex API URL</label>
          <input name="CROSSCHEX_API_URL" value={form.CROSSCHEX_API_URL} onChange={handleChange} className="mt-1 w-full border rounded px-3 py-2" placeholder="https://api.us.crosschexcloud.com/" />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700">CrossChex API Key</label>
          <input name="CROSSCHEX_API_KEY" value={form.CROSSCHEX_API_KEY} onChange={handleChange} className="mt-1 w-full border rounded px-3 py-2" placeholder="Clave API" />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700">CrossChex API Secret</label>
          <input name="CROSSCHEX_API_SECRET" value={form.CROSSCHEX_API_SECRET} onChange={handleChange} className="mt-1 w-full border rounded px-3 py-2" placeholder="Secreto API" />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700">Sync interval (min)</label>
            <input name="SYNC_INTERVAL_MINUTES" value={form.SYNC_INTERVAL_MINUTES} onChange={handleChange} className="mt-1 w-full border rounded px-3 py-2" type="number" min="1" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">Tolerance (min)</label>
            <input name="LATE_TOLERANCE_MINUTES" value={form.LATE_TOLERANCE_MINUTES} onChange={handleChange} className="mt-1 w-full border rounded px-3 py-2" type="number" min="0" />
          </div>
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700">Frontend URL</label>
          <input name="FRONTEND_URL" value={form.FRONTEND_URL} onChange={handleChange} className="mt-1 w-full border rounded px-3 py-2" placeholder="http://localhost:7810" />
        </div>
        <button type="submit" disabled={loading} className="btn-primary px-4 py-2 rounded text-white">
          {loading ? 'Guardando...' : 'Guardar configuración'}
        </button>
      </form>
    </div>
  )
}
