import { useState, useEffect, useRef } from 'react'
import { FileText, Search, X, Download, ChevronDown, Calendar, RotateCcw } from 'lucide-react'
import { expensesAPI, usersAPI } from '../../api'
import { Modal, Field } from '../../components/ui'
import { useAuth } from '../../store/AuthContext'
import Layout from '../../components/layout/Layout'
import { Badge, Table, Pagination, Empty, Avatar } from '../../components/ui'
import { fmt, fmtDate } from '../../utils'
import toast from 'react-hot-toast'

/* ── Smart Date Input ───────────────────────────────────────────────── */
function SmartDateInput({ value, onChange, placeholder, inputRef }) {
  // Validates a partial or full dd/mm/yyyy string
  function formatAndValidate(raw) {
    // Keep only digits
    const digits = raw.replace(/\D/g, '').slice(0, 8)
    let result = ''
    for (let i = 0; i < digits.length; i++) {
      if (i === 2 || i === 4) result += '/'
      result += digits[i]
    }
    return result
  }

  // Auto-pad single digit day/month when user types / or moves on
  function autopad(val) {
    const parts = val.split('/')
    const padded = parts.map((p, i) => {
      if (i < 2 && p.length === 1) return p.padStart(2, '0')
      return p
    })
    return padded.join('/')
  }

  // Fix out-of-range values — clamp day 1-31, month 1-12
  function clamp(val) {
    const parts = val.split('/')
    if (parts[0]) {
      let d = parseInt(parts[0])
      if (!isNaN(d)) parts[0] = String(Math.min(Math.max(d, 1), 31)).padStart(2, '0')
    }
    if (parts[1]) {
      let m = parseInt(parts[1])
      if (!isNaN(m)) parts[1] = String(Math.min(Math.max(m, 1), 12)).padStart(2, '0')
    }
    return parts.join('/')
  }

  function handleChange(e) {
    const formatted = formatAndValidate(e.target.value)
    onChange(formatted)
  }

  function handleKeyDown(e) {
    // On Enter or Tab — auto-pad and clamp
    if (e.key === 'Enter' || e.key === 'Tab') {
      const padded = clamp(autopad(value))
      onChange(padded)
    }
  }

  function handleBlur() {
    // Auto-pad and clamp when leaving the field
    if (value) {
      const padded = clamp(autopad(value))
      onChange(padded)
    }
  }

  // Color the input based on validity
  const isComplete = value && value.length === 10
  const parts      = value ? value.split('/') : []
  const isValid    = isComplete &&
    parts.length === 3 &&
    parseInt(parts[0]) >= 1 && parseInt(parts[0]) <= 31 &&
    parseInt(parts[1]) >= 1 && parseInt(parts[1]) <= 12 &&
    parts[2].length === 4

  return (
    <div className="relative">
      <input
        ref={inputRef}
        type="text"
        placeholder={placeholder || "DD/MM/YYYY"}
        maxLength={10}
        value={value}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        onBlur={handleBlur}
        className={`w-full px-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 font-mono transition-colors ${
          !value
            ? 'border-slate-300 focus:ring-blue-500'
            : isValid
            ? 'border-green-400 bg-green-50 focus:ring-green-500 text-green-800'
            : 'border-amber-400 bg-amber-50 focus:ring-amber-500 text-amber-800'
        }`}
      />
      {value && (
        <div className="absolute right-2 top-1/2 -translate-y-1/2 text-xs">
          {isValid ? '✅' : '⏳'}
        </div>
      )}
    </div>
  )
}

/* ── Date Range Picker ──────────────────────────────────────────────── */
function DateRangeFilter({ dateFrom, dateTo, onApply }) {
  const [open, setOpen] = useState(false)
  const [from, setFrom] = useState(dateFrom || '')
  const [to, setTo]     = useState(dateTo   || '')
  const isActive        = dateFrom || dateTo
  const fromRef         = useRef()
  const toRef           = useRef()

  function toISO(d) {
    if (!d || d.length < 10) return null
    const [dd, mm, yyyy] = d.split('/')
    if (!dd || !mm || !yyyy || yyyy.length < 4) return null
    const date = new Date(parseInt(yyyy), parseInt(mm)-1, parseInt(dd))
    if (isNaN(date.getTime())) return null
    return date.toISOString()
  }

  function toISOEndOfDay(d) {
    if (!d || d.length < 10) return null
    const [dd, mm, yyyy] = d.split('/')
    if (!dd || !mm || !yyyy || yyyy.length < 4) return null
    const date = new Date(parseInt(yyyy), parseInt(mm)-1, parseInt(dd) + 1)
    if (isNaN(date.getTime())) return null
    return date.toISOString()
  }

  function apply() {
    const fromISO = toISO(from)
    const toISO_  = toISOEndOfDay(to)
    if (from && !fromISO) { toast.error('Invalid start date — use DD/MM/YYYY'); return }
    if (to   && !toISO_)  { toast.error('Invalid end date — use DD/MM/YYYY');   return }
    if (fromISO && toISO_ && fromISO > toISO_) {
      toast.error('Start date must be before end date'); return
    }
    onApply(fromISO, toISO_, from, to)
    setOpen(false)
  }

  function clear() {
    setFrom(''); setTo('')
    onApply(null, null, '', '')
    setOpen(false)
  }

  function setPreset(fromStr, toStr) {
    setFrom(fromStr)
    setTo(toStr)
  }

  function todayStr() {
    const d = new Date()
    return `${String(d.getDate()).padStart(2,'0')}/${String(d.getMonth()+1).padStart(2,'0')}/${d.getFullYear()}`
  }

  const presets = [
    {
      label: 'Today',
      fn: () => { const t = todayStr(); setPreset(t, t) }
    },
    {
      label: 'Yesterday',
      fn: () => {
        const d = new Date(); d.setDate(d.getDate()-1)
        const s = `${String(d.getDate()).padStart(2,'0')}/${String(d.getMonth()+1).padStart(2,'0')}/${d.getFullYear()}`
        setPreset(s, s)
      }
    },
    {
      label: 'This Week',
      fn: () => {
        const now = new Date()
        const dow = now.getDay() === 0 ? 6 : now.getDay()-1
        const mon = new Date(now); mon.setDate(now.getDate()-dow)
        const f = d => `${String(d.getDate()).padStart(2,'0')}/${String(d.getMonth()+1).padStart(2,'0')}/${d.getFullYear()}`
        setPreset(f(mon), f(now))
      }
    },
    {
      label: 'Last Week',
      fn: () => {
        const now = new Date()
        const dow = now.getDay() === 0 ? 6 : now.getDay()-1
        const thisMon = new Date(now); thisMon.setDate(now.getDate()-dow)
        const lastMon = new Date(thisMon); lastMon.setDate(thisMon.getDate()-7)
        const lastSun = new Date(thisMon); lastSun.setDate(thisMon.getDate()-1)
        const f = d => `${String(d.getDate()).padStart(2,'0')}/${String(d.getMonth()+1).padStart(2,'0')}/${d.getFullYear()}`
        setPreset(f(lastMon), f(lastSun))
      }
    },
    {
      label: 'This Month',
      fn: () => {
        const now = new Date()
        const f = d => `${String(d.getDate()).padStart(2,'0')}/${String(d.getMonth()+1).padStart(2,'0')}/${d.getFullYear()}`
        setPreset(`01/${String(now.getMonth()+1).padStart(2,'0')}/${now.getFullYear()}`, f(now))
      }
    },
    {
      label: 'Last Month',
      fn: () => {
        const now = new Date()
        const first = new Date(now.getFullYear(), now.getMonth()-1, 1)
        const last  = new Date(now.getFullYear(), now.getMonth(), 0)
        const f = d => `${String(d.getDate()).padStart(2,'0')}/${String(d.getMonth()+1).padStart(2,'0')}/${d.getFullYear()}`
        setPreset(f(first), f(last))
      }
    },
    {
      label: 'This Year',
      fn: () => {
        const now = new Date()
        const f = d => `${String(d.getDate()).padStart(2,'0')}/${String(d.getMonth()+1).padStart(2,'0')}/${d.getFullYear()}`
        setPreset(`01/01/${now.getFullYear()}`, f(now))
      }
    },
    {
      label: 'Last Year',
      fn: () => {
        const now = new Date()
        const first = new Date(now.getFullYear()-1, 0, 1)
        const last  = new Date(now.getFullYear()-1, 11, 31)
        const f = d => `${String(d.getDate()).padStart(2,'0')}/${String(d.getMonth()+1).padStart(2,'0')}/${d.getFullYear()}`
        setPreset(f(first), f(last))
      }
    },
  ]

  return (
    <div className="relative">
      <button onClick={() => setOpen(o => !o)}
        className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-semibold border transition-colors ${
          isActive
            ? 'bg-blue-600 text-white border-blue-600'
            : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'}`}>
        <Calendar size={13}/>
        {isActive
          ? <span className="text-xs">{dateFrom} → {dateTo || '...'}</span>
          : 'Date Range'}
        {isActive && (
          <span onClick={e => { e.stopPropagation(); clear() }}
            className="ml-1 opacity-70 hover:opacity-100">×</span>
        )}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)}/>
          <div className="absolute left-0 top-10 z-50 bg-white border border-slate-200 rounded-xl shadow-2xl p-4 w-80">
            <div className="text-sm font-bold text-slate-800 mb-1">📅 Date Range</div>
            <p className="text-xs text-slate-400 mb-3">
              Type date or use presets. Single digits auto-padded on Tab/Enter.
            </p>

            <div className="grid grid-cols-2 gap-3 mb-4">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wide mb-1">From</label>
                <SmartDateInput
                  value={from}
                  onChange={setFrom}
                  placeholder="DD/MM/YYYY"
                  inputRef={fromRef}
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wide mb-1">To</label>
                <SmartDateInput
                  value={to}
                  onChange={setTo}
                  placeholder="DD/MM/YYYY"
                  inputRef={toRef}
                />
              </div>
            </div>

            {/* Presets */}
            <div className="mb-4">
              <div className="text-xs font-bold text-slate-500 uppercase tracking-wide mb-2">Quick Presets</div>
              <div className="flex flex-wrap gap-1.5">
                {presets.map(({ label, fn }) => (
                  <button key={label} onClick={fn}
                    className="px-2 py-1 bg-slate-100 text-slate-600 text-xs rounded-lg hover:bg-blue-100 hover:text-blue-700 font-semibold transition-colors">
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Hint */}
              {/* <div className="mb-3 p-2 bg-blue-50 border border-blue-100 rounded-lg">
              <p className="text-xs text-blue-600">
                💡 Type <strong>3</strong> → auto becomes <strong>03</strong> on Tab/Enter.
                Type <strong>5</strong> for month → auto becomes <strong>05</strong>.
              </p> 
            </div> */}

            <div className="flex gap-2">
              <button onClick={clear}
                className="flex-1 px-3 py-2 border border-slate-300 rounded-lg text-sm font-semibold text-slate-600 hover:bg-slate-50">
                Clear
              </button>
              <button onClick={apply}
                className="flex-1 px-3 py-2 bg-blue-600 text-white rounded-lg text-sm font-semibold hover:bg-blue-700">
                Apply
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  )
}

/* ── Amount Filter ──────────────────────────────────────────────────── */
function AmountFilter({ amountMin, amountMax, onApply }) {
  const [open, setOpen] = useState(false)
  const [min, setMin]   = useState(amountMin || '')
  const [max, setMax]   = useState(amountMax || '')
  const isActive        = amountMin || amountMax

  function apply() { onApply(min ? parseFloat(min) : null, max ? parseFloat(max) : null); setOpen(false) }
  function clear()  { setMin(''); setMax(''); onApply(null, null); setOpen(false) }

  return (
    <div className="relative">
      <button onClick={() => setOpen(o => !o)}
        className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-semibold border transition-colors ${
          isActive
            ? 'bg-violet-600 text-white border-violet-600'
            : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'}`}>
        ₹ Amount
        {isActive
          ? <span className="text-xs opacity-80">
              {amountMin ? `₹${fmt(amountMin)}` : '0'} – {amountMax ? `₹${fmt(amountMax)}` : '∞'}
            </span>
          : <ChevronDown size={13}/>}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)}/>
          <div className="absolute right-0 top-10 z-50 bg-white border border-slate-200 rounded-xl shadow-2xl p-4 w-64">
            <div className="text-sm font-bold text-slate-800 mb-3">💰 Filter by Amount</div>
            <div className="flex flex-col gap-3 mb-4">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wide mb-1">Min (₹)</label>
                <input type="number" min="0" placeholder="e.g. 1000"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
                  value={min} onChange={e => setMin(e.target.value)}/>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wide mb-1">Max (₹)</label>
                <input type="number" min="0" placeholder="e.g. 50000"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
                  value={max} onChange={e => setMax(e.target.value)}/>
              </div>
            </div>
            <div className="mb-4">
              <div className="text-xs font-bold text-slate-500 uppercase tracking-wide mb-2">Quick Presets</div>
              <div className="flex flex-wrap gap-1.5">
                {[['Under ₹5K',null,5000],['₹5K–₹20K',5000,20000],['₹20K–₹50K',20000,50000],['Above ₹50K',50000,null]].map(([label,mn,mx]) => (
                  <button key={label} onClick={() => { setMin(mn||''); setMax(mx||'') }}
                    className="px-2 py-1 bg-slate-100 text-slate-600 text-xs rounded-lg hover:bg-violet-100 hover:text-violet-700 font-semibold transition-colors">
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex gap-2">
              <button onClick={clear} className="flex-1 px-3 py-2 border border-slate-300 rounded-lg text-sm font-semibold text-slate-600 hover:bg-slate-50">Clear</button>
              <button onClick={apply} className="flex-1 px-3 py-2 bg-violet-600 text-white rounded-lg text-sm font-semibold hover:bg-violet-700">Apply</button>
            </div>
          </div>
        </>
      )}
    </div>
  )
}

/* ── Download Button ────────────────────────────────────────────────── */
function DownloadButton({ activeFilters }) {
  const [open, setOpen]       = useState(false)
  const [loading, setLoading] = useState(false)

  async function download() {
    setLoading(true)
    try {
      const params = {
        status:      activeFilters.status && activeFilters.status !== 'all' ? activeFilters.status : 'all',
        amount_min:  activeFilters.amountMin  || undefined,
        amount_max:  activeFilters.amountMax  || undefined,
        employee_id: activeFilters.employeeId || undefined,
        date_from:   activeFilters.dateFromISO || undefined,
        date_to:     activeFilters.dateToISO   || undefined,
      }
      const r = await expensesAPI.exportExcel(params)
      const url  = window.URL.createObjectURL(new Blob([r.data]))
      const link = document.createElement('a')
      link.href  = url
      const parts = [
        'ExpenseFlow',
        params.status,
        activeFilters.dateFromLabel ? `${activeFilters.dateFromLabel}_to_${activeFilters.dateToLabel}` : '',
        params.amount_min ? `min${params.amount_min}` : '',
        params.amount_max ? `max${params.amount_max}` : '',
        activeFilters.employeeName ? activeFilters.employeeName.replace(/\s+/g,'_') : '',
        new Date().toISOString().slice(0,10),
      ].filter(Boolean)
      link.setAttribute('download', `${parts.join('_')}.xlsx`)
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.URL.revokeObjectURL(url)
      setOpen(false)
      toast.success('Excel downloaded!')
    } catch { toast.error('Download failed') }
    setLoading(false)
  }

  const f = activeFilters
  const hasFilters = (f.status && f.status !== 'all') || f.amountMin || f.amountMax ||
    f.employeeId || f.dateFromLabel

  return (
    <div className="relative">
      <button onClick={() => setOpen(o => !o)}
        className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg text-sm font-semibold hover:bg-green-700">
        <Download size={15}/> Download Excel
        {hasFilters && <span className="bg-green-500 text-white text-xs px-1.5 py-0.5 rounded-full">Filtered</span>}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)}/>
          <div className="absolute right-0 top-11 z-50 bg-white border border-slate-200 rounded-xl shadow-2xl p-5 w-80">
            <div className="text-sm font-bold text-slate-800 mb-3">📊 Export to Excel</div>
            <div className="mb-4 p-3 bg-slate-50 border border-slate-200 rounded-xl">
              <div className="text-xs font-bold text-slate-500 uppercase mb-2">Will export with these filters:</div>
              <div className="flex flex-col gap-1.5">
                {[
                  ['Status',      f.status && f.status !== 'all' ? f.status : 'All'],
                  ['Date Range',  f.dateFromLabel ? `${f.dateFromLabel} → ${f.dateToLabel}` : 'All Time'],
                  ['Min Amount',  f.amountMin ? `₹${fmt(f.amountMin)}` : 'No limit'],
                  ['Max Amount',  f.amountMax ? `₹${fmt(f.amountMax)}` : 'No limit'],
                  ['Employee',    f.employeeName || 'All Employees'],
                ].map(([k,v]) => (
                  <div key={k} className="flex justify-between text-xs">
                    <span className="text-slate-500">{k}</span>
                    <span className="font-semibold text-slate-700">{v}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="flex gap-2">
              <button onClick={() => setOpen(false)}
                className="flex-1 px-3 py-2 border border-slate-300 rounded-lg text-sm font-semibold text-slate-600 hover:bg-slate-50">
                Cancel
              </button>
              <button onClick={download} disabled={loading}
                className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-green-600 text-white rounded-lg text-sm font-semibold hover:bg-green-700 disabled:opacity-50">
                {loading ? 'Exporting...' : <><Download size={13}/> Export</>}
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  )
}

/* ── Expense Table ──────────────────────────────────────────────────── */
function ExpenseTable({ fetcher, showEmployeeFilter = false, onFiltersChange }) {
  const [expenses, setExpenses]         = useState([])
  const [meta, setMeta]                 = useState({ total:0, total_pages:1 })
  const [page, setPage]                 = useState(1)
  const [filter, setFilter]             = useState('all')
  const [loading, setLoading]           = useState(true)
  const [users, setUsers]               = useState([])
  const [selectedUser, setSelectedUser] = useState('')
  const [selectedUserName, setSelectedUserName] = useState('')
  const [search, setSearch]             = useState('')
  const [searchInput, setSearchInput]   = useState('')
  const [amountMin, setAmountMin]       = useState(null)
  const [amountMax, setAmountMax]       = useState(null)
  const [dateFromISO, setDateFromISO]   = useState(null)
  const [dateToISO, setDateToISO]       = useState(null)
  const [dateFromLabel, setDateFromLabel] = useState('')
  const [dateToLabel, setDateToLabel]   = useState('')
  const searchTimer                     = useRef(null)
  const [revokeId, setRevokeId]         = useState(null)
  const [revokeReason, setRevokeReason] = useState('')
  const [revoking, setRevoking]         = useState(false)

  useEffect(() => {
    if (showEmployeeFilter) {
      usersAPI.list().then(r => setUsers(r.data || [])).catch(() => {})
    }
  }, [showEmployeeFilter])

  useEffect(() => { load() }, [page, filter, selectedUser, amountMin, amountMax, dateFromISO, dateToISO, search])

  // Notify parent of filters for download
  useEffect(() => {
    if (onFiltersChange) {
      onFiltersChange({
        status:        filter,
        amountMin,     amountMax,
        employeeId:    selectedUser,
        employeeName:  selectedUserName,
        dateFromISO,   dateToISO,
        dateFromLabel, dateToLabel,
      })
    }
  }, [filter, amountMin, amountMax, selectedUser, dateFromISO, dateToISO])

  // Debounce search — wait 500ms after typing then search
  function handleSearchInput(val) {
    setSearchInput(val)
    clearTimeout(searchTimer.current)
    searchTimer.current = setTimeout(() => {
      setSearch(val)
      setPage(1)
    }, 500)
  }

  async function load() {
    setLoading(true)
    try {
      const p = { page, per_page: 15 }
      if (filter && filter !== 'all') p.status      = filter
      if (selectedUser)               p.employee_id = selectedUser
      if (search)                     p.search      = search
      if (amountMin !== null)         p.amount_min  = amountMin
      if (amountMax !== null)         p.amount_max  = amountMax
      if (dateFromISO)                p.date_from   = dateFromISO
      if (dateToISO)                  p.date_to     = dateToISO
      const r = await fetcher(p)
      setExpenses(r.data.items || [])
      setMeta(r.data)
    } catch { toast.error('Failed to load') }
    setLoading(false)
  }

  async function handleRevoke() {
    setRevoking(true)
    try {
      await expensesAPI.revoke(revokeId, { remarks: revokeReason || 'Revoked by admin — returned to pending' })
      toast.success('Revoked — request returned to pending')
      setRevokeId(null); setRevokeReason('')
      load()
    } catch(err) { toast.error(err.response?.data?.detail || 'Failed to revoke') }
    setRevoking(false)
  }

  const activeFilters = [
    filter !== 'all'        && `${filter[0].toUpperCase()+filter.slice(1)}`,
    dateFromLabel           && `📅 ${dateFromLabel} → ${dateToLabel || '...'}`,
    amountMin               && `Min ₹${fmt(amountMin)}`,
    amountMax               && `Max ₹${fmt(amountMax)}`,
    selectedUserName        && `👤 ${selectedUserName}`,
  ].filter(Boolean)

  function clearAll() {
    setFilter('all'); setSelectedUser(''); setSelectedUserName('')
    setSearch(''); setSearchInput('')
    setAmountMin(null); setAmountMax(null)
    setDateFromISO(null); setDateToISO(null)
    setDateFromLabel(''); setDateToLabel('')
    setPage(1)
  }

  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-sm">

      {/* Filters row */}
      <div className="px-5 py-3 border-b border-slate-100 flex items-center gap-2 flex-wrap">
        {['all','pending','approved','rejected'].map(s => (
          <button key={s} onClick={() => { setFilter(s); setPage(1) }}
            className={`px-3 py-1.5 rounded-lg text-sm font-semibold transition-colors ${
              filter===s ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`}>
            {s==='all' ? 'All' : s[0].toUpperCase()+s.slice(1)}
          </button>
        ))}

        <div className="flex items-center gap-2 ml-auto flex-wrap">

          {/* Search — server side, searches all pages */}
          <div className="relative">
            <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"/>
            <input
              className="pl-8 pr-8 py-1.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 w-48"
              placeholder="Search name or title..."
              value={searchInput}
              onChange={e => handleSearchInput(e.target.value)}
            />
            {searchInput && (
              <button onClick={() => { setSearchInput(''); setSearch(''); setPage(1) }}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                <X size={13}/>
              </button>
            )}
          </div>

          {/* Date range picker */}
          <DateRangeFilter
            dateFrom={dateFromLabel}
            dateTo={dateToLabel}
            onApply={(fromISO, toISO, fromLabel, toLabel) => {
              setDateFromISO(fromISO); setDateToISO(toISO)
              setDateFromLabel(fromLabel); setDateToLabel(toLabel)
              setPage(1)
            }}
          />

          {/* Amount filter */}
          <AmountFilter
            amountMin={amountMin}
            amountMax={amountMax}
            onApply={(mn, mx) => { setAmountMin(mn); setAmountMax(mx); setPage(1) }}
          />

          {/* Employee filter */}
          {showEmployeeFilter && (
            <select
              className="px-3 py-1.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
              value={selectedUser}
              onChange={e => {
                setSelectedUser(e.target.value); setPage(1)
                const u = users.find(u => String(u.id) === e.target.value)
                setSelectedUserName(u ? u.name : '')
              }}>
              <option value="">All Employees</option>
              {users.map(u => <option key={u.id} value={u.id}>{u.name} ({u.role})</option>)}
            </select>
          )}

          <span className="text-xs text-slate-400 whitespace-nowrap">{meta.total} total</span>
        </div>
      </div>

      {/* Active filter badges */}
      {activeFilters.length > 0 && (
        <div className="px-5 py-2 bg-slate-50 border-b border-slate-100 flex items-center gap-2 flex-wrap">
          <span className="text-xs text-slate-500 font-semibold">Active filters:</span>
          {activeFilters.map(f => (
            <span key={f} className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full font-semibold">{f}</span>
          ))}
          <button onClick={clearAll} className="text-xs text-red-500 font-semibold hover:underline ml-1">
            × Clear all
          </button>
        </div>
      )}

      <Table
        headers={['#','Employee','Title','Amount','Status','Requested To','Approved / Rejected By','Bill','Date','Action']}
        loading={loading}
        empty={!loading && expenses.length===0 ? <Empty title="No expenses found" icon={FileText}/> : null}>
        {expenses.map(e => (
          <tr key={e.id} className="border-b border-slate-100 hover:bg-slate-50">
            <td className="px-4 py-3 text-xs text-slate-400 font-mono">#{e.id}</td>
            <td className="px-4 py-3">
              <div className="flex items-center gap-2">
                <Avatar name={e.employee_name} id={e.employee_id} size={7}/>
                <span className="text-sm font-semibold">{e.employee_name}</span>
              </div>
            </td>
            <td className="px-4 py-3 text-sm text-slate-700 max-w-xs truncate">{e.title}</td>
            <td className="px-4 py-3 font-bold font-mono">₹{fmt(e.amount)}</td>
            <td className="px-4 py-3"><Badge status={e.status}/></td>
            <td className="px-4 py-3">
              {e.status === 'pending' && e.current_approver_name
                ? <span className="text-sm text-amber-600 font-semibold">{e.current_approver_name}</span>
                : <span className="text-xs text-slate-400">—</span>}
            </td>
            <td className="px-4 py-3">
              {e.status === 'approved' && e.approved_by_name && e.approved_by_name !== e.employee_name
                ? <span className="text-sm text-green-600 font-semibold">{e.approved_by_name}</span>
                : e.status === 'rejected' && e.rejected_by_name
                ? <span className="text-sm text-red-500 font-semibold">{e.rejected_by_name}</span>
                : e.status === 'rejected'
                ? <span className="text-sm text-red-400">Rejected</span>
                : <span className="text-xs text-slate-400">—</span>}
            </td>
            <td className="px-4 py-3">
              {e.attachment_url
                ? <a href={`http://127.0.0.1:8000${e.attachment_url}`} target="_blank" rel="noreferrer"
                    className="text-xs text-blue-600 font-semibold hover:underline">View</a>
                : <span className="text-xs text-slate-400">—</span>}
            </td>
            <td className="px-4 py-3 text-xs text-slate-400">{fmtDate(e.created_at)}</td>
            <td className="px-4 py-3">
              {e.status === 'approved' && (
                <button
                  onClick={() => { setRevokeId(e.id); setRevokeReason('') }}
                  className="flex items-center gap-1 px-2 py-1 bg-amber-100 text-amber-700 text-xs font-semibold rounded-lg hover:bg-amber-200 transition-colors">
                  <RotateCcw size={11}/> Revoke
                </button>
              )}
              {e.status !== 'approved' && <span className="text-xs text-slate-300">—</span>}
            </td>
          </tr>
        ))}
      </Table>
      <Pagination page={page} totalPages={meta.total_pages} onChange={setPage}/>

      {/* Revoke Modal */}
      <Modal open={!!revokeId} onClose={() => { setRevokeId(null); setRevokeReason('') }} title="Revoke Approval" size="sm"
        footer={<>
          <button className="px-4 py-2 border border-slate-300 rounded-lg text-sm font-semibold"
            onClick={() => { setRevokeId(null); setRevokeReason('') }}>Cancel</button>
          <button className="px-4 py-2 bg-amber-600 text-white rounded-lg text-sm font-semibold hover:bg-amber-700 disabled:opacity-50"
            onClick={handleRevoke} disabled={revoking}>
            {revoking ? 'Revoking...' : 'Confirm Revoke'}
          </button>
        </>}>
        <div className="mb-3 p-3 bg-amber-50 border border-amber-200 rounded-xl text-sm text-amber-700">
          This will move the expense back to <strong>Pending</strong> status. The employee will be notified.
        </div>
        <Field label="Reason (optional)">
          <textarea
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none resize-none"
            rows={3}
            placeholder="Why are you revoking this approval?"
            value={revokeReason}
            onChange={e => setRevokeReason(e.target.value)}/>
        </Field>
      </Modal>
    </div>
  )
}

/* ── Exported Pages ─────────────────────────────────────────────────── */
export function AdminAllExpenses() {
  const { user } = useAuth()
  const canDownload = ['admin','ceo','founder','director','manager'].includes(user?.role)
  const [activeFilters, setActiveFilters] = useState({
    status:'all', amountMin:null, amountMax:null,
    employeeId:'', employeeName:'',
    dateFromISO:null, dateToISO:null,
    dateFromLabel:'', dateToLabel:'',
  })

  return (
    <Layout>
      <div className="flex items-start justify-between mb-6">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">All Expenses</h1>
          <p className="text-sm text-slate-500 mt-0.5">All expense requests across the company</p>
        </div>
        {canDownload && <DownloadButton activeFilters={activeFilters}/>}
      </div>
      <ExpenseTable
        fetcher={expensesAPI.all}
        showEmployeeFilter={true}
        onFiltersChange={setActiveFilters}
      />
    </Layout>
  )
}

export function TeamExpenses() {
  const { user } = useAuth()
  const canDownload = ['admin','ceo','founder','director','manager'].includes(user?.role)
  const [activeFilters, setActiveFilters] = useState({
    status:'all', amountMin:null, amountMax:null,
    employeeId:'', employeeName:'',
    dateFromISO:null, dateToISO:null,
    dateFromLabel:'', dateToLabel:'',
  })

  return (
    <Layout>
      <div className="flex items-start justify-between mb-6">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Team Expenses</h1>
          <p className="text-sm text-slate-500 mt-0.5">Expenses from all your direct and indirect reports</p>
        </div>
        {canDownload && <DownloadButton activeFilters={activeFilters}/>}
      </div>
      <ExpenseTable
        fetcher={expensesAPI.team}
        onFiltersChange={setActiveFilters}
      />
    </Layout>
  )
}
