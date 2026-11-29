import { useCallback, useEffect, useRef, useState } from 'react'
import { Alert, Box, Button, Card, Stack, TextField, Typography } from '@mui/material'
import ArrowForwardIcon from '@mui/icons-material/ArrowForward'
import { useNavigate, useSearchParams } from 'react-router-dom'
import api, { errMsg } from '../api/client'
import { useAuth } from '../store/auth'
import { statusLabel, type CustomerStatus } from '../types'
import { OrderForm } from './OrderConfirmation'

interface Match {
  id: number
  name: string
  mobile: string
  email: string | null
  address: string | null
  status: CustomerStatus
  is_direct: boolean
  orders_count: number
  executive: string | null
  mine: boolean
}

/** What saving will do, depending on who the mobile number belongs to. */
function describe(m: Match | null): { severity: 'info' | 'success' | 'warning'; text: string } {
  if (!m) return { severity: 'info', text: 'New customer. A customer record is created along with the order.' }
  const owner = m.mine ? '' : ` ${m.executive || 'Another executive'} keeps the credit for this customer.`
  if (m.orders_count > 0 || m.is_direct) {
    return { severity: 'success', text: `Returning customer: ${m.name}, ${m.orders_count} earlier order${m.orders_count === 1 ? '' : 's'}. A new order is added.${owner}` }
  }
  if (m.status === 'purchased') return { severity: 'success', text: `${m.name} is already confirmed but has no order form. This order is added to that lead.${owner}` }
  if (m.status === 'closed') return { severity: 'warning', text: `${m.name} is a closed lead. Saving reopens it as Confirmed with this order.${owner}` }
  return { severity: 'warning', text: `${m.name} is an open lead (${statusLabel(m.status)}). Saving marks it as Confirmed and keeps its history.${owner}` }
}

/** Direct sale: mobile number first (so nobody is entered twice), then the order form. */
export default function DirectSale() {
  const nav = useNavigate()
  const admin = useAuth((s) => s.user)?.role === 'super_admin'
  const [params] = useSearchParams()
  const [mobile, setMobile] = useState(params.get('mobile') || '')
  const [found, setFound] = useState<{ match: Match | null } | null>(null)
  const [savedFor, setSavedFor] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const lookup = useCallback(async (number: string) => {
    if (!/^[0-9]{10}$/.test(number)) { setError('Enter a valid 10-digit mobile number.'); return }
    setBusy(true); setError('')
    try {
      const r = await api.get('/lead/direct-sale/lookup', { params: { mobile: number } })
      setFound({ match: r.data.match })
    } catch (e) {
      setError(errMsg(e, 'Could not check this number. Please try again.'))
    } finally {
      setBusy(false)
    }
  }, [])

  // arriving from a customer's page: the number is already known
  const started = useRef(false)
  useEffect(() => {
    const given = params.get('mobile')
    if (given && !started.current) { started.current = true; lookup(given) }
  }, [params, lookup])

  const done = () => {
    // an executive cannot open another executive's customer, so they go back to the dashboard
    const canOpen = savedFor && (admin || !found?.match || found.match.mine)
    nav(canOpen ? `/leads/${savedFor}` : '/')
  }

  if (!found) {
    return (
      <Card sx={{ maxWidth: 520, mx: 'auto', p: 3 }}>
        <Typography variant="h6" sx={{ fontWeight: 700 }}>Customer mobile number</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>We check whether this customer is already with us.</Typography>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        <Box component="form" onSubmit={(e) => { e.preventDefault(); lookup(mobile) }}>
          <Stack spacing={2}>
            <TextField autoFocus label="Mobile *" value={mobile} onChange={(e) => setMobile(e.target.value.replace(/[^0-9]/g, ''))}
              slotProps={{ htmlInput: { maxLength: 10, inputMode: 'numeric' } }} />
            <Button type="submit" variant="contained" endIcon={<ArrowForwardIcon />} disabled={busy || mobile.length !== 10}>
              {busy ? 'Checking…' : 'Continue'}
            </Button>
          </Stack>
        </Box>
      </Card>
    )
  }

  const m = found.match
  const note = describe(m)
  return (
    <Box sx={{ maxWidth: 900, mx: 'auto' }}>
      {!savedFor && (
        <Alert severity={note.severity} sx={{ mb: 2, alignItems: 'center' }}
          action={<Button color="inherit" size="small" onClick={() => { setFound(null); setError('') }}>Change number</Button>}>
          {note.text}
        </Alert>
      )}
      <OrderForm
        direct={{ mobile, isNew: !m, name: m?.name || '', email: m?.email || '', address: m?.address || '' }}
        onSaved={(order) => setSavedFor(order.customer_id)}
        onCancel={() => nav(-1)}
        onDone={done}
      />
    </Box>
  )
}
