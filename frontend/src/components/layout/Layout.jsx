import Sidebar from './Sidebar'

export default function Layout({ children }) {
  return (
    <div className="flex min-h-screen bg-slate-50">
      <Sidebar/>
      <main className="flex-1 ml-60 min-h-screen">
        <div className="p-6 max-w-7xl w-full mx-auto">{children}</div>
      </main>
    </div>
  )
}
