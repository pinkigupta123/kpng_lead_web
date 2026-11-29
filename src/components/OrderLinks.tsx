import { useState } from 'react'
import { Box, Card, Chip, IconButton, Link, Tooltip, Typography } from '@mui/material'
import VisibilityIcon from '@mui/icons-material/Visibility'
import { useNavigate } from 'react-router-dom'
import { money, type LeadOrder } from '../orderHtml'
import OrderPreviewDialog from './OrderPreviewDialog'

export const prettyDate = (d: string) =>
  new Date(`${String(d).slice(0, 10)}T00:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })

/** Whether the order came from a lead or was a direct sale. */
export const OrderTypeChip = ({ order }: { order: LeadOrder }) => (
  <Chip size="small" variant="outlined" color={order.sale_type === 'direct' ? 'warning' : 'primary'}
    label={order.sale_type === 'direct' ? 'Direct sale' : 'From lead'} />
)

/** A short list of a customer's orders; the number opens that order's own screen, the eye previews the sheet. */
export default function OrderLinks({ title, orders, action, empty }: {
  title: string
  orders: LeadOrder[]
  action?: React.ReactNode
  empty?: string
}) {
  const nav = useNavigate()
  const [preview, setPreview] = useState<LeadOrder | null>(null)
  return (
    <Card sx={{ p: 2.5, flexShrink: 0 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1.5 }}>
        <Typography sx={{ fontWeight: 700 }}>{title}</Typography>
        {action}
      </Box>
      {!orders.length && empty && <Typography variant="body2" color="text.secondary">{empty}</Typography>}
      {orders.map((o) => (
        <Box key={o.id} sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap', py: 1, mt: 1, borderTop: 1, borderColor: 'divider' }}>
          <Link component="button" sx={{ fontWeight: 700 }} onClick={() => nav(`/leads/${o.customer_id}/orders/${o.id}`)}>{o.order_no}</Link>
          <OrderTypeChip order={o} />
          <Typography variant="body2" color="text.secondary">{prettyDate(o.order_date)}</Typography>
          <Typography sx={{ ml: 'auto', fontWeight: 700 }}>{money(o.total)}</Typography>
          <Tooltip title="Preview and share">
            <IconButton size="small" color="primary" aria-label={`Preview order ${o.order_no}`} onClick={() => setPreview(o)}><VisibilityIcon fontSize="small" /></IconButton>
          </Tooltip>
        </Box>
      ))}
      <OrderPreviewDialog order={preview} onClose={() => setPreview(null)} />
    </Card>
  )
}
