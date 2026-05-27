import { useState, useEffect } from 'react'
import { CheckSquare, Check, X, RotateCcw } from 'lucide-react'
import { expensesAPI } from '../../api'
import { useAuth } from '../../store/AuthContext'
import Layout from '../../components/layout/Layout'
import { Modal, Field, Badge, Table, Pagination, Empty, PageHeader, Avatar } from '../../components/ui'
import { fmt, fmtDate, timeAgo } from '../../utils'
import toast from 'react-hot-toast'

export default function Approvals() {
  const { user } = useAuth()
  const isOverride = ['admin','founder'].includes(user?.role)

 const [tab, setTab]           = useState('assigned')
 const [expenses, setExpenses] = useState([])
 const [allPending, setAllPending] = useState([])
 const [meta, setMeta]         = useState({ total:0, total_pages:1 })
 const [metaAll, setMetaAll]   = useState({ total:0, total_pages:1 })
 const [page, setPage]         = useState(1)
 const [pageAll, setPageAll]   = useState(1)
 const [loading, setLoading]   = useState(true)
 const [detail, setDetail]     = useState(null)
 const [rejectId, setRejectId] = useState(null)
 const [revokeId, setRevokeId] = useState(null)
 const [reason, setReason]     = useState('')
 const [acting, setActing]     = useState(false)

  useEffect(() => { loadAssigned() }, [page])
  useEffect(() => { if (isOverride) loadAllPending() }, [pageAll, isOverride])

  async function loadAssigned() {
    setLoading(true)
    try {
      const r = await expensesAPI.pendingApprovals({ page, per_page: 10 })
      setExpenses(r.data.items || [])
      setMeta(r.data)
    } catch { toast.error('Failed to load') }
    setLoading(false)
  }

  async function loadAllPending() {
    try {
      const r = await expensesAPI.allPending({ page: pageAll, per_page: 10 })
      setAllPending(r.data.items || [])
      setMetaAll(r.data)
    } catch {}
  }

  // Load recently approved expenses for revoke
  const [approved, setApproved]     = useState([])
  const [metaApproved, setMetaApproved] = useState({ total:0, total_pages:1 })
  const [pageApproved, setPageApproved] = useState(1)

  useEffect(() => { if (isOverride) loadApproved() }, [pageApproved, isOverride])

  async function loadApproved() {
    try {
      const r = await expensesAPI.all({ page: pageApproved, per_page: 10, status: 'approved' })
      setApproved(r.data.items || [])
      setMetaApproved(r.data)
    } catch {}
  }

  function reload() {
    loadAssigned()
    if (isOverride) loadAllPending()
  }

  async function approve(id) {
    setActing(true)
    try {
      await expensesAPI.action(id, { action: 'approve', remarks: 'Approved' })
      toast.success('Approved successfully')
      setDetail(null); reload()
    } catch(err) { toast.error(err.response?.data?.detail || 'Failed') }
    setActing(false)
  }

  async function reject() {
    if (!reason.trim()) { toast.error('Reason required'); return }
    setActing(true)
    try {
      await expensesAPI.action(rejectId, { action: 'reject', remarks: reason })
      toast.success('Rejected')
      setRejectId(null); setReason(''); setDetail(null); reload()
    } catch(err) { toast.error(err.response?.data?.detail || 'Failed') }
    setActing(false)
  }

  async function revoke() {
    setActing(true)
    try {
      await expensesAPI.revoke(revokeId, { remarks: reason || 'Revoked — returned to pending' })
      toast.success('Revoked — back to pending')
      setRevokeId(null); setReason(''); setDetail(null); reload()
    } catch(err) { toast.error(err.response?.data?.detail || 'Failed') }
    setActing(false)
  }

  const currentList = tab === 'assigned' ? expenses : allPending
  const currentMeta = tab === 'assigned' ? meta : metaAll
  const currentPage = tab === 'assigned' ? page : pageAll
  const setCurrentPage = tab === 'assigned' ? setPage : setPageAll

  return (
    <Layout>
      <PageHeader
        title="Approvals"
        subtitle={`Manage expense approval requests`}
      />

      {/* Tabs — only show All Pending for admin/CEO/founder */}
      <div className="flex gap-2 mb-4">
        <button
          onClick={() => setTab('assigned')}
          className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${tab==='assigned' ? 'bg-blue-600 text-white' : 'bg-white border border-slate-300 text-slate-600 hover:bg-slate-50'}`}>
          Assigned to Me
          {meta.total > 0 && (
            <span className="ml-2 bg-amber-100 text-amber-700 text-xs px-2 py-0.5 rounded-full">{meta.total}</span>
          )}
        </button>
        {isOverride && (
          <button
            onClick={() => setTab('all')}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${tab==='all' ? 'bg-blue-600 text-white' : 'bg-white border border-slate-300 text-slate-600 hover:bg-slate-50'}`}>
            All Pending Requests
            {metaAll.total > 0 && (
              <span className="ml-2 bg-red-100 text-red-700 text-xs px-2 py-0.5 rounded-full">{metaAll.total}</span>
            )}
          </button>
        )}
      </div>

      {tab === 'all' && isOverride && (
        <div className="mb-4 p-3 bg-amber-50 border border-amber-200 rounded-xl text-sm text-amber-700">
          <strong>Override Mode</strong> — As {user?.role}, you can approve or reject any pending request, even if not assigned to you.
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl shadow-sm">
        <Table
          headers={['#','Employee','Title','Amount','Assigned To','Submitted','Actions']}
          loading={loading}
          empty={!loading && currentList.length===0
            ? <Empty title="All caught up!" sub="No pending approvals" icon={CheckSquare}/>
            : null}>
          {currentList.map(e => (
            <tr key={e.id} className="border-b border-slate-100 hover:bg-slate-50">
              <td className="px-4 py-3 text-xs text-slate-400 font-mono">#{e.id}</td>
              <td className="px-4 py-3">
                <div className="flex items-center gap-2">
                  <Avatar name={e.employee_name} id={e.employee_id} size={7}/>
                  <div>
                    <div className="text-sm font-semibold">{e.employee_name}</div>
                    <div className="text-xs text-slate-400">{timeAgo(e.created_at)}</div>
                  </div>
                </div>
              </td>
              <td className="px-4 py-3 text-sm font-semibold text-slate-700">{e.title}</td>
              <td className="px-4 py-3 font-bold font-mono">₹{fmt(e.amount)}</td>
              <td className="px-4 py-3 text-sm text-slate-500">
                {e.current_approver_name || '—'}
              </td>
              <td className="px-4 py-3 text-xs text-slate-400">{fmtDate(e.created_at)}</td>
              <td className="px-4 py-3">
                <div className="flex items-center gap-2">
                  <button
                    className="flex items-center gap-1 px-3 py-1.5 bg-green-600 text-white text-xs font-semibold rounded-lg hover:bg-green-700"
                    onClick={() => approve(e.id)} disabled={acting}>
                    <Check size={12}/> Approve
                  </button>
                  <button
                    className="flex items-center gap-1 px-3 py-1.5 bg-red-600 text-white text-xs font-semibold rounded-lg hover:bg-red-700"
                    onClick={() => { setRejectId(e.id); setReason('') }}>
                    <X size={12}/> Reject
                  </button>
                  <button
                    className="text-xs text-blue-600 font-semibold hover:underline"
                    onClick={async () => {
                      try { const r = await expensesAPI.get(e.id); setDetail(r.data) } catch {}
                    }}>
                    View
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </Table>
        <Pagination page={currentPage} totalPages={currentMeta.total_pages} onChange={setCurrentPage}/>
      </div>

      {/* Reject modal */}
      <Modal open={!!rejectId} onClose={() => setRejectId(null)} title="Reject Request" size="sm"
        footer={<>
          <button className="px-4 py-2 border border-slate-300 rounded-lg text-sm font-semibold" onClick={() => setRejectId(null)}>Cancel</button>
          <button className="px-4 py-2 bg-red-600 text-white rounded-lg text-sm font-semibold disabled:opacity-50" onClick={reject} disabled={acting}>
            {acting ? '...' : 'Confirm Reject'}
          </button>
        </>}>
        <Field label="Reason" required hint="This will be visible to the employee">
          <textarea className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none resize-none"
            rows={4} placeholder="Why is this being rejected?"
            value={reason} onChange={e => setReason(e.target.value)}/>
        </Field>
      </Modal>

      {/* Revoke modal */}
      <Modal open={!!revokeId} onClose={() => { setRevokeId(null); setReason('') }} title="Revoke Approval" size="sm"
        footer={<>
          <button className="px-4 py-2 border border-slate-300 rounded-lg text-sm font-semibold" onClick={() => { setRevokeId(null); setReason('') }}>Cancel</button>
          <button className="px-4 py-2 bg-amber-600 text-white rounded-lg text-sm font-semibold disabled:opacity-50" onClick={revoke} disabled={acting}>
            {acting ? '...' : 'Confirm Revoke'}
          </button>
        </>}>
        <div className="mb-4 p-3 bg-amber-50 border border-amber-200 rounded-xl">
          <div className="text-sm text-amber-700">This will move the expense back to <strong>Pending</strong> for re-review.</div>
        </div>
        <Field label="Reason (optional)">
          <textarea className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none resize-none"
            rows={3} placeholder="Why are you revoking?"
            value={reason} onChange={e => setReason(e.target.value)}/>
        </Field>
      </Modal>

      {/* Detail modal */}
      {detail && (
        <Modal open={true} onClose={() => setDetail(null)} title={`Expense #${detail.id}`} size="lg"
          footer={<>
            <button className="px-4 py-2 border border-slate-300 rounded-lg text-sm font-semibold" onClick={() => setDetail(null)}>Close</button>
            {detail.status === 'approved' && (
              <button
                className="flex items-center gap-2 px-4 py-2 bg-amber-500 text-white rounded-lg text-sm font-semibold hover:bg-amber-600"
                onClick={() => { setRevokeId(detail.id); setReason(''); setDetail(null) }}>
                <RotateCcw size={14}/> Revoke Approval
              </button>
            )}
            {detail.status === 'pending' && <>
              <button className="px-4 py-2 bg-red-600 text-white rounded-lg text-sm font-semibold"
                onClick={() => { setRejectId(detail.id); setDetail(null) }}>Reject</button>
              <button className="px-4 py-2 bg-green-600 text-white rounded-lg text-sm font-semibold"
                onClick={() => approve(detail.id)}>Approve</button>
            </>}
          </>}>
          <div className="grid grid-cols-2 gap-4">
            <div><div className="text-xs font-bold text-slate-500 uppercase mb-1">Employee</div><div className="font-semibold">{detail.employee_name}</div></div>
            <div><div className="text-xs font-bold text-slate-500 uppercase mb-1">Amount</div><div className="text-2xl font-extrabold">₹{fmt(detail.amount)}</div></div>
            <div><div className="text-xs font-bold text-slate-500 uppercase mb-1">Title</div><div>{detail.title}</div></div>
            <div><div className="text-xs font-bold text-slate-500 uppercase mb-1">Status</div><Badge status={detail.status}/></div>
            <div><div className="text-xs font-bold text-slate-500 uppercase mb-1">Assigned To</div><div className="text-amber-600 font-semibold">{detail.current_approver_name || '—'}</div></div>
            <div><div className="text-xs font-bold text-slate-500 uppercase mb-1">Category</div><div>{detail.category || '—'}</div></div>
            {detail.description && (
              <div className="col-span-2">
                <div className="text-xs font-bold text-slate-500 uppercase mb-1">Description</div>
                <div>{detail.description}</div>
              </div>
            )}
            {detail.attachment_url && (
              <div className="col-span-2">
                <div className="text-xs font-bold text-slate-500 uppercase mb-1">Bill / Receipt</div>
                <a href={`http://127.0.0.1:8000${detail.attachment_url}`} target="_blank" rel="noreferrer"
                  className="text-sm text-blue-600 font-semibold hover:underline">View Attachment</a>
              </div>
            )}
          </div>
          {detail.history?.length > 0 && (
            <div className="mt-4">
              <div className="text-xs font-bold text-slate-500 uppercase mb-2">Approval Trail</div>
              {detail.history.map(h => (
                <div key={h.id} className="flex items-center gap-2 py-2 border-b border-slate-100 last:border-0">
                  <Badge status={h.action}/>
                  <span className="text-sm">{h.approver_name}</span>
                  {h.remarks && <span className="text-xs text-slate-400">— {h.remarks}</span>}
                  <span className="ml-auto text-xs text-slate-400">{fmtDate(h.timestamp)}</span>
                </div>
              ))}
            </div>
          )}
        </Modal>
      )}
    </Layout>
  )
}