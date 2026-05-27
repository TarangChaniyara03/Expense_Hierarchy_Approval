import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { FileText, Clock, CheckCircle, XCircle, Bell } from 'lucide-react'
import { expensesAPI } from '../../api'
import { useAuth } from '../../store/AuthContext'
import { StatCard, Badge, Avatar, Spinner, Empty } from '../../components/ui'
import Layout from '../../components/layout/Layout'
import { fmt, fmtDate, timeAgo } from '../../utils'
import toast from 'react-hot-toast'

export default function Dashboard() {
  const { user, isAdmin, isManagerOrAbove } = useAuth()
  const navigate = useNavigate()
  const [stats, setStats]     = useState(null)
  const [recent, setRecent]   = useState([])
  const [pending, setPending] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => { load() }, [])

  async function load() {
    setLoading(true)
    try {
      const [sR, rR, pR] = await Promise.all([
        isAdmin ? expensesAPI.adminStats() : expensesAPI.myStats(),
        expensesAPI.my({ page: 1, per_page: 5 }),
        isManagerOrAbove ? expensesAPI.pendingApprovals({ page: 1, per_page: 5 }) : Promise.resolve(null),
      ])
      setStats(sR.data)
      setRecent(rR.data.items || [])
      if (pR) setPending(pR.data.items || [])
    } catch { toast.error('Failed to load dashboard') }
    setLoading(false)
  }

  if (loading) return <Layout><div className="flex items-center justify-center h-64"><Spinner size={32}/></div></Layout>

  const h = new Date().getHours()
  const greeting = h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening'

  return (
    <Layout>
      <div className="mb-6">
        <h1 className="text-2xl font-extrabold text-slate-900">Good {greeting}, {user?.name?.split(' ')[0]} 👋</h1>
        <p className="text-slate-500 mt-1">Here's what's happening with your expenses today.</p>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard label="Total"    value={stats?.total ?? 0}    icon={FileText}    color="blue"/>
        <StatCard label="Pending"  value={stats?.pending ?? 0}  icon={Clock}       color="amber"/>
        <StatCard label="Approved" value={stats?.approved ?? 0} icon={CheckCircle} color="green"/>
        <StatCard
          label={isManagerOrAbove ? 'Need My Approval' : 'Rejected'}
          value={isManagerOrAbove ? (stats?.need_my_approval ?? 0) : (stats?.rejected ?? 0)}
          icon={isManagerOrAbove ? Bell : XCircle}
          color={isManagerOrAbove ? 'violet' : 'red'}/>
      </div>
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <h2 className="font-bold text-slate-900">My Recent Expenses</h2>
            <button className="text-xs text-blue-600 font-semibold hover:underline" onClick={() => navigate('/my-expenses')}>View all →</button>
          </div>
          {recent.length === 0
            ? <Empty title="No expenses yet" sub="Click New Expense to get started" icon={FileText}/>
            : <div className="divide-y divide-slate-100">
                {recent.map(e => (
                  <div key={e.id} className="px-5 py-3 flex items-center gap-3 hover:bg-slate-50 cursor-pointer" onClick={() => navigate('/my-expenses')}>
                    <div className="flex-1 min-w-0"><div className="text-sm font-semibold truncate">{e.title}</div><div className="text-xs text-slate-400">{fmtDate(e.created_at)}</div></div>
                    <div className="text-sm font-bold flex-shrink-0">₹{fmt(e.amount)}</div>
                    <Badge status={e.status}/>
                  </div>
                ))}
              </div>}
        </div>
        {isManagerOrAbove ? (
          <div className="bg-white border border-slate-200 rounded-xl shadow-sm">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="font-bold text-slate-900">Pending Approvals</h2>
              <button className="text-xs text-blue-600 font-semibold hover:underline" onClick={() => navigate('/approvals')}>View all →</button>
            </div>
            {pending.length === 0
              ? <Empty title="All clear!" sub="No pending approvals" icon={CheckCircle}/>
              : <div className="divide-y divide-slate-100">
                  {pending.map(e => (
                    <div key={e.id} className="px-5 py-3 flex items-center gap-3 hover:bg-slate-50 cursor-pointer" onClick={() => navigate('/approvals')}>
                      <Avatar name={e.employee_name} id={e.employee_id} size={8}/>
                      <div className="flex-1 min-w-0"><div className="text-sm font-semibold truncate">{e.title}</div><div className="text-xs text-slate-400">{e.employee_name} · {timeAgo(e.created_at)}</div></div>
                      <div className="text-sm font-bold text-amber-600 flex-shrink-0">₹{fmt(e.amount)}</div>
                    </div>
                  ))}
                </div>}
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-5">
            <h2 className="font-bold text-slate-900 mb-4">Quick Actions</h2>
            <div className="flex flex-col gap-3">
              <button onClick={() => navigate('/my-expenses')} className="flex items-center gap-3 px-4 py-3 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700"><FileText size={16}/> Submit New Expense</button>
              <button onClick={() => navigate('/my-expenses')} className="flex items-center gap-3 px-4 py-3 border border-slate-300 text-slate-700 rounded-lg font-semibold hover:bg-slate-50"><Clock size={16}/> View My Requests</button>
            </div>
          </div>
        )}
      </div>
    </Layout>
  )
}
