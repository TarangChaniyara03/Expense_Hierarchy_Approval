import { useState } from 'react'
import { useAuth } from '../store/AuthContext'
import { authAPI } from '../api'
import Layout from '../components/layout/Layout'
import { PageHeader, Field, Avatar, RoleBadge } from '../components/ui'
import { fmt } from '../utils'
import toast from 'react-hot-toast'

export default function Settings() {
  const { user } = useAuth()
  const [pwd, setPwd]       = useState({ current_password:'', new_password:'', confirm:'' })
  const [saving, setSaving] = useState(false)

  async function changePwd(e) {
    e.preventDefault()
    if (!pwd.current_password||!pwd.new_password) { toast.error('Fill all fields'); return }
    if (pwd.new_password!==pwd.confirm)           { toast.error('Passwords do not match'); return }
    if (pwd.new_password.length<6)                { toast.error('Min 6 characters'); return }
    setSaving(true)
    try { await authAPI.changePassword({ current_password:pwd.current_password, new_password:pwd.new_password }); toast.success('Password changed'); setPwd({ current_password:'',new_password:'',confirm:'' }) }
    catch(err) { toast.error(err.response?.data?.detail||'Failed') }
    setSaving(false)
  }

  return (
    <Layout>
      <PageHeader title="Settings" subtitle="Manage your account"/>
      <div className="grid lg:grid-cols-3 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-6 flex flex-col items-center text-center">
          <Avatar name={user?.name} id={user?.id} size={16}/>
          <h2 className="text-xl font-bold mt-4">{user?.name}</h2>
          <p className="text-slate-500 text-sm">{user?.email}</p>
          <div className="mt-2"><RoleBadge role={user?.role}/></div>
          <div className="w-full mt-5 pt-5 border-t border-slate-100 text-left">
            {[['Department',user?.department||'—'],['Reports To',user?.manager_name||'No one'],['Approval Limit',['admin','ceo','founder'].includes(user?.role)?'Unlimited':`₹${fmt(user?.approval_limit)}`]].map(([k,v])=>(
              <div key={k} className="flex justify-between text-sm py-2 border-b border-slate-50 last:border-0">
                <span className="text-slate-500">{k}</span><span className="font-semibold">{v}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-6 lg:col-span-2">
          <h3 className="font-bold text-slate-900 mb-5">Change Password</h3>
          <form onSubmit={changePwd} className="flex flex-col gap-4">
            <Field label="Current Password" required><input className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" type="password" value={pwd.current_password} onChange={e=>setPwd(p=>({...p,current_password:e.target.value}))} placeholder="Current password"/></Field>
            <Field label="New Password" required><input className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" type="password" value={pwd.new_password} onChange={e=>setPwd(p=>({...p,new_password:e.target.value}))} placeholder="Min 6 characters"/></Field>
            <Field label="Confirm Password" required><input className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" type="password" value={pwd.confirm} onChange={e=>setPwd(p=>({...p,confirm:e.target.value}))} placeholder="Re-enter new password"/></Field>
            <div className="flex justify-end"><button type="submit" className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-semibold hover:bg-blue-700 disabled:opacity-50" disabled={saving}>{saving?'Saving...':'Update Password'}</button></div>
          </form>
        </div>
      </div>
    </Layout>
  )
}