import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './store/auth'
import Layout from './components/Layout'
import Login from './pages/Login'
import ChangePassword from './pages/ChangePassword'
import Dashboard from './pages/Dashboard'
import Leads from './pages/Leads'
import LeadDetail from './pages/LeadDetail'
import LeadForm from './pages/LeadForm'
import Organization from './pages/Organization'
import OrderConfirmation from './pages/OrderConfirmation'
import DirectSales from './pages/DirectSales'
import OrderDetail from './pages/OrderDetail'
import Customers from './pages/Customers'
import Staff from './pages/Staff'
import ManageOptions from './pages/ManageOptions'
import Profile from './pages/Profile'

export default function App() {
  const { token, user } = useAuth()

  if (!token || !user) {
    return (
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    )
  }

  // Temporary-password users must change it before using the app
  if (user.is_temp_password) {
    return (
      <Routes>
        <Route path="*" element={<ChangePassword forced />} />
      </Routes>
    )
  }

  const admin = user.role === 'super_admin'
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="leads" element={<Leads />} />
        <Route path="leads/new" element={<LeadForm />} />
        <Route path="leads/:id" element={<LeadDetail />} />
        <Route path="leads/:id/edit" element={<LeadForm />} />
        <Route path="leads/:id/order" element={<OrderConfirmation />} />
        <Route path="leads/:id/orders/:orderId" element={<OrderDetail />} />
        <Route path="direct-sale" element={<DirectSales />} />
        <Route path="customers" element={<Customers />} />
        {admin && <Route path="staff" element={<Staff />} />}
        {admin && <Route path="organization" element={<Organization />} />}
        {admin && <Route path="options" element={<ManageOptions />} />}
        <Route path="profile" element={<Profile />} />
        <Route path="change-password" element={<ChangePassword />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
