import { useCallback, useEffect, useRef, useState } from 'react'
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Drawer, IconButton, TextField, Typography } from '@mui/material'
import ArrowForwardIcon from '@mui/icons-material/ArrowForward'
import CloseIcon from '@mui/icons-material/Close'
import api, { errMsg } from '../api/client'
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

/**
 * New direct sale: a dialog asks for the mobile number (so nobody is entered twice), then the order form opens
 * in the right-hand side panel.
 */
export default function DirectSaleForm({ initialMobile = '', onUnsaved, onSaved, onClose }: {
  initialMobile?: string
  /** true while an order form is open and not yet saved, so closing can ask first */
  onUnsaved: (unsaved: boolean) => void
  onSaved: () => void
  onClose: () => void
}) {
  const [mobile, setMobile] = useState(initialMobile)
  const [found, setFound] = useState<{ match: Match | null } | null>(null)
  const [saved, setSaved] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const lookup = useCallback(async (number: string) => {
    if (!/^[0-9]{10}$/.test(number)) { setError('Enter a valid 10-digit mobile number.'); return }
    setBusy(true); setError('')
    try {
      const r = await api.get('/lead/direct-sale/lookup', { params: { mobile: number } })
      setFound({ match: r.data.match })
      onUnsaved(true)
    } catch (e) {
      setError(errMsg(e, 'Could not check this number. Please try again.'))
    } finally {
      setBusy(false)
    }
  }, [onUnsaved])

  // opened from a customer's page: the number is already known
  const started = useRef(false)
  useEffect(() => {
    if (initialMobile && !started.current) { started.current = true; lookup(initialMobile) }
  }, [initialMobile, lookup])

  if (!found) {
    return (
      <Dialog open onClose={onClose} fullWidth maxWidth="xs">
        <Box component="form" onSubmit={(e) => { e.preventDefault(); lookup(mobile) }}>
          <DialogTitle sx={{ pb: 0.5 }}>
            New direct sale
            <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 400 }}>
              Enter the mobile number to check whether this customer is already with us.
            </Typography>
          </DialogTitle>
          <DialogContent sx={{ pt: '16px !important' }}>
            {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
            <TextField autoFocus fullWidth label="Customer mobile *" value={mobile} onChange={(e) => setMobile(e.target.value.replace(/[^0-9]/g, ''))}
              slotProps={{ htmlInput: { maxLength: 10, inputMode: 'numeric' } }} />
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={onClose}>Cancel</Button>
            <Button type="submit" variant="contained" endIcon={<ArrowForwardIcon />} disabled={busy || mobile.length !== 10}>
              {busy ? 'Checking…' : 'Continue'}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>
    )
  }

  const m = found.match
  const note = describe(m)
  return (
    <Drawer anchor="right" open onClose={onClose} slotProps={{ paper: { sx: { width: { xs: '100%', sm: 720, md: 860 } } } }}>
      <Box sx={{ display: 'flex', alignItems: 'center', px: 2.5, py: 1.5, borderBottom: 1, borderColor: 'divider', position: 'sticky', top: 0, flexShrink: 0, bgcolor: 'background.paper', zIndex: 10 }}>
        <Typography variant="h6" sx={{ fontWeight: 700, flex: 1 }}>New direct sale</Typography>
        <IconButton onClick={onClose} aria-label="Close"><CloseIcon /></IconButton>
      </Box>
      {!saved && (
        <Alert severity={note.severity} sx={{ mx: 2.5, mt: 2.5, flexShrink: 0, alignItems: 'center' }}
          action={<Button color="inherit" size="small" onClick={() => { setFound(null); setError(''); onUnsaved(false) }}>Change number</Button>}>
          {note.text}
        </Alert>
      )}
      <OrderForm embedded
        direct={{ mobile, isNew: !m, name: m?.name || '', email: m?.email || '', address: m?.address || '' }}
        onSaved={() => { setSaved(true); onUnsaved(false); onSaved() }}
        onCancel={onClose}
        onDone={onClose}
      />
    </Drawer>
  )
}
