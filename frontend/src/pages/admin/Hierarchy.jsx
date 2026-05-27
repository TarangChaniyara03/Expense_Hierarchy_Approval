import { useState, useEffect } from 'react'
import { GitBranch, ChevronRight } from 'lucide-react'
import { usersAPI } from '../../api'
import Layout from '../../components/layout/Layout'
import { PageHeader, Avatar, RoleBadge, Spinner, Empty } from '../../components/ui'
import { fmt } from '../../utils'
import { useAuth } from '../../store/AuthContext'
import toast from 'react-hot-toast'

export default function Hierarchy() {
  const [tree, setTree]       = useState([])
  const [users, setUsers]     = useState([])
  const [loading, setLoading] = useState(true)
  const { user }              = useAuth()

  useEffect(() => {
    Promise.all([usersAPI.hierarchy(), usersAPI.list()])
      .then(([t,u]) => { setTree(t.data||[]); setUsers(u.data||[]) })
      .catch(() => toast.error('Failed to load'))
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <Layout><div className="flex justify-center items-center h-64"><Spinner size={32}/></div></Layout>

  return (
    <Layout>
      <PageHeader title="Organization Hierarchy" subtitle="Live org chart based on reporting structure"/>
      {tree.length===0
        ? <Empty title="No hierarchy yet" sub="Add employees with managers assigned" icon={GitBranch}/>
        : <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-6 mb-6">
            {tree.map(n=><Node key={n.id} node={n} depth={0} me={user?.id}/>)}
          </div>
      }
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm">
        <div className="px-5 py-4 border-b border-slate-100 font-bold text-slate-900">All Members</div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead><tr className="bg-slate-50 border-b border-slate-200">{['Name','Role','Reports To','Limit','Dept'].map(h=><th key={h} className="px-4 py-3 text-left text-xs font-bold text-slate-500 uppercase">{h}</th>)}</tr></thead>
            <tbody>{users.filter(u=>u.is_active).map(u=>(
              <tr key={u.id} className={`border-b border-slate-100 ${u.id===user?.id?'bg-blue-50':'hover:bg-slate-50'}`}>
                <td className="px-4 py-3"><div className="flex items-center gap-2"><Avatar name={u.name} id={u.id} size={7}/><div><div className="text-sm font-semibold">{u.name}</div><div className="text-xs text-slate-400">{u.email}</div></div></div></td>
                <td className="px-4 py-3"><RoleBadge role={u.role}/></td>
                <td className="px-4 py-3 text-sm text-slate-600">{u.manager_name||'—'}</td>
                <td className="px-4 py-3 font-bold font-mono text-sm">{['admin','ceo','founder'].includes(u.role)?'Unlimited':`₹${fmt(u.approval_limit)}`}</td>
                <td className="px-4 py-3 text-sm text-slate-500">{u.department||'—'}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </div>
    </Layout>
  )
}

function Node({ node, depth, me }) {
  const [open, setOpen] = useState(true)
  const isMe = node.id===me
  return (
    <div>
      <div className="flex items-center gap-2 mb-1.5" style={{ paddingLeft: depth*32 }}>
        {depth>0&&<div className="flex items-center text-slate-300"><div className="w-4 h-px bg-slate-300"/><ChevronRight size={11}/></div>}
        <div className={`flex items-center gap-3 flex-1 p-3 rounded-xl border ${isMe?'bg-blue-50 border-blue-300':'bg-white border-slate-200 hover:shadow-sm'}`}>
          <Avatar name={node.name} id={node.id} size={8}/>
          <div className="flex-1"><div className="flex items-center gap-2 flex-wrap"><span className="font-bold text-sm">{node.name}</span>{isMe&&<span className="text-xs bg-blue-600 text-white px-1.5 py-0.5 rounded-full">You</span>}<RoleBadge role={node.role}/></div><div className="text-xs text-slate-400">{node.email}</div></div>
          <div className="text-right"><div className="font-bold text-sm">{['admin','ceo','founder'].includes(node.role)?'Unlimited':`₹${fmt(node.approval_limit)}`}</div><div className="text-xs text-slate-400">limit</div></div>
          {node.children?.length>0&&<button className="w-6 h-6 flex items-center justify-center rounded hover:bg-slate-100 text-slate-400" onClick={()=>setOpen(o=>!o)}><ChevronRight size={13} className={`transition-transform ${open?'rotate-90':''}`}/></button>}
        </div>
      </div>
      {open&&node.children?.map(c=><Node key={c.id} node={c} depth={depth+1} me={me}/>)}
    </div>
  )
}