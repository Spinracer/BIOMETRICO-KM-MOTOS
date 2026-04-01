import { useEffect, useState } from 'react'
import { getUsers, createUser, updateUser, deleteUser } from '../services/api'
import { Plus, Pencil, X, ShieldCheck, ShieldOff, UserX } from 'lucide-react'

const EMPTY = { username: '', full_name: '', password: '', is_admin: false }

export default function Users() {
  const [users, setUsers] = useState([])
  const [showModal, setShowModal] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(EMPTY)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const load = async () => setUsers(await getUsers())
  useEffect(() => { load() }, [])

  const openCreate = () => { setEditing(null); setForm(EMPTY); setError(''); setShowModal(true) }
  const openEdit = (u) => {
    setEditing(u)
    setForm({ username: u.username, full_name: u.full_name, password: '', is_admin: u.is_admin })
    setError(''); setShowModal(true)
  }

  const save = async () => {
    if (!editing && !form.password) return setError('La contraseña es requerida')
    setSaving(true); setError('')
    try {
      if (editing) {
        const payload = { full_name: form.full_name, is_admin: form.is_admin }
        if (form.password) payload.password = form.password
        await updateUser(editing.id, payload)
      } else {
        await createUser(form)
      }
      setShowModal(false); load()
    } catch (e) { setError(e.response?.data?.detail || 'Error al guardar') }
    finally { setSaving(false) }
  }

  const deactivate = async (u) => {
    if (!confirm(`¿Desactivar al usuario "${u.username}"?`)) return
    await deleteUser(u.id); load()
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Usuarios del Sistema</h1>
          <p className="text-sm text-slate-400 mt-0.5">Gestiona quién puede acceder a la aplicación</p>
        </div>
        <button onClick={openCreate} className="btn-primary flex items-center gap-2">
          <Plus size={16} /> Nuevo Usuario
        </button>
      </div>

      <div className="card p-0 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50">
            <tr className="text-left text-xs text-slate-500 uppercase tracking-wider">
              <th className="px-6 py-3 font-medium">Usuario</th>
              <th className="px-6 py-3 font-medium">Nombre</th>
              <th className="px-6 py-3 font-medium">Rol</th>
              <th className="px-6 py-3 font-medium">Estado</th>
              <th className="px-6 py-3 font-medium">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            {users.map(u => (
              <tr key={u.id} className={`hover:bg-slate-50 transition-colors ${!u.active ? 'opacity-50' : ''}`}>
                <td className="px-6 py-3 font-mono text-sm text-slate-700">{u.username}</td>
                <td className="px-6 py-3 text-slate-800">{u.full_name || '—'}</td>
                <td className="px-6 py-3">
                  {u.is_admin
                    ? <span className="flex items-center gap-1 text-xs font-medium text-brand-600 bg-brand-50 px-2.5 py-1 rounded-full w-fit">
                        <ShieldCheck size={12} /> Administrador
                      </span>
                    : <span className="flex items-center gap-1 text-xs font-medium text-slate-500 bg-slate-100 px-2.5 py-1 rounded-full w-fit">
                        <ShieldOff size={12} /> Operador
                      </span>
                  }
                </td>
                <td className="px-6 py-3">
                  {u.active ? <span className="badge-green">Activo</span> : <span className="badge-red">Inactivo</span>}
                </td>
                <td className="px-6 py-3">
                  <div className="flex items-center gap-2">
                    <button onClick={() => openEdit(u)} className="text-slate-400 hover:text-brand-500 transition-colors"><Pencil size={15} /></button>
                    {u.active && (
                      <button onClick={() => deactivate(u)} className="text-slate-400 hover:text-red-500 transition-colors" title="Desactivar">
                        <UserX size={15} />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {users.length === 0 && (
              <tr><td colSpan={5} className="px-6 py-12 text-center text-slate-400">Sin usuarios</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md">
            <div className="flex items-center justify-between px-6 py-4 border-b">
              <h2 className="font-semibold text-slate-800">{editing ? 'Editar Usuario' : 'Nuevo Usuario'}</h2>
              <button onClick={() => setShowModal(false)}><X size={20} className="text-slate-400" /></button>
            </div>
            <div className="p-6 space-y-4">
              {!editing && (
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">Nombre de usuario</label>
                  <input className="input" value={form.username} onChange={e => setForm(f => ({ ...f, username: e.target.value }))} />
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Nombre completo</label>
                <input className="input" value={form.full_name} onChange={e => setForm(f => ({ ...f, full_name: e.target.value }))} />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">
                  {editing ? 'Nueva contraseña (dejar vacío para no cambiar)' : 'Contraseña'}
                </label>
                <input type="password" className="input" value={form.password}
                  onChange={e => setForm(f => ({ ...f, password: e.target.value }))} />
              </div>
              <div
                onClick={() => setForm(f => ({ ...f, is_admin: !f.is_admin }))}
                className={`flex items-center gap-3 p-3 rounded-xl cursor-pointer border-2 transition-all ${
                  form.is_admin ? 'border-brand-500 bg-brand-50' : 'border-slate-200 hover:border-slate-300'
                }`}>
                <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${
                  form.is_admin ? 'border-brand-500 bg-brand-500' : 'border-slate-300'
                }`}>
                  {form.is_admin && <div className="w-2 h-2 rounded-full bg-white" />}
                </div>
                <div>
                  <div className="flex items-center gap-1.5 text-sm font-medium text-slate-700">
                    <ShieldCheck size={14} /> Administrador
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5">Puede crear empleados, horarios y gestionar usuarios</p>
                </div>
              </div>
              {error && <p className="text-red-500 text-sm">{error}</p>}
            </div>
            <div className="flex gap-3 px-6 py-4 border-t justify-end">
              <button onClick={() => setShowModal(false)} className="btn-secondary">Cancelar</button>
              <button onClick={save} disabled={saving} className="btn-primary">{saving ? 'Guardando...' : 'Guardar'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
