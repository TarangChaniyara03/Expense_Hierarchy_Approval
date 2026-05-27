import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { TrendingUp, Eye, EyeOff, Loader2 } from 'lucide-react'
import { useAuth } from '../../store/AuthContext'
import toast from 'react-hot-toast'

export default function Login() {
  const [form, setForm]       = useState({ email: '', password: '' })
  const [show, setShow]       = useState(false)
  const [loading, setLoading] = useState(false)
  const { login }             = useAuth()
  const navigate              = useNavigate()

  // Clear session when login page opens — ensures fresh login via email link
  useEffect(() => {
    localStorage.removeItem('token')
    localStorage.removeItem('user')
  }, [])

  const submit = async (e) => {
    e.preventDefault()
    if (!form.email || !form.password) { toast.error('Fill in all fields'); return }
    setLoading(true)
    try { await login(form.email.trim(), form.password); toast.success('Welcome back!'); navigate('/dashboard') }
    catch (err) { toast.error(err.response?.data?.detail || 'Invalid credentials') }
    setLoading(false)
  }

  return (
    <div className="min-h-screen flex">
      <div className="hidden lg:flex w-1/2 bg-slate-900 flex-col justify-between p-12">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center"><TrendingUp size={20} className="text-white"/></div>
          <span className="text-white text-xl font-bold">ExpenseFlow</span>
        </div>
        <div>
          <h1 className="text-4xl font-extrabold text-white leading-tight mb-4">Hierarchical<br/>Expense Approvals,<br/>Simplified.</h1>
          <p className="text-slate-400 text-lg">Submit expenses, track approvals, and manage your team's spending.</p>
        </div>
        <div className="grid grid-cols-2 gap-4">
          {[['Auto-routing','Smart escalation'],['Role-based','Granular access'],['Full history','Audit trail'],['Real-time','Instant updates']].map(([l,d]) => (
            <div key={l} className="bg-white/5 rounded-xl p-4"><div className="text-white font-semibold">{l}</div><div className="text-slate-400 text-sm">{d}</div></div>
          ))}
        </div>
      </div>
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="w-full max-w-md">
          <h2 className="text-3xl font-extrabold text-slate-900 mb-2">Sign in</h2>
          <p className="text-slate-500 mb-8">Enter your credentials to access your dashboard</p>
          <form onSubmit={submit} className="flex flex-col gap-5">
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wide mb-1">Email</label>
              <input className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                type="email" placeholder="you@company.com" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} autoFocus/>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wide mb-1">Password</label>
              <div className="relative">
                <input className="w-full px-3 py-2 pr-10 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  type={show ? 'text' : 'password'} placeholder="••••••••" value={form.password} onChange={e => setForm(f => ({ ...f, password: e.target.value }))}/>
                <button type="button" onClick={() => setShow(s => !s)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">
                  {show ? <EyeOff size={16}/> : <Eye size={16}/>}
                </button>
              </div>
            </div>
            <button type="submit" disabled={loading}
              className="flex items-center justify-center gap-2 w-full py-3 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 disabled:opacity-50">
              {loading && <Loader2 size={18} className="animate-spin"/>}
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>
          <div className="mt-8 p-4 bg-blue-50 border border-blue-200 rounded-xl">
            <div className="text-xs font-bold text-blue-700 uppercase mb-1">Demo Credentials</div>
            <div className="text-sm text-blue-800"><span className="font-semibold">Admin:</span> admin@company.com / Admin@123</div>
          </div>
        </div>
      </div>
    </div>
  )
}
 