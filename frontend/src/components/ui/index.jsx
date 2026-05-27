import { X, Loader2 } from 'lucide-react'

export function Modal({ open, onClose, title, children, footer, size = 'md' }) {
  if (!open) return null
  const widths = { sm: 'max-w-md', md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-4xl' }
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: 'rgba(15,23,42,0.55)' }}
      onClick={e => e.target === e.currentTarget && onClose()}>
      <div className={`bg-white rounded-2xl shadow-2xl w-full ${widths[size]} max-h-[90vh] flex flex-col`}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <h2 className="text-lg font-bold text-slate-900">{title}</h2>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-slate-100 text-slate-400"><X size={18}/></button>
        </div>
        <div className="p-6 overflow-y-auto flex-1">{children}</div>
        {footer && <div className="px-6 py-4 border-t border-slate-100 flex justify-end gap-3">{footer}</div>}
      </div>
    </div>
  )
}

export function Field({ label, required, hint, children }) {
  return (
    <div className="flex flex-col gap-1">
      {label && <label className="block text-xs font-bold text-slate-500 uppercase tracking-wide mb-1">{label}{required && <span className="text-red-500 ml-0.5">*</span>}</label>}
      {children}
      {hint && <p className="text-xs text-slate-400 mt-0.5">{hint}</p>}
    </div>
  )
}

export function Select({ children, ...props }) {
  return <select className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer" {...props}>{children}</select>
}

export function StatCard({ label, value, icon: Icon, color = 'blue' }) {
  const colors = {
    blue:   { bg: 'bg-blue-50',   icon: 'text-blue-600',   bar: 'bg-blue-500' },
    green:  { bg: 'bg-green-50',  icon: 'text-green-600',  bar: 'bg-green-500' },
    amber:  { bg: 'bg-amber-50',  icon: 'text-amber-600',  bar: 'bg-amber-500' },
    red:    { bg: 'bg-red-50',    icon: 'text-red-600',    bar: 'bg-red-500' },
    violet: { bg: 'bg-violet-50', icon: 'text-violet-600', bar: 'bg-violet-500' },
  }
  const c = colors[color] || colors.blue
  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-5 relative overflow-hidden">
      <div className={`w-10 h-10 rounded-xl ${c.bg} flex items-center justify-center mb-3`}><Icon size={20} className={c.icon}/></div>
      <div className="text-3xl font-extrabold text-slate-900 leading-none">{value}</div>
      <div className="text-sm text-slate-500 mt-1">{label}</div>
      <div className={`absolute bottom-0 left-0 right-0 h-1 ${c.bar}`}/>
    </div>
  )
}

export function Badge({ status }) {
  const map = {
    pending:       'bg-amber-100 text-amber-700',
    approved:      'bg-green-100 text-green-700',
    rejected:      'bg-red-100 text-red-700',
    escalated:     'bg-purple-100 text-purple-700',
    auto_approved: 'bg-blue-100 text-blue-700',
    submitted:     'bg-slate-100 text-slate-700',
  }
  return <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${map[status] || map.submitted}`}>{status?.replace('_', ' ')}</span>
}

export function RoleBadge({ role }) {
  const map = {
    intern:   'bg-slate-100 text-slate-700',
    junior:   'bg-sky-100 text-sky-700',
    employee: 'bg-blue-100 text-blue-700',
    manager:  'bg-violet-100 text-violet-700',
    director: 'bg-orange-100 text-orange-700',
    ceo:      'bg-rose-100 text-rose-700',
    founder:  'bg-rose-100 text-rose-700',
    admin:    'bg-green-100 text-green-700',
  }
  return <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-bold uppercase tracking-wide ${map[role] || 'bg-slate-100 text-slate-600'}`}>{role}</span>
}

export function Avatar({ name = '', id = 1, size = 8 }) {
  const colors = ['#2563EB','#16A34A','#B45309','#DC2626','#7C3AED','#0891B2','#DB2777','#0D9488']
  const bg = colors[(id - 1) % colors.length]
  const ini = name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2)
  const px = size * 4
  return (
    <div style={{ background: bg, width: px, height: px, minWidth: px }}
      className="rounded-xl flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
      {ini}
    </div>
  )
}

export function Spinner({ size = 20 }) {
  return <Loader2 size={size} className="animate-spin text-blue-600"/>
}

export function Empty({ title, sub, icon: Icon }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      {Icon && <Icon size={40} className="text-slate-300 mb-3"/>}
      <div className="text-base font-semibold text-slate-700">{title}</div>
      {sub && <div className="text-sm text-slate-400 mt-1">{sub}</div>}
    </div>
  )
}

export function Confirm({ open, onClose, onConfirm, title, message, danger }) {
  return (
    <Modal open={open} onClose={onClose} title={title} size="sm"
      footer={<>
        <button className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 text-sm font-semibold hover:bg-slate-50" onClick={onClose}>Cancel</button>
        <button className={`px-4 py-2 rounded-lg text-white text-sm font-semibold ${danger ? 'bg-red-600 hover:bg-red-700' : 'bg-blue-600 hover:bg-blue-700'}`} onClick={onConfirm}>Confirm</button>
      </>}>
      <p className="text-slate-600 leading-relaxed">{message}</p>
    </Modal>
  )
}

export function PageHeader({ title, subtitle, action }) {
  return (
    <div className="flex items-start justify-between mb-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">{title}</h1>
        {subtitle && <p className="text-sm text-slate-500 mt-0.5">{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}

export function Table({ headers, children, loading, empty }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse">
        <thead>
          <tr className="bg-slate-50 border-b border-slate-200">
            {headers.map(h => <th key={h} className="px-4 py-3 text-left text-xs font-bold text-slate-500 uppercase tracking-wide whitespace-nowrap">{h}</th>)}
          </tr>
        </thead>
        <tbody>
          {loading
            ? <tr><td colSpan={headers.length} className="px-4 py-16 text-center"><Spinner/></td></tr>
            : children}
        </tbody>
      </table>
      {empty}
    </div>
  )
}

export function Pagination({ page, totalPages, onChange }) {
  if (totalPages <= 1) return null
  return (
    <div className="flex items-center justify-center gap-3 py-4 border-t border-slate-100">
      <button className="px-3 py-1.5 rounded-lg border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50 disabled:opacity-40" disabled={page <= 1} onClick={() => onChange(page - 1)}>Prev</button>
      <span className="text-sm font-semibold text-slate-600">{page} / {totalPages}</span>
      <button className="px-3 py-1.5 rounded-lg border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50 disabled:opacity-40" disabled={page >= totalPages} onClick={() => onChange(page + 1)}>Next</button>
    </div>
  )
}
