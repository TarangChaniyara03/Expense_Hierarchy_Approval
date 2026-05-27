import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import { AuthProvider, useAuth } from './store/AuthContext'
import Login from './pages/auth/Login'
import Dashboard from './pages/dashboard/Dashboard'
import MyExpenses from './pages/expenses/MyExpenses'
import Approvals from './pages/expenses/Approvals'
import { AdminAllExpenses, TeamExpenses } from './pages/expenses/ExpenseTables'
import AdminUsers from './pages/admin/AdminUsers'
import Hierarchy from './pages/admin/Hierarchy'
import Settings from './pages/Settings'
import { Spinner } from './components/ui'

function PrivateRoute({ children, requireAdmin, requireManager }) {
  const { user, loading, isAdmin, isManagerOrAbove } = useAuth()
  if (loading) return <div className="min-h-screen flex items-center justify-center"><Spinner size={32}/></div>
  if (!user) return <Navigate to="/login" replace/>
  if (requireAdmin && !isAdmin) return <Navigate to="/dashboard" replace/>
  if (requireManager && !isManagerOrAbove) return <Navigate to="/dashboard" replace/>
  return children
}

function PublicRoute({ children }) {
  const { user, loading } = useAuth()
  if (loading) return <div className="min-h-screen flex items-center justify-center"><Spinner size={32}/></div>
  if (user) return <Navigate to="/dashboard" replace/>
  return children
}

function AppRoutes() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<PublicRoute><Login/></PublicRoute>}/>
        <Route path="/dashboard" element={<PrivateRoute><Dashboard/></PrivateRoute>}/>
        <Route path="/my-expenses" element={<PrivateRoute><MyExpenses/></PrivateRoute>}/>
        <Route path="/settings" element={<PrivateRoute><Settings/></PrivateRoute>}/>
        <Route path="/approvals" element={<PrivateRoute requireManager><Approvals/></PrivateRoute>}/>
        <Route path="/team-expenses" element={<PrivateRoute requireManager><TeamExpenses/></PrivateRoute>}/>
        <Route path="/admin/expenses" element={<PrivateRoute requireAdmin><AdminAllExpenses/></PrivateRoute>}/>
        <Route path="/admin/users" element={<PrivateRoute requireAdmin><AdminUsers/></PrivateRoute>}/>
        <Route path="/admin/hierarchy" element={<PrivateRoute requireAdmin><Hierarchy/></PrivateRoute>}/>
        <Route path="*" element={<Navigate to="/dashboard" replace/>}/>
      </Routes>
    </BrowserRouter>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <Toaster position="top-right" toastOptions={{ duration: 3500, style: { fontFamily: 'Inter, sans-serif', fontSize: '14px' } }}/>
      <AppRoutes/>
    </AuthProvider>
  )
}
