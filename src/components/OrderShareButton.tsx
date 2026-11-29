import { useState } from 'react'
import { CircularProgress, IconButton, ListItemText, Menu, MenuItem, Tooltip } from '@mui/material'
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong'
import api, { errMsg } from '../api/client'
import { money, type LeadOrder } from '../orderHtml'
import { useFeedback } from './Feedback'
import OrderPreviewDialog from './OrderPreviewDialog'

/**
 * "Share order confirmation" in a customer list row. Always shown, disabled while the customer has no order form.
 * With several orders it asks which one. Place it in a cell that stops click propagation.
 */
export default function OrderShareButton({ customerId, count = 0 }: { customerId: number; count?: number }) {
  const { notify } = useFeedback()
  const [busy, setBusy] = useState(false)
  const [orders, setOrders] = useState<LeadOrder[]>([])
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const [preview, setPreview] = useState<LeadOrder | null>(null)

  const open = async (button: HTMLElement) => {
    setBusy(true)
    try {
      const r = await api.get(`/lead/customers/${customerId}/order`)
      const list: LeadOrder[] = r.data?.orders ?? (r.data?.order ? [r.data.order] : [])
      if (list.length > 1) { setOrders(list); setAnchor(button) } else if (list.length) setPreview(list[0])
      else notify('This customer has no order confirmation yet', 'info')
    } catch (e) {
      notify(errMsg(e, 'Could not open the order confirmation'), 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Tooltip title={count ? 'Share order confirmation' : 'No order confirmation yet'}>
        {/* the span keeps the tooltip working on a disabled button */}
        <span>
          <IconButton size="small" color="primary" aria-label="Share order confirmation" disabled={!count || busy} onClick={(e) => open(e.currentTarget)}>
            {busy ? <CircularProgress size={18} /> : <ReceiptLongIcon fontSize="small" />}
          </IconButton>
        </span>
      </Tooltip>
      <Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)}>
        {orders.map((o) => (
          <MenuItem key={o.id} onClick={() => { setAnchor(null); setPreview(o) }}>
            <ListItemText primary={`${o.order_no} · ${money(o.total)}`}
              secondary={`${String(o.order_date).slice(0, 10)} · ${o.sale_type === 'direct' ? 'Direct sale' : 'From lead'}`} />
          </MenuItem>
        ))}
      </Menu>
      <OrderPreviewDialog order={preview} onClose={() => setPreview(null)} />
    </>
  )
}
