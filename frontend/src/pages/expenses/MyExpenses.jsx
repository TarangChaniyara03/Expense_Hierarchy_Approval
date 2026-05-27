import { useState, useEffect, useRef } from 'react'
import { Plus, FileText, Clock, CheckCircle, Upload, X, FileIcon, Pencil, Trash2, RotateCcw } from 'lucide-react'
import { expensesAPI, usersAPI } from '../../api'
import api from '../../api'
import { useAuth } from '../../store/AuthContext'
import Layout from '../../components/layout/Layout'
import { Modal, Field, Select, StatCard, Badge, Table, Pagination, Empty, PageHeader, Confirm } from '../../components/ui'
import { fmt, fmtDate, CATEGORIES } from '../../utils'
import toast from 'react-hot-toast'

export default function MyExpenses() {
  const { user } = useAuth()
  const [expenses, setExpenses] = useState([])
  const [meta, setMeta]         = useState({ total: 0, total_pages: 1 })
  const [page, setPage]         = useState(1)
  const [filter, setFilter]     = useState('')
  const [loading, setLoading]   = useState(true)
  const [detail, setDetail]     = useState(null)
  const [showNew, setShowNew]   = useState(false)
  const [editExpense, setEditExpense] = useState(null)
  const [deleteId, setDeleteId] = useState(null)
  const [revokeId, setRevokeId] = useState(null)
  const [revokeReason, setRevokeReason] = useState('')
  const [chain, setChain]       = useState([])

  useEffect(() => { usersAPI.myChain().then(r => setChain(r.data || [])).catch(() => {}) }, [])
  useEffect(() => { load() }, [page, filter])

  async function load() {
    setLoading(true)
    try {
      const p = { page, per_page: 10 }
      if (filter) p.status = filter
      const r = await expensesAPI.my(p)
      setExpenses(r.data.items || [])
      setMeta(r.data)
    } catch { toast.error('Failed to load') }
    setLoading(false)
  }

  async function handleDelete() {
    try {
      await expensesAPI.delete(deleteId)
      toast.success('Request deleted')
      setDeleteId(null)
      load()
    } catch(err) { toast.error(err.response?.data?.detail || 'Failed') }
  }

  async function handleRevoke() {
    try {
      await expensesAPI.revoke(revokeId, { remarks: revokeReason || 'Revoked by employee — returned to pending' })
      toast.success('Auto-approval revoked — sent for manual approval')
      setRevokeId(null); setRevokeReason('')
      load()
    } catch(err) { toast.error(err.response?.data?.detail || 'Failed') }
  }

  return (
    <Layout>
      <PageHeader title="My Expenses" subtitle="Submit and track your expense requests"
        action={
          <button className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-semibold hover:bg-blue-700"
            onClick={() => setShowNew(true)}>
            <Plus size={16}/> New Expense
          </button>
        }/>

      <div className="grid grid-cols-3 gap-4 mb-6">
        <StatCard label="Total"    value={meta.total}                                        icon={FileText}    color="blue"/>
        <StatCard label="Pending"  value={expenses.filter(e => e.status==='pending').length}  icon={Clock}       color="amber"/>
        <StatCard label="Approved" value={expenses.filter(e => e.status==='approved').length} icon={CheckCircle} color="green"/>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl shadow-sm">
        <div className="px-5 py-3 border-b border-slate-100 flex items-center gap-3 flex-wrap">
          {['','pending','approved','rejected'].map(s => (
            <button key={s} onClick={() => { setFilter(s); setPage(1) }}
              className={`px-3 py-1.5 rounded-lg text-sm font-semibold transition-colors ${filter===s ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`}>
              {s === '' ? 'All' : s[0].toUpperCase()+s.slice(1)}
            </button>
          ))}
          <span className="ml-auto text-xs text-slate-400">{meta.total} records</span>
        </div>

        <Table
          headers={['#','Title','Category','Amount','Status','Requested To','Approved By','Bill','Date','Actions']}
          loading={loading}
          empty={!loading && expenses.length===0
            ? <Empty title="No expenses found" sub="Submit your first expense" icon={FileText}/>
            : null}>
          {expenses.map(e => (
            <tr key={e.id} className="border-b border-slate-100 hover:bg-slate-50">
              <td className="px-4 py-3 text-xs text-slate-400 font-mono">#{e.id}</td>
              <td className="px-4 py-3">
                <div className="text-sm font-semibold">{e.title}</div>
                <div className="text-xs text-slate-400">{fmtDate(e.created_at)}</div>
              </td>
              <td className="px-4 py-3">
                <span className="text-xs bg-slate-100 text-slate-600 px-2 py-1 rounded">{e.category||'—'}</span>
              </td>
              <td className="px-4 py-3 font-bold font-mono">₹{fmt(e.amount)}</td>
              <td className="px-4 py-3"><Badge status={e.status}/></td>

              <td className="px-4 py-3">
                {e.status === 'pending' && e.current_approver_name
                  ? <span className="text-sm text-amber-600 font-semibold">{e.current_approver_name}</span>
                  : <span className="text-sm text-slate-400">—</span>
                }
              </td>

              <td className="px-4 py-3">
                {e.status === 'approved' && e.approved_by_name && e.approved_by_name !== e.employee_name
                  ? <span className="text-sm text-green-600 font-semibold">{e.approved_by_name}</span>
                  : e.status === 'rejected' && e.rejected_by_name
                  ? <span className="text-sm text-red-500 font-semibold">{e.rejected_by_name}</span>
                  : e.status === 'rejected'
                  ? <span className="text-sm text-red-400">Rejected</span>
                  : <span className="text-sm text-slate-400">—</span>
                }
              </td>

              <td className="px-4 py-3">
                {e.attachment_url
                  ? <a href={`http://127.0.0.1:8000${e.attachment_url}`} target="_blank" rel="noreferrer"
                      className="text-xs text-blue-600 font-semibold hover:underline flex items-center gap-1">
                      <FileIcon size={11}/> View
                    </a>
                  : <span className="text-xs text-slate-400">—</span>
                }
              </td>
              <td className="px-4 py-3 text-xs text-slate-400">{fmtDate(e.created_at)}</td>

              <td className="px-4 py-3">
                <div className="flex items-center gap-2">
                  <button className="text-xs text-blue-600 font-semibold hover:underline"
                    onClick={async () => {
                      try { const r = await expensesAPI.get(e.id); setDetail(r.data) } catch {}
                    }}>View</button>

                  {/* Edit — only for pending */}
                  {e.status === 'pending' && (
                    <button
                      className="flex items-center gap-1 text-xs text-violet-600 font-semibold hover:underline"
                      onClick={async () => {
                        try { const r = await expensesAPI.get(e.id); setEditExpense(r.data) } catch {}
                      }}>
                      <Pencil size={11}/> Edit
                    </button>
                  )}

                  {/* Delete — only for pending */}
                  {e.status === 'pending' && (
                    <button
                      className="flex items-center gap-1 text-xs text-red-500 font-semibold hover:underline"
                      onClick={() => setDeleteId(e.id)}>
                      <Trash2 size={11}/> Delete
                    </button>
                  )}

                  {/* Revoke — for auto-approved expenses (approved by themselves) */}
                  {e.status === 'approved' && e.approved_by_name === e.employee_name && (
                    <button
                      className="flex items-center gap-1 text-xs text-amber-600 font-semibold hover:underline"
                      onClick={() => setRevokeId(e.id)}>
                      <RotateCcw size={11}/> Revoke
                    </button>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </Table>
        <Pagination page={page} totalPages={meta.total_pages} onChange={setPage}/>
      </div>

      {/* New expense modal */}
      <ExpenseFormModal
        open={showNew}
        onClose={() => setShowNew(false)}
        onSuccess={() => { setShowNew(false); load() }}
        chain={chain}
        user={user}
        mode="create"
      />

      {/* Edit expense modal */}
      {editExpense && (
        <ExpenseFormModal
          open={true}
          onClose={() => setEditExpense(null)}
          onSuccess={() => { setEditExpense(null); load() }}
          chain={chain}
          user={user}
          mode="edit"
          expense={editExpense}
        />
      )}

      {/* Delete confirm */}
      <Confirm
        open={!!deleteId}
        onClose={() => setDeleteId(null)}
        onConfirm={handleDelete}
        title="Delete Request"
        message="Are you sure you want to delete this expense request? This cannot be undone."
        danger
      />

      {/* Revoke modal */}
      <Modal open={!!revokeId} onClose={() => { setRevokeId(null); setRevokeReason('') }} title="Revoke Auto-Approval" size="sm"
        footer={<>
          <button className="px-4 py-2 border border-slate-300 rounded-lg text-sm font-semibold" onClick={() => { setRevokeId(null); setRevokeReason('') }}>Cancel</button>
          <button className="px-4 py-2 bg-amber-600 text-white rounded-lg text-sm font-semibold hover:bg-amber-700" onClick={handleRevoke}>Confirm Revoke</button>
        </>}>
        <div className="mb-3 p-3 bg-amber-50 border border-amber-200 rounded-xl text-sm text-amber-700">
          This will cancel the auto-approval and send your request to your manager for manual review.
        </div>
        <Field label="Reason (optional)">
          <textarea className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none resize-none"
            rows={3} placeholder="Why are you revoking this approval?"
            value={revokeReason} onChange={e => setRevokeReason(e.target.value)}/>
        </Field>
      </Modal>

      {/* Detail modal */}
      {detail && <DetailModal expense={detail} onClose={() => setDetail(null)}/>}
    </Layout>
  )
}

/* ── Shared form modal for Create and Edit ────────────────────────────── */
function ExpenseFormModal({ open, onClose, onSuccess, chain, user, mode, expense }) {
  const isEdit = mode === 'edit'
  const [form, setForm] = useState({
    title:       expense?.title       || '',
    description: expense?.description || '',
    amount:      expense?.amount      || '',
    category:    expense?.category    || '',
  })
  const [saving, setSaving]           = useState(false)
  const [file, setFile]               = useState(null)
  const [uploading, setUploading]     = useState(false)
  const [uploadedFile, setUploadedFile] = useState(
    expense?.attachment_url ? { url: expense.attachment_url, original_name: expense.attachment_name } : null
  )
  const fileRef = useRef()
  const set = (k,v) => setForm(f => ({...f,[k]:v}))

  const info = (() => {
    const amt = parseFloat(form.amount)
    if (!amt || amt<=0 || !chain.length) return null
    const me = chain[0]
    const unlimited = user?.role === 'founder'
    if (unlimited || me.approval_limit >= amt)
      return { type:'auto', msg:'Auto-approved — within your limit' }
    for (let i=1; i<chain.length; i++) {
      const m = chain[i]
      const mu = m.role === 'founder'
      if (mu || m.approval_limit >= amt)
        return { type:'approver', msg:`Will be sent to ${m.name} (${m.role}) for approval` }
    }
    return { type:'none', msg:'No approver found — contact admin' }
  })()

  async function handleFileChange(e) {
    const f = e.target.files[0]
    if (!f) return
    setFile(f)
    setUploading(true)
    try {
      const formData = new FormData()
      formData.append('file', f)
      const r = await api.post('/upload/', formData, { headers: { 'Content-Type': 'multipart/form-data' } })
      setUploadedFile(r.data)
      toast.success('File uploaded!')
    } catch(err) {
      toast.error(err.response?.data?.detail || 'Upload failed')
      setFile(null)
    }
    setUploading(false)
  }

  function removeFile() {
    setFile(null); setUploadedFile(null)
    if (fileRef.current) fileRef.current.value = ''
  }

  async function submit(e) {
    e.preventDefault()
    if (!form.title)                           { toast.error('Title required'); return }
    if (!form.amount || parseFloat(form.amount)<=0) { toast.error('Valid amount required'); return }
    setSaving(true)
    try {
      const payload = {
        ...form,
        amount:          parseFloat(form.amount),
        attachment_url:  uploadedFile?.url || null,
        attachment_name: uploadedFile?.original_name || null,
      }
      if (isEdit) {
        await expensesAPI.edit(expense.id, payload)
        toast.success('Request updated successfully')
      } else {
        await expensesAPI.create(payload)
        toast.success(info?.type==='auto' ? 'Auto-approved!' : 'Submitted — awaiting approval')
      }
      setForm({ title:'', description:'', amount:'', category:'' })
      setFile(null); setUploadedFile(null)
      onSuccess()
    } catch(err) { toast.error(err.response?.data?.detail || 'Failed') }
    setSaving(false)
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? `Edit Request #${expense?.id}` : 'New Expense Request'}
      size="lg"
      footer={<>
        <button className="px-4 py-2 border border-slate-300 rounded-lg text-sm font-semibold" onClick={onClose}>Cancel</button>
        <button className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-semibold hover:bg-blue-700 disabled:opacity-50"
          onClick={submit} disabled={saving || uploading}>
          {saving ? (isEdit ? 'Saving...' : 'Submitting...') : (isEdit ? 'Save Changes' : 'Submit')}
        </button>
      </>}>
      <form className="flex flex-col gap-4" onSubmit={submit}>

        {isEdit && (
          <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-sm text-amber-700">
            ⚠️ Editing will re-route the request based on the new amount.
          </div>
        )}

        <Field label="Title" required>
          <input className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="e.g. Client lunch" value={form.title} onChange={e => set('title', e.target.value)}/>
        </Field>

        <div className="grid grid-cols-2 gap-4">
          <Field label="Amount (₹)" required>
            <input className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              type="number" min="1" placeholder="0" value={form.amount} onChange={e => set('amount', e.target.value)}/>
          </Field>
          <Field label="Category">
            <Select value={form.category} onChange={e => set('category', e.target.value)}>
              <option value="">Select...</option>
              {CATEGORIES.map(c => <option key={c}>{c}</option>)}
            </Select>
          </Field>
        </div>

        <Field label="Description">
          <textarea className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
            rows={3} placeholder="Purpose..." value={form.description} onChange={e => set('description', e.target.value)}/>
        </Field>

        {/* File upload */}
        <Field label="Bill / Receipt" hint="Optional — JPG, PNG or PDF (max 10MB)">
          {!uploadedFile ? (
            <div className="border-2 border-dashed border-slate-300 rounded-xl p-5 text-center cursor-pointer hover:border-blue-400 hover:bg-blue-50 transition-all"
              onClick={() => fileRef.current?.click()}>
              <Upload size={22} className="text-slate-400 mx-auto mb-2"/>
              <div className="text-sm font-semibold text-slate-600">Click to upload</div>
              <div className="text-xs text-slate-400 mt-1">JPG, PNG, PDF up to 10MB</div>
              <input ref={fileRef} type="file" className="hidden" accept="image/*,.pdf" onChange={handleFileChange}/>
            </div>
          ) : (
            <div className="border border-slate-200 rounded-xl p-3 flex items-center gap-3">
              <div className="w-12 h-12 bg-blue-50 border border-blue-200 rounded-lg flex items-center justify-center flex-shrink-0">
                <FileIcon size={20} className="text-blue-500"/>
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-semibold text-slate-700 truncate">{uploadedFile.original_name || 'Uploaded file'}</div>
                {uploading && <div className="text-xs text-blue-600">Uploading...</div>}
                {!uploading && <div className="text-xs text-green-600">✅ Ready</div>}
              </div>
              <button type="button" onClick={removeFile}
                className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-slate-100 text-slate-400">
                <X size={14}/>
              </button>
            </div>
          )}
        </Field>

        {/* Approval preview */}
        {info && (
          <div className={`rounded-xl p-3 text-sm font-medium ${
            info.type==='auto'     ? 'bg-green-50 border border-green-200 text-green-700' :
            info.type==='approver' ? 'bg-amber-50 border border-amber-200 text-amber-700' :
                                     'bg-red-50 border border-red-200 text-red-700'}`}>
            {info.type==='auto'     && '✅ '}
            {info.type==='approver' && '⏳ '}
            {info.type==='none'     && '⚠️ '}
            {info.msg}
          </div>
        )}
      </form>
    </Modal>
  )
}

/* ── Detail Modal ─────────────────────────────────────────────────────── */
function DetailModal({ expense: e, onClose }) {
  return (
    <Modal open={true} onClose={onClose} title={`Expense #${e.id}`} size="lg"
      footer={<button className="px-4 py-2 border border-slate-300 rounded-lg text-sm font-semibold" onClick={onClose}>Close</button>}>
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-4">
          <div><div className="text-xs font-bold text-slate-500 uppercase mb-1">Title</div><div className="font-semibold">{e.title}</div></div>
          <div><div className="text-xs font-bold text-slate-500 uppercase mb-1">Status</div><Badge status={e.status}/></div>
          <div><div className="text-xs font-bold text-slate-500 uppercase mb-1">Amount</div><div className="text-2xl font-extrabold">₹{fmt(e.amount)}</div></div>
          <div><div className="text-xs font-bold text-slate-500 uppercase mb-1">Category</div><div>{e.category||'—'}</div></div>
          <div>
            <div className="text-xs font-bold text-slate-500 uppercase mb-1">Requested To</div>
            <div className="text-sm text-amber-600 font-semibold">
              {e.status === 'pending' && e.current_approver_name ? e.current_approver_name : '—'}
            </div>
          </div>
          <div>
            <div className="text-xs font-bold text-slate-500 uppercase mb-1">Approved By</div>
            <div className="text-sm text-green-600 font-semibold">
              {e.status === 'approved' && e.approved_by_name && e.approved_by_name !== e.employee_name
                ? e.approved_by_name : '—'}
            </div>
          </div>
          {e.description && (
            <div className="col-span-2">
              <div className="text-xs font-bold text-slate-500 uppercase mb-1">Description</div>
              <div>{e.description}</div>
            </div>
          )}
          {e.rejection_reason && (
            <div className="col-span-2 p-3 bg-red-50 border border-red-200 rounded-xl">
              <div className="text-xs font-bold text-red-600 uppercase mb-1">Rejection Reason</div>
              <div className="text-red-700">{e.rejection_reason}</div>
            </div>
          )}
        </div>

        {e.attachment_url && (
          <div>
            <div className="text-xs font-bold text-slate-500 uppercase mb-2">Bill / Receipt</div>
            {e.attachment_url.match(/\.(jpg|jpeg|png|gif|webp)$/i)
              ? <img src={`http://127.0.0.1:8000${e.attachment_url}`} alt="receipt"
                  className="max-w-full max-h-64 rounded-xl border border-slate-200 object-contain"/>
              : <a href={`http://127.0.0.1:8000${e.attachment_url}`} target="_blank" rel="noreferrer"
                  className="flex items-center gap-2 px-4 py-3 bg-red-50 border border-red-200 rounded-xl text-red-700 hover:bg-red-100 w-fit">
                  <FileIcon size={18}/> {e.attachment_name || 'View PDF'}
                </a>
            }
          </div>
        )}

        {e.history?.length > 0 && (
          <div>
            <div className="text-xs font-bold text-slate-500 uppercase mb-3">Approval Trail</div>
            {e.history.map(h => (
              <div key={h.id} className="flex items-center gap-2 py-2 border-b border-slate-100 last:border-0">
                <Badge status={h.action}/>
                <span className="text-sm">{h.approver_name}</span>
                {h.remarks && <span className="text-xs text-slate-400">— {h.remarks}</span>}
                <span className="ml-auto text-xs text-slate-400">{fmtDate(h.timestamp)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </Modal>
  )
}