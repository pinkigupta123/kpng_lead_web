import { useCallback, useEffect, useState } from 'react'
import {
  Avatar, Box, Button, Card, CircularProgress, IconButton, Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, Typography,
} from '@mui/material'
import ArrowBackIcon from '@mui/icons-material/ArrowBack'
import CallIcon from '@mui/icons-material/Call'
import ChevronRightIcon from '@mui/icons-material/ChevronRight'
import ForumIcon from '@mui/icons-material/Forum'
import ShareIcon from '@mui/icons-material/Share'
import WhatsAppIcon from '@mui/icons-material/WhatsApp'
import { useNavigate, useParams } from 'react-router-dom'
import api, { errMsg } from '../api/client'
import { useFeedback } from '../components/Feedback'
import StatusChip from '../components/StatusChip'
import OrderPreviewDialog from '../components/OrderPreviewDialog'
import { OrderTypeChip, prettyDate } from '../components/OrderLinks'
import WhatsAppDialog from '../components/WhatsAppDialog'
import { money, paymentLine, type LeadOrder } from '../orderHtml'
import type { Customer } from '../types'

const Panel = ({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) => (
  <Card sx={{ p: 2, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, mb: 1 }}>
      <Typography variant="overline" color="text.secondary" sx={{ fontWeight: 700 }}>{title}</Typography>
      {action}
    </Box>
    {children}
  </Card>
)

/** A label and its value on one line. */
const Line = ({ label, value, strong }: { label: React.ReactNode; value: React.ReactNode; strong?: boolean }) => (
  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 2, py: 0.6 }}>
    <Typography variant="body2" sx={{ color: strong ? 'text.primary' : 'text.secondary', fontWeight: strong ? 700 : 400 }}>{label}</Typography>
    <Typography variant="body2" sx={{ fontWeight: strong ? 800 : 600, textAlign: 'right', wordBreak: 'break-word' }}>{value}</Typography>
  </Box>
)

/** One headline figure of the order. */
const Figure = ({ label, value, color }: { label: string; value: string; color: string }) => (
  <Card sx={{ px: 2, py: 1.25, borderLeft: 4, borderLeftColor: color, minWidth: 0 }}>
    <Typography variant="caption" color="text.secondary">{label}</Typography>
    <Typography noWrap title={value} sx={{ fontWeight: 800, fontSize: '1.2rem' }}>{value}</Typography>
  </Card>
)

/** One order on its own screen: what was sold and paid, who bought it, and links to the customer's other orders. */
export default function OrderDetail() {
  const { id, orderId } = useParams()
  const nav = useNavigate()
  const { notify } = useFeedback()
  const [data, setData] = useState<{ customer: Customer; orders: LeadOrder[] } | null>(null)
  const [preview, setPreview] = useState<LeadOrder | null>(null)
  const [message, setMessage] = useState<Customer | null>(null)

  const load = useCallback(() => {
    let live = true
    Promise.all([api.get(`/lead/customers/${id}`), api.get(`/lead/customers/${id}/order`)])
      .then(([c, o]) => live && setData({ customer: c.data?.data || c.data, orders: o.data?.orders ?? [] }))
      .catch((e) => {
        if (!live) return
        notify(e?.response?.status === 403 ? "You don't have access to this order." : errMsg(e, 'Could not load the order.'), 'error')
        nav('/customers')
      })
    return () => { live = false }
  }, [id, nav, notify])

  useEffect(() => load(), [load])

  if (!data || String(data.customer.id) !== id) return <Box sx={{ py: 8, textAlign: 'center' }}><CircularProgress /></Box>

  const { customer, orders } = data
  const order = orders.find((o) => String(o.id) === orderId)
  if (!order) {
    return (
      <Card sx={{ p: 4, textAlign: 'center' }}>
        <Typography color="text.secondary" sx={{ mb: 2 }}>This order was not found.</Typography>
        <Button variant="contained" onClick={() => nav('/customers')}>Back to customers</Button>
      </Card>
    )
  }

  const others = orders.filter((o) => o.id !== order.id)
  const paid = order.payments.reduce((s, p) => s + Number(p.amount), 0)
  const waived = Number(order.waived_amount) || 0
  const due = Math.round((Number(order.total) - paid - waived) * 100) / 100
  // the activity entries that name this order (the exact number, so OC-1 does not match OC-10)
  const mentions = new RegExp(`${order.order_no}(?![0-9])`)
  const activity = (customer.timelines ?? [])
    .filter((t) => order.order_no && mentions.test(t.remarks || ''))
    .sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at))
  // only what was filled in
  const details = [
    ['Sales person', order.sales_person], ['Store', order.store], ['Cash counter', order.cash_counter],
    ['Handed over by', order.verified_by], ['GST no.', order.gst_no],
  ].filter(([, v]) => v) as [string, string][]

  // the lead and its conversation belong to lead orders only; a direct sale had no lead
  const hasLead = order.sale_type !== 'direct'
  const openConversation = () => nav(`/leads/${customer.id}`)
  const methods = [...new Set(order.payments.map((p) => paymentLine(p)))].join(', ')
  const followup = customer.followup_date ? String(customer.followup_date).slice(0, 10) : ''

  return (
    <Box sx={{ width: '100%', pb: 1 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1.5, flexWrap: 'wrap' }}>
        <IconButton onClick={() => nav(-1)} aria-label="Back" sx={{ border: 1, borderColor: 'divider', bgcolor: 'background.paper' }}><ArrowBackIcon /></IconButton>
        <Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, flexWrap: 'wrap' }}>
            <Typography variant="h5" sx={{ fontWeight: 800 }}>{order.order_no}</Typography>
            <OrderTypeChip order={order} />
          </Box>
          <Typography variant="body2" color="text.secondary">Ordered on {prettyDate(order.order_date)} by {order.name}</Typography>
        </Box>
        <Box sx={{ flex: 1 }} />
        {hasLead && <Button variant="outlined" startIcon={<ForumIcon />} onClick={openConversation}>Conversation history</Button>}
        <Button variant="contained" startIcon={<ShareIcon />} onClick={() => setPreview(order)}>Preview and share</Button>
      </Box>

      <Box sx={{ display: 'grid', gap: 1.5, mb: 1.5, gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(4, minmax(0, 1fr))' } }}>
        <Figure label="Order total" value={money(order.total)} color="#2F4A6D" />
        <Figure label="Paid" value={money(paid)} color="#3A8F6B" />
        <Figure label={due > 0 ? 'Balance due' : waived > 0 ? 'Waived' : 'Balance'} value={due > 0 ? money(due) : waived > 0 ? money(waived) : 'Fully settled'} color={due > 0 ? '#C8963E' : '#3A8F6B'} />
        <Figure label="Paid by" value={methods || '—'} color="#7C5CBF" />
      </Box>

      <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 2fr) minmax(320px, 1fr)' } }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, minWidth: 0 }}>
          <Card sx={{ overflow: 'hidden' }}>
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow><TableCell>Item</TableCell><TableCell align="center">Qty / unit</TableCell><TableCell align="right">Amount</TableCell></TableRow>
                </TableHead>
                <TableBody>
                  {order.items.map((i, n) => (
                    <TableRow key={n}>
                      <TableCell sx={{ fontWeight: 600, py: 1.25 }}>{i.particulars}</TableCell>
                      <TableCell align="center">{i.unit || '—'}</TableCell>
                      <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>{money(i.amount)}</TableCell>
                    </TableRow>
                  ))}
                  <TableRow>
                    <TableCell colSpan={2} sx={{ fontWeight: 800, border: 0 }}>Total</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 800, border: 0, whiteSpace: 'nowrap' }}>{money(order.total)}</TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </TableContainer>
          </Card>

          <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' } }}>
            <Panel title="Payments">
              {order.payments.map((p, n) => (
                <Line key={n} label={`${paymentLine(p)}${p.reference ? ` · ${p.reference}` : ''}`} value={money(p.amount)} />
              ))}
              {waived > 0 && <Line label="Waived" value={money(waived)} />}
              <Box sx={{ borderTop: 1, borderColor: 'divider', mt: 0.5 }}>
                <Line strong label="Paid" value={money(paid)} />
              </Box>
            </Panel>
            <Panel title="Sale details">
              {details.map(([label, value]) => <Line key={label} label={label} value={value} />)}
              {!!order.offers?.length && <Line label="Offers" value={order.offers.join(', ')} />}
              {order.notes && <Line label="Notes" value={order.notes} />}
              {!details.length && !order.offers?.length && !order.notes && <Typography variant="body2" color="text.secondary">Nothing more was recorded.</Typography>}
            </Panel>
          </Box>

          {others.length > 0 && (
            <Panel title={`Other orders by this customer (${others.length})`}>
              {others.map((o, n) => (
                <Box key={o.id} onClick={() => nav(`/leads/${customer.id}/orders/${o.id}`)} role="button" tabIndex={0}
                  onKeyDown={(e) => { if (e.key === 'Enter') nav(`/leads/${customer.id}/orders/${o.id}`) }}
                  sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap', py: 1, cursor: 'pointer', borderTop: n ? 1 : 0, borderColor: 'divider', '&:hover': { bgcolor: 'action.hover' } }}>
                  <Typography variant="body2" color="primary" sx={{ fontWeight: 700 }}>{o.order_no}</Typography>
                  <OrderTypeChip order={o} />
                  <Typography variant="body2" color="text.secondary">{prettyDate(o.order_date)} · {o.items[0]?.particulars}</Typography>
                  <Typography variant="body2" sx={{ ml: 'auto', fontWeight: 700 }}>{money(o.total)}</Typography>
                </Box>
              ))}
            </Panel>
          )}
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, minWidth: 0 }}>
          <Panel title="Customer">
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
              <Avatar sx={{ bgcolor: 'primary.main', fontWeight: 700 }}>{order.name.charAt(0).toUpperCase()}</Avatar>
              <Box sx={{ minWidth: 0, flex: 1 }}>
                <Typography noWrap sx={{ fontWeight: 700 }}>{order.name}</Typography>
                <Typography variant="body2" color="text.secondary">{order.mobile}</Typography>
              </Box>
              <IconButton color="success" aria-label="Send WhatsApp message" onClick={() => setMessage(customer)}><WhatsAppIcon /></IconButton>
              <IconButton aria-label="Call" href={`tel:${order.mobile}`}><CallIcon /></IconButton>
            </Box>
            {order.address && <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>{order.address}</Typography>}
          </Panel>

          {hasLead && (
            <Panel title="Lead" action={<StatusChip status={customer.status} />}>
              <Line label="Interested in" value={customer.interested_product || '—'} />
              <Line label="Next follow-up" value={followup ? prettyDate(followup) : 'Not scheduled'} />
              <Line label="Executive" value={customer.executive?.name || '—'} />
              <Button fullWidth variant="outlined" startIcon={<ForumIcon />} endIcon={<ChevronRightIcon />} onClick={openConversation} sx={{ mt: 1 }}>
                View full conversation
              </Button>
            </Panel>
          )}

          {activity.length > 0 && (
            <Panel title="Order history">
              {activity.map((t, n) => (
                <Box key={t.id} sx={{ display: 'flex', gap: 1.25, py: 0.75, borderTop: n ? 1 : 0, borderColor: 'divider' }}>
                  <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: 'primary.main', mt: 0.75, flexShrink: 0 }} />
                  <Box sx={{ minWidth: 0 }}>
                    <Typography variant="body2" sx={{ wordBreak: 'break-word' }}>{t.remarks}</Typography>
                    <Typography variant="caption" color="text.secondary">
                      {new Date(t.created_at).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                      {t.creator?.name ? ` · ${t.creator.name}` : ''}
                    </Typography>
                  </Box>
                </Box>
              ))}
            </Panel>
          )}
        </Box>
      </Box>

      <OrderPreviewDialog order={preview} onClose={() => setPreview(null)} />
      <WhatsAppDialog lead={message} onClose={() => setMessage(null)} onSent={load} />
    </Box>
  )
}
