import { useEffect, useRef, useState } from 'react'
import { getEmployees, getDepartments, createEmployee, updateEmployee, updateEmployeePhoto } from '../services/api'
import { Plus, Pencil, Search, X, UserCheck, UserX, Camera, Check } from 'lucide-react'

const EMPTY = { workno: '', first_name: '', last_name: '', department: 'General', position: '', email: '', phone: '' }

function WebcamCapture({ onCapture, onClose }) {
  const videoRef = useRef(null)
  const canvasRef = useRef(null)
  const [streaming, setStreaming] = useState(false)
  const [captured, setCaptured] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: 320, height: 240 } })
      .then(stream => {
        videoRef.current.srcObject = stream
        videoRef.current.play()
        setStreaming(true)
      })
      .catch(() => setError('No se pudo acceder a la cámara. Verifica los permisos del navegador.'))
    return () => {
      videoRef.current?.srcObject?.getTracks().forEach(t => t.stop())
    }
  }, [])

  const capture = () => {
    const canvas = canvasRef.current
    const video = videoRef.current
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    canvas.getContext('2d').drawImage(video, 0, 0)
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85)
    setCaptured(dataUrl)
    video.srcObject?.getTracks().forEach(t => t.stop())
  }

  const retake = () => {
    setCaptured(null)
    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: 320, height: 240 } })
      .then(stream => { videoRef.current.srcObject = stream; videoRef.current.play() })
  }

  return (
    <div className="fixed inset-0 bg-black/70 z-[60] flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm">
        <div className="flex items-center justify-between px-5 py-4 border-b">
          <h3 className="font-semibold text-slate-800 flex items-center gap-2"><Camera size={18} /> Captura Facial</h3>
          <button onClick={onClose}><X size={20} className="text-slate-400" /></button>
        </div>
        <div className="p-5 space-y-4">
          {error ? (
            <p className="text-red-500 text-sm text-center py-4">{error}</p>
          ) : (
            <div className="relative rounded-xl overflow-hidden bg-slate-900 aspect-[4/3]">
              <video ref={videoRef} className={`w-full h-full object-cover ${captured ? 'hidden' : ''}`} muted playsInline />
              {captured && <img src={captured} alt="Captura" className="w-full h-full object-cover" />}
              <canvas ref={canvasRef} className="hidden" />
              {!captured && streaming && (
                <div className="absolute inset-0 flex items-end justify-center pb-3 pointer-events-none">
                  <div className="w-36 h-44 border-2 border-white/50 rounded-full" />
                </div>
              )}
            </div>
          )}
          <p className="text-xs text-slate-400 text-center">
            {captured ? 'Foto capturada. ¿Usar esta imagen?' : 'Centra el rostro en el óvalo y presiona Capturar'}
          </p>
        </div>
        <div className="flex gap-3 px-5 py-4 border-t justify-end">
          {!captured ? (
            <>
              <button onClick={onClose} className="btn-secondary">Cancelar</button>
              <button onClick={capture} disabled={!streaming || !!error} className="btn-primary flex items-center gap-2">
                <Camera size={15} /> Capturar
              </button>
            </>
          ) : (
            <>
              <button onClick={retake} className="btn-secondary">Repetir</button>
              <button onClick={() => onCapture(captured)} className="btn-primary flex items-center gap-2">
                <Check size={15} /> Usar foto
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

export default function Employees() {
  const [employees, setEmployees] = useState([])
  const [departments, setDepartments] = useState([])
  const [search, setSearch] = useState('')
  const [activeDept, setActiveDept] = useState('__all__')
  const [showModal, setShowModal] = useState(false)
  const [showCamera, setShowCamera] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(EMPTY)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [photoEmp, setPhotoEmp] = useState(null) // employee to update photo

  const load = async () => {
    const params = { search: search || undefined, active: undefined }
    if (activeDept !== '__all__') params.department = activeDept
    const [emps, depts] = await Promise.all([getEmployees(params), getDepartments()])
    setEmployees(emps)
    setDepartments(depts)
  }

  useEffect(() => { load() }, [search, activeDept])

  const openCreate = () => {
    setEditing(null)
    setForm({ ...EMPTY, department: activeDept !== '__all__' ? activeDept : 'General' })
    setError(''); setShowModal(true)
  }
  const openEdit = (e) => {
    setEditing(e)
    setForm({ workno: e.workno, first_name: e.first_name, last_name: e.last_name, department: e.department, position: e.position, email: e.email, phone: e.phone })
    setError(''); setShowModal(true)
  }

  const save = async () => {
    setSaving(true); setError('')
    try {
      editing ? await updateEmployee(editing.id, form) : await createEmployee(form)
      setShowModal(false); load()
    } catch (e) {
      setError(e.response?.data?.detail || 'Error al guardar')
    } finally { setSaving(false) }
  }

  const toggleActive = async (emp) => {
    await updateEmployee(emp.id, { active: !emp.active }); load()
  }

  const handlePhoto = async (dataUrl) => {
    setShowCamera(false)
    if (!photoEmp) return
    try {
      await updateEmployeePhoto(photoEmp.id, dataUrl)
      load()
    } catch (e) { console.error(e) }
    setPhotoEmp(null)
  }

  const openCamera = (emp, e) => {
    e.stopPropagation()
    setPhotoEmp(emp)
    setShowCamera(true)
  }

  const F = ({ label, name, type = 'text', placeholder = '' }) => (
    <div>
      <label className="block text-xs font-medium text-slate-500 mb-1">{label}</label>
      <input type={type} className="input" placeholder={placeholder} value={form[name]}
        onChange={e => setForm(f => ({ ...f, [name]: e.target.value }))} />
    </div>
  )

  const active = employees.filter(e => e.active).length
  const inactive = employees.filter(e => !e.active).length

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Empleados</h1>
          <p className="text-sm text-slate-400 mt-0.5">{active} activos · {inactive} inactivos</p>
        </div>
        <button onClick={openCreate} className="btn-primary flex items-center gap-2">
          <Plus size={16} /> Nuevo Empleado
        </button>
      </div>

      {/* Tabs departamentos */}
      <div className="flex gap-2 flex-wrap">
        <button onClick={() => setActiveDept('__all__')}
          className={`px-4 py-1.5 rounded-full text-sm font-medium transition-all ${
            activeDept === '__all__' ? 'bg-brand-500 text-white' : 'bg-white text-slate-500 hover:bg-slate-100 border border-slate-200'
          }`}>
          Todos
        </button>
        {departments.map(d => (
          <button key={d} onClick={() => setActiveDept(d)}
            className={`px-4 py-1.5 rounded-full text-sm font-medium transition-all ${
              activeDept === d ? 'bg-brand-500 text-white' : 'bg-white text-slate-500 hover:bg-slate-100 border border-slate-200'
            }`}>
            {d}
          </button>
        ))}
      </div>

      {/* Search */}
      <div className="relative">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input className="input pl-9" placeholder="Buscar por nombre, número o departamento..."
          value={search} onChange={e => setSearch(e.target.value)} />
      </div>

      {/* Table */}
      <div className="card p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50">
              <tr className="text-left text-xs text-slate-500 uppercase tracking-wider">
                <th className="px-4 py-3 font-medium">Foto</th>
                <th className="px-4 py-3 font-medium">No.</th>
                <th className="px-4 py-3 font-medium">Nombre</th>
                <th className="px-4 py-3 font-medium">Departamento</th>
                <th className="px-4 py-3 font-medium">Cargo</th>
                <th className="px-4 py-3 font-medium">Estado</th>
                <th className="px-4 py-3 font-medium">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {employees.map(e => (
                <tr key={e.id} className={`hover:bg-slate-50 transition-colors ${!e.active ? 'opacity-50' : ''}`}>
                  <td className="px-4 py-2">
                    <div className="relative group w-10 h-10">
                      {e.photo
                        ? <img src={e.photo} alt={e.full_name} className="w-10 h-10 rounded-full object-cover border-2 border-slate-200" />
                        : <div className="w-10 h-10 rounded-full bg-slate-200 flex items-center justify-center text-slate-400 font-bold text-sm">
                            {(e.first_name?.[0] || '?').toUpperCase()}
                          </div>
                      }
                      <button onClick={(ev) => openCamera(e, ev)}
                        className="absolute inset-0 rounded-full bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                        title="Capturar foto">
                        <Camera size={14} className="text-white" />
                      </button>
                    </div>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-400">{e.workno}</td>
                  <td className="px-4 py-3 font-medium text-slate-800">{e.full_name}</td>
                  <td className="px-4 py-3">
                    <span className="px-2.5 py-0.5 rounded-full text-xs bg-slate-100 text-slate-600">{e.department}</span>
                  </td>
                  <td className="px-4 py-3 text-slate-500">{e.position || '—'}</td>
                  <td className="px-4 py-3">
                    {e.active ? <span className="badge-green">Activo</span> : <span className="badge-red">Inactivo</span>}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <button onClick={() => openEdit(e)} className="text-slate-400 hover:text-brand-500 transition-colors"><Pencil size={15} /></button>
                      <button onClick={() => toggleActive(e)} className="text-slate-400 hover:text-amber-500 transition-colors" title={e.active ? 'Desactivar' : 'Activar'}>
                        {e.active ? <UserX size={15} /> : <UserCheck size={15} />}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {employees.length === 0 && (
                <tr><td colSpan={7} className="px-6 py-12 text-center text-slate-400">Sin empleados registrados</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal editar/crear */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg">
            <div className="flex items-center justify-between px-6 py-4 border-b">
              <h2 className="font-semibold text-slate-800">{editing ? 'Editar Empleado' : 'Nuevo Empleado'}</h2>
              <button onClick={() => setShowModal(false)}><X size={20} className="text-slate-400" /></button>
            </div>
            <div className="p-6 space-y-4">
              {!editing && <F label="No. de Empleado (WorkNo)" name="workno" placeholder="EJ: 001" />}
              <div className="grid grid-cols-2 gap-3">
                <F label="Nombre" name="first_name" />
                <F label="Apellido" name="last_name" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">Departamento</label>
                  <input className="input" list="dept-list" value={form.department}
                    onChange={e => setForm(f => ({ ...f, department: e.target.value }))} />
                  <datalist id="dept-list">
                    {departments.map(d => <option key={d} value={d} />)}
                  </datalist>
                </div>
                <F label="Cargo" name="position" />
              </div>
              <F label="Email" name="email" type="email" />
              <F label="Teléfono" name="phone" />
              {error && <p className="text-red-500 text-sm">{error}</p>}
            </div>
            <div className="flex gap-3 px-6 py-4 border-t justify-end">
              <button onClick={() => setShowModal(false)} className="btn-secondary">Cancelar</button>
              <button onClick={save} disabled={saving} className="btn-primary">{saving ? 'Guardando...' : 'Guardar'}</button>
            </div>
          </div>
        </div>
      )}

      {/* Webcam */}
      {showCamera && (
        <WebcamCapture
          onCapture={handlePhoto}
          onClose={() => { setShowCamera(false); setPhotoEmp(null) }}
        />
      )}
    </div>
  )
}
