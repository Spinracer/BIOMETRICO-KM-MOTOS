import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../../store/AuthContext'
import { useState } from 'react'
import {
  Fingerprint, LayoutDashboard, Users, ClipboardList,
  Calendar, Bell, BarChart2, LogOut, UserCog,
  RefreshCw, Menu, X, Wifi, WifiOff
} from 'lucide-react'
import { triggerSync, getSyncStatus } from '../../services/api'

const NAV = [
  { to: '/', icon: LayoutDashboard, label: 'Dashboard', end: true },
  { to: '/attendance', icon: ClipboardList, label: 'Asistencia' },
  { to: '/employees', icon: Users, label: 'Empleados' },
  { to: '/schedules', icon: Calendar, label: 'Horarios' },
  { to: '/alerts', icon: Bell, label: 'Alertas' },
  { to: '/reports', icon: BarChart2, label: 'Reportes' },
  { to: '/settings', icon: UserCog, label: 'Configuración', adminOnly: true },
  { to: '/users', icon: UserCog, label: 'Usuarios', adminOnly: true },
]

export default function Layout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [syncMsg, setSyncMsg] = useState(null)
  const [connected, setConnected] = useState(null)

  const handleSync = async () => {
    setSyncing(true)
    setSyncMsg(null)
    try {
      const status = await getSyncStatus()
      setConnected(status.connected)
      if (!status.connected) {
        setSyncMsg({ type: 'error', text: 'Sin conexión a CrossChex Cloud. Verifica tu API Key.' })
        return
      }
      const res = await triggerSync(1)
      setSyncMsg({ type: 'ok', text: `✓ +${res.new_records} registros, +${res.new_employees} empleados` })
    } catch {
      setSyncMsg({ type: 'error', text: 'Error al sincronizar' })
    } finally {
      setSyncing(false)
      setTimeout(() => setSyncMsg(null), 4000)
    }
  }

  const handleLogout = () => { logout(); navigate('/login') }

  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden">
      {/* Sidebar */}
      <aside className={`
        fixed inset-y-0 left-0 z-40 w-64 bg-slate-900 flex flex-col transition-transform duration-300
        ${open ? 'translate-x-0' : '-translate-x-full'}
        lg:translate-x-0 lg:static lg:flex
      `}>
        {/* Brand */}
        <div className="flex items-center gap-3 px-5 py-5 border-b border-white/10">
          <div className="w-9 h-9 bg-brand-500 rounded-xl flex items-center justify-center flex-shrink-0">
            <Fingerprint size={20} className="text-white" />
          </div>
          <div>
            <div className="text-white font-semibold text-sm leading-tight">Control Asistencia</div>
            <div className="text-slate-400 text-xs">CrossChex Cloud</div>
          </div>
          <button className="ml-auto lg:hidden text-slate-400" onClick={() => setOpen(false)}>
            <X size={20} />
          </button>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto">
          {NAV.filter(({ adminOnly }) => !adminOnly || user?.is_admin).map(({ to, icon: Icon, label, end }) => (
            <NavLink key={to} to={to} end={end}
              onClick={() => setOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all
                ${isActive
                  ? 'bg-brand-500 text-white shadow-md shadow-brand-500/30'
                  : 'text-slate-400 hover:text-white hover:bg-white/10'}`
              }>
              <Icon size={18} />
              {label}
            </NavLink>
          ))}
        </nav>

        {/* Sync button */}
        <div className="px-3 py-3 border-t border-white/10 space-y-2">
          {syncMsg && (
            <div className={`text-xs px-3 py-2 rounded-lg ${syncMsg.type === 'ok' ? 'bg-emerald-900/50 text-emerald-300' : 'bg-red-900/50 text-red-300'}`}>
              {syncMsg.text}
            </div>
          )}
          <button onClick={handleSync} disabled={syncing}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium text-slate-400 hover:text-white hover:bg-white/10 transition-all disabled:opacity-50">
            <RefreshCw size={16} className={syncing ? 'animate-spin' : ''} />
            {syncing ? 'Sincronizando...' : 'Sincronizar ahora'}
            {connected === true && <Wifi size={12} className="ml-auto text-emerald-400" />}
            {connected === false && <WifiOff size={12} className="ml-auto text-red-400" />}
          </button>
        </div>

        {/* User */}
        <div className="px-3 py-3 border-t border-white/10">
          <div className="flex items-center gap-3 px-3 py-2">
            <div className="w-8 h-8 rounded-full bg-brand-600 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
              {(user?.full_name || user?.username || 'U')[0].toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-white text-sm font-medium truncate">{user?.full_name || user?.username}</div>
              <div className="text-slate-400 text-xs">{user?.is_admin ? 'Administrador' : 'Operador'}</div>
            </div>
            <button onClick={handleLogout} className="text-slate-400 hover:text-red-400 transition-colors">
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>

      {/* Overlay mobile */}
      {open && <div className="fixed inset-0 bg-black/50 z-30 lg:hidden" onClick={() => setOpen(false)} />}

      {/* Main */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Topbar mobile */}
        <header className="lg:hidden flex items-center px-4 py-3 bg-white border-b">
          <button onClick={() => setOpen(true)} className="text-slate-600">
            <Menu size={22} />
          </button>
          <span className="ml-3 font-semibold text-slate-800">Control de Asistencia</span>
        </header>
        <main className="flex-1 overflow-y-auto p-4 lg:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
