import { NavLink, useNavigate } from 'react-router-dom'
import { LayoutDashboard, FileText, CheckSquare, Users, GitBranch, Settings, LogOut, TrendingUp, ClipboardList } from 'lucide-react'
import { useAuth } from '../../store/AuthContext'
import { Avatar, RoleBadge } from '../ui'
import { fmt, isUnlimitedRole } from '../../utils'

export default function Sidebar() {
  const { user, logout, isAdmin, isManagerOrAbove } = useAuth()
  const navigate = useNavigate()

  const nav = (to, Icon, label) => (
    <NavLink to={to} className={({ isActive }) =>
      `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${isActive ? 'bg-blue-600 text-white' : 'text-slate-300 hover:text-white hover:bg-white/10'}`}>
      <Icon size={16}/>{label}
    </NavLink>
  )

  return (
    <aside className="fixed left-0 top-0 h-full w-60 bg-slate-900 flex flex-col z-40">
      <div className="px-5 py-5 border-b border-white/10">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-blue-600 rounded-xl flex items-center justify-center">
            <TrendingUp size={18} className="text-white"/>
          </div>
          <div>
            <div className="text-white font-bold text-base">ExpenseFlow</div>
            <div className="text-slate-400 text-xs">Approval System</div>
          </div>
        </div>
      </div>

      <nav className="flex-1 px-3 py-4 flex flex-col gap-1 overflow-y-auto">
        <div className="text-xs font-bold text-slate-500 uppercase tracking-widest px-3 mb-2">Main</div>
        {nav('/dashboard', LayoutDashboard, 'Dashboard')}
        {nav('/my-expenses', FileText, 'My Expenses')}
        {isManagerOrAbove && <>
          <div className="text-xs font-bold text-slate-500 uppercase tracking-widest px-3 mt-4 mb-2">Manager</div>
          {nav('/approvals', CheckSquare, 'Pending Approvals')}
          {nav('/team-expenses', ClipboardList, 'Team Expenses')}
        </>}
        {isAdmin && <>
          <div className="text-xs font-bold text-slate-500 uppercase tracking-widest px-3 mt-4 mb-2">Admin</div>
          {nav('/admin/expenses', FileText, 'All Expenses')}
          {nav('/admin/users', Users, 'Manage Users')}
          {nav('/admin/hierarchy', GitBranch, 'Hierarchy')}
        </>}
        <div className="text-xs font-bold text-slate-500 uppercase tracking-widest px-3 mt-4 mb-2">Account</div>
        {nav('/settings', Settings, 'Settings')}
      </nav>

      <div className="px-4 py-4 border-t border-white/10">
        <div className="flex items-center gap-3 mb-3">
          <Avatar name={user?.name} id={user?.id} size={9}/>
          <div className="flex-1 min-w-0">
            <div className="text-white text-sm font-semibold truncate">{user?.name}</div>
            <RoleBadge role={user?.role}/>
          </div>
        </div>
        <div className="text-xs text-slate-500 mb-3">
          Limit: <span className="text-slate-300 font-semibold">
            {isUnlimitedRole(user?.role) ? 'Unlimited' : `₹${fmt(user?.approval_limit)}`}
          </span>
        </div>
        <button onClick={() => { logout(); navigate('/login') }}
          className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 text-sm font-medium">
          <LogOut size={15}/> Sign Out
        </button>
      </div>
    </aside>
  )
}
