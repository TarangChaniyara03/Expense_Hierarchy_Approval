import { useState, useEffect } from 'react'
import { Plus, Edit2, UserX } from 'lucide-react'
import { usersAPI } from '../../api'
import Layout from '../../components/layout/Layout'
import { Modal, Field, Select, Table, Empty, PageHeader, Avatar, RoleBadge, Confirm } from '../../components/ui'
import { fmt, ROLES, isUnlimitedRole } from '../../utils'
import toast from 'react-hot-toast'

export default function AdminUsers() {
  const [users, setUsers]         = useState([])
  const [loading, setLoading]     = useState(true)
  const [showAdd, setShowAdd]     = useState(false)
  const [editUser, setEditUser]   = useState(null)
  const [deactUser, setDeactUser] = useState(null)

  useEffect(() => { load() }, [])

  async function load() {
    setLoading(true)
    try { const r = await usersAPI.list(); setUsers(r.data || []) }
    catch { toast.error('Failed to load') }
    setLoading(false)
  }

  return (
    <Layout>
      <PageHeader
        title="User Management"
        subtitle={`${users.filter(u => u.is_active).length} active members`}
        action={
          <button className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-semibold hover:bg-blue-700"
            onClick={() => setShowAdd(true)}>
            <Plus size={16}/> Add Employee
          </button>
        }
      />

      <div className="bg-white border border-slate-200 rounded-xl shadow-sm">
        <Table
          headers={['Employee','Role','Department','Reports To','Approval Limit','Monthly Quota','Status','Actions']}
          loading={loading}
          empty={!loading && users.length === 0 ? <Empty title="No users found"/> : null}>
          {users.map(u => (
            <tr key={u.id} className="border-b border-slate-100 hover:bg-slate-50">
              <td className="px-4 py-3">
                <div className="flex items-center gap-3">
                  <Avatar name={u.name} id={u.id} size={8}/>
                  <div>
                    <div className="text-sm font-semibold">{u.name}</div>
                    <div className="text-xs text-slate-400">{u.email}</div>
                  </div>
                </div>
              </td>
              <td className="px-4 py-3"><RoleBadge role={u.role}/></td>
              <td className="px-4 py-3 text-sm text-slate-500">{u.department || '—'}</td>
              <td className="px-4 py-3 text-sm text-slate-600">{u.manager_name || '—'}</td>
              <td className="px-4 py-3 font-bold font-mono text-sm">
                {isUnlimitedRole(u.role) ? 'Unlimited' : `₹${fmt(u.approval_limit)}`}
              </td>
              <td className="px-4 py-3">
                {u.monthly_quota === 0
                  ? <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-full font-semibold">Unlimited</span>
                  : <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full font-semibold">{u.monthly_quota}/month</span>
                }
              </td>
              <td className="px-4 py-3">
                <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-semibold ${u.is_active ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-500'}`}>
                  {u.is_active ? 'Active' : 'Inactive'}
                </span>
              </td>
              <td className="px-4 py-3">
                <div className="flex items-center gap-2">
                  <button className="text-xs text-blue-600 font-semibold hover:underline flex items-center gap-1"
                    onClick={() => setEditUser(u)}>
                    <Edit2 size={11}/> Edit
                  </button>
                  {u.is_active && !['admin','ceo','founder'].includes(u.role) && (
                    <button className="text-xs text-red-500 font-semibold hover:underline flex items-center gap-1"
                      onClick={() => setDeactUser(u)}>
                      <UserX size={11}/> Deactivate
                    </button>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </Table>
      </div>

      <UserFormModal
        open={showAdd}
        onClose={() => setShowAdd(false)}
        onSuccess={() => { setShowAdd(false); load() }}
        allUsers={users.filter(u => u.is_active)}
        mode="add"
      />
      {editUser && (
        <UserFormModal
          open={true}
          onClose={() => setEditUser(null)}
          onSuccess={() => { setEditUser(null); load() }}
          allUsers={users.filter(u => u.is_active)}
          mode="edit"
          user={editUser}
        />
      )}
      <Confirm
        open={!!deactUser}
        onClose={() => setDeactUser(null)}
        onConfirm={async () => {
          try {
            await usersAPI.deactivate(deactUser.id)
            toast.success('Deactivated')
            setDeactUser(null); load()
          } catch(err) { toast.error(err.response?.data?.detail || 'Failed') }
        }}
        title="Deactivate Employee"
        message={`Deactivate ${deactUser?.name}? They will lose access.`}
        danger
      />
    </Layout>
  )
}

function UserFormModal({ open, onClose, onSuccess, allUsers, mode, user }) {
  const isEdit = mode === 'edit'
  const [form, setForm] = useState({
    name:           user?.name || '',
    email:          user?.email || '',
    password:       '',
    role:           user?.role || 'employee',
    department:     user?.department || '',
    approval_limit: user?.approval_limit || '',
    monthly_quota:  user?.monthly_quota ?? 0,
    manager_id:     user?.manager_id || '',
    is_active:      user?.is_active ?? true,
  })
  const [saving, setSaving] = useState(false)
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))

  async function save() {
    if (!form.name.trim())           { toast.error('Name required'); return }
    if (!isEdit && !form.email.trim()) { toast.error('Email required'); return }
    if (!isEdit && !form.password)     { toast.error('Password required'); return }
    setSaving(true)
    try {
      const payload = {
        ...form,
        manager_id:     form.manager_id || null,
        approval_limit: parseFloat(form.approval_limit) || 0,
        monthly_quota:  parseInt(form.monthly_quota) || 0,
      }
      if (isEdit) {
        const { email, password, ...rest } = payload
        await usersAPI.update(user.id, rest)
      } else {
        await usersAPI.create(payload)
      }
      toast.success(isEdit ? 'Updated!' : 'Added!')
      onSuccess()
    } catch(err) { toast.error(err.response?.data?.detail || 'Failed') }
    setSaving(false)
  }

  const isUnlimited = isUnlimitedRole(form.role)

  return (
    <Modal open={open} onClose={onClose} title={isEdit ? `Edit ${user?.name}` : 'Add Employee'} size="lg"
      footer={<>
        <button className="px-4 py-2 border border-slate-300 rounded-lg text-sm font-semibold" onClick={onClose}>Cancel</button>
        <button className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-semibold disabled:opacity-50" onClick={save} disabled={saving}>
          {saving ? 'Saving...' : isEdit ? 'Save' : 'Add'}
        </button>
      </>}>
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-4">
          <Field label="Full Name" required>
            <input className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              value={form.name} onChange={e => set('name', e.target.value)} placeholder="Full name"/>
          </Field>
          <Field label="Email" required={!isEdit}>
            <input className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              type="email" value={form.email} onChange={e => set('email', e.target.value)}
              disabled={isEdit} placeholder="email@company.com"/>
          </Field>
        </div>

        {!isEdit && (
          <Field label="Password" required>
            <input className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              type="password" value={form.password} onChange={e => set('password', e.target.value)} placeholder="Min 6 chars"/>
          </Field>
        )}

        <div className="grid grid-cols-2 gap-4">
          <Field label="Role">
            <Select value={form.role} onChange={e => {
              const r = ROLES.find(x => x.value === e.target.value)
              set('role', e.target.value)
              if (r && !isEdit) set('approval_limit', r.defaultLimit)
            }}>
              {ROLES.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
            </Select>
          </Field>
          <Field label="Department">
            <input className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              value={form.department} onChange={e => set('department', e.target.value)} placeholder="e.g. Engineering"/>
          </Field>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <Field label="Approval Limit (₹)" hint={isUnlimited ? 'CEO/Founder have unlimited approval' : 'Max amount they can approve'}>
            <input className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-slate-50 disabled:text-slate-400"
              type="number" min="0" value={isUnlimited ? '' : form.approval_limit}
              onChange={e => set('approval_limit', e.target.value)}
              placeholder={isUnlimited ? 'Unlimited' : 'e.g. 10000'}
              disabled={isUnlimited}/>
          </Field>
          <Field label="Monthly Request Quota" hint="Max requests per month — 0 means unlimited">
            <input className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              type="number" min="0" value={form.monthly_quota}
              onChange={e => set('monthly_quota', e.target.value)}
              placeholder="0 = unlimited"/>
          </Field>
        </div>

        <Field label="Reports To">
          <Select value={form.manager_id || ''} onChange={e => set('manager_id', e.target.value ? parseInt(e.target.value) : '')}>
            <option value="">— No manager —</option>
            {allUsers.filter(u => u.id !== user?.id).map(u => (
              <option key={u.id} value={u.id}>{u.name} ({u.role})</option>
            ))}
          </Select>
        </Field>

        {/* Quota info box */}
        <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl">
          <div className="text-xs font-bold text-amber-700 uppercase mb-1">About Monthly Quota</div>
          <div className="text-xs text-amber-600">
            Set to <strong>0</strong> for unlimited requests. Set to <strong>5</strong> to allow maximum 5 expense requests per month.
            Quota resets on the 1st of every month. Only Admin/Founder can change this.
          </div>
        </div>
      </div>
    </Modal>
  )
}
