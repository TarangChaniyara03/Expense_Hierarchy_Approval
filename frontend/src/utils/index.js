import { format, formatDistanceToNow } from 'date-fns'

export const fmt = (v) =>
  Number(v || 0).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })

export const fmtDate = (d) =>
  d ? format(new Date(d), 'dd MMM yyyy') : '—'

export const timeAgo = (d) =>
  d ? formatDistanceToNow(new Date(d), { addSuffix: true }) : '—'

export const ROLES = [
  { value: 'intern',   label: 'Intern',   defaultLimit: 3000  },
  { value: 'junior',   label: 'Junior',   defaultLimit: 5000  },
  { value: 'employee', label: 'Employee', defaultLimit: 8000  },
  { value: 'manager',  label: 'Manager',  defaultLimit: 15000 },
  { value: 'director', label: 'Director', defaultLimit: 25000 },
  { value: 'ceo',      label: 'CEO',      defaultLimit: 50000 },
  { value: 'founder',  label: 'Founder',  defaultLimit: 0     },
  { value: 'admin',    label: 'Admin',    defaultLimit: 0     },
]

export const CATEGORIES = [
  'Travel', 'Meals', 'Accommodation', 'Office Supplies',
  'Training', 'Software', 'Medical', 'Marketing', 'Equipment', 'Other'
]

// Only Founder is truly unlimited — CEO and others need a set limit
export const isUnlimitedRole = (role) => role === 'founder'
