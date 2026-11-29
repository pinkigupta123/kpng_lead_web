import { useCallback, useEffect, useState } from 'react'
import { Alert, Avatar, Box, Button, Card, Drawer, IconButton, LinearProgress, Link, Tooltip, Typography } from '@mui/material'
import CallIcon from '@mui/icons-material/Call'
import CloseIcon from '@mui/icons-material/Close'
import EventIcon from '@mui/icons-material/Event'
import ShareIcon from '@mui/icons-material/Share'
import WhatsAppIcon from '@mui/icons-material/WhatsApp'
import { useNavigate } from 'react-router-dom'
import api, { errMsg } from '../api/client'
import { localDate } from '../dates'
import { money, paymentLine, type LeadOrder } from '../orderHtml'
import type { Customer } from '../types'
import OrderPreviewDialog from './OrderPreviewDialog'
import { prettyDate } from './OrderLinks'
import StatusChip from './StatusChip'
import WhatsAppDialog from './WhatsAppDialog'

const OPEN_LEAD = ['new', 'contacted', 'follow-up', 'interested']

const Section = ({ title, aside, children }: { title: string; aside?: string; children: React.ReactNode }) => (
  <Box>
    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', mb: 0.75, px: 0.25 }}>
      <Typography variant="overline" color="text.secondary" sx={{ fontWeight: 700 }}>{title}</Typography>
      {aside && <Typography variant="body2" sx={{ fontWeight: 700 }}>{aside}</Typography>}
    </Box>
    <Card sx={{ overflow: 'hidden' }}>{children}</Card>
  </Box>
)

const Figure = ({ label, value }: { label: string; value: React.ReactNode }) => (
  <Card sx={{ px: 1.5, py: 1.25, minWidth: 0 }}>
    <Typography variant="caption" color="text.secondary">{label}</Typography>
    <Box sx={{ fontWeight: 800, fontSize: '1.15rem', lineHeight: 1.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{value}</Box>
  </Card>
)

/** The enquiry still being worked on, with a link to the full lead. */
function OngoingLead({ customer: c, onOpen }: { customer: Customer; onOpen: () => void }) {
  const followup = c.followup_date ? String(c.followup_date).slice(0, 10) : ''
  const overdue = !!followup && followup < localDate()
  const facts = [c.lead_source && `From ${c.lead_source}`, [c.device_brand, c.device_model].filter(Boolean).join(' ')].filter(Boolean).join(' · ')
  return (
    <Section title="Ongoing lead">
      <Box sx={{ p: 2, borderLeft: 4, borderColor: 'warning.main' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
          <Box sx={{ flex: 1, minWidth: 180 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
              <Typography sx={{ fontWeight: 700 }}>{c.interested_product || 'Enquiry'}</Typography>
              <StatusChip status={c.status} />
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mt: 0.75, color: overdue ? 'error.main' : 'text.secondary' }}>
              <EventIcon sx={{ fontSize: 17 }} />
              <Typography variant="body2" sx={{ fontWeight: overdue ? 700 : 400 }}>
                {followup ? `Follow-up ${prettyDate(followup)}${overdue ? ' (overdue)' : ''}` : 'No follow-up scheduled'}
              </Typography>
            </Box>
            {facts && <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>{facts}</Typography>}
          </Box>
          <Button size="small" variant="contained" onClick={onOpen}>Open lead</Button>
        </Box>
        {c.customer_query && (
          <Typography variant="body2" sx={{ mt: 1.25, p: 1.25, borderRadius: 1, bgcolor: 'action.hover', whiteSpace: 'pre-wrap' }}>{c.customer_query}</Typography>
        )}
      </Box>
    </Section>
  )
}

/** A customer at a glance: who they are, the lead in progress and the orders they placed. */
export default function CustomerViewDrawer({ customer, onClose }: { customer: Customer | null; onClose: () => void }) {
  const nav = useNavigate()
  const [orders, setOrders] = useState<LeadOrder[] | null>(null)
  const [error, setError] = useState('')
  const [preview, setPreview] = useState<LeadOrder | null>(null)
  const [message, setMessage] = useState<Customer | null>(null)
  const id = customer?.id

  const load = useCallback(() => {
    if (!id) return
    let live = true
    setOrders(null)
    setError('')
    api.get(`/lead/customers/${id}/order`)
      .then((r) => live && setOrders(r.data?.orders ?? (r.data?.order ? [r.data.order] : [])))
      .catch((e) => live && setError(errMsg(e, 'Could not load the orders.')))
    return () => { live = false }
  }, [id])

  useEffect(() => load(), [load])

  const go = (path: string) => { onClose(); nav(path) }
  // the two kinds of order are listed separately
  const groups = [
    { title: 'Lead orders', rows: (orders || []).filter((o) => o.sale_type !== 'direct') },
    { title: 'Direct sale orders', rows: (orders || []).filter((o) => o.sale_type === 'direct') },
  ].filter((g) => g.rows.length)
  const sum = (rows: LeadOrder[]) => rows.reduce((s, o) => s + Number(o.total), 0)

  // only what is known about the customer
  const details = customer ? ([
    ['Mobile', customer.mobile], ['Email', customer.email], ['Company', customer.company], ['City', customer.city],
    ['Added by', customer.executive?.name], ['Added on', prettyDate(customer.created_at)],
  ].filter(([, v]) => v) as [string, string][]) : []

  return (
    <Drawer anchor="right" open={!!customer} onClose={onClose}
      slotProps={{ paper: { sx: { width: { xs: '100%', sm: 600 }, bgcolor: 'background.default' } } }}>
      {customer && (
        <>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, px: 2.5, py: 1.5, borderBottom: 1, borderColor: 'divider', position: 'sticky', top: 0, flexShrink: 0, bgcolor: 'background.paper', zIndex: 10 }}>
            <Avatar sx={{ width: 44, height: 44, bgcolor: 'primary.main', fontWeight: 700 }}>{customer.name.charAt(0).toUpperCase()}</Avatar>
            <Box sx={{ minWidth: 0, flex: 1 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Typography variant="h6" noWrap sx={{ fontWeight: 700 }}>{customer.name}</Typography>
              </Box>
            </Box>
            <Tooltip title="Send WhatsApp message"><IconButton color="success" onClick={() => setMessage(customer)}><WhatsAppIcon /></IconButton></Tooltip>
            <Tooltip title="Call"><IconButton href={`tel:${customer.mobile}`}><CallIcon /></IconButton></Tooltip>
            <IconButton onClick={onClose} aria-label="Close"><CloseIcon /></IconButton>
          </Box>

          <Box sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1.75 }}>
            {details.length > 0 && (
              <Section title="Customer details">
                <Box sx={{ display: 'grid', gap: 1.5, p: 2, gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
                  {details.map(([label, value]) => (
                    <Box key={label} sx={{ minWidth: 0 }}>
                      <Typography variant="caption" color="text.secondary">{label}</Typography>
                      <Typography variant="body2" sx={{ fontWeight: 600, wordBreak: 'break-word' }}>{value}</Typography>
                    </Box>
                  ))}
                </Box>
              </Section>
            )}

            <Box sx={{ display: 'grid', gap: 1.25, gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
              <Figure label="Orders" value={orders ? orders.length : '—'} />
              <Figure label="Total purchases" value={orders ? money(sum(orders)) : '—'} />
            </Box>

            {!customer.is_direct && OPEN_LEAD.includes(customer.status) && (
              <OngoingLead customer={customer} onOpen={() => go(`/leads/${customer.id}`)} />
            )}

            {error && <Alert severity="error" action={<Button size="small" onClick={load}>Retry</Button>}>{error}</Alert>}
            {!orders && !error && <LinearProgress />}
            {orders && !orders.length && <Typography color="text.secondary" sx={{ px: 0.25 }}>No orders yet.</Typography>}
            {groups.map((g) => (
              <Section key={g.title} title={`${g.title} (${g.rows.length})`} aside={money(sum(g.rows))}>
                {g.rows.map((o, n) => (
                  <Box key={o.id} sx={{ display: 'flex', alignItems: 'center', gap: 1.5, px: 2, py: 1.25, borderTop: n ? 1 : 0, borderColor: 'divider' }}>
                    <Box sx={{ minWidth: 0, flex: 1 }}>
                      <Link component="button" sx={{ fontWeight: 700 }} title="Open the order screen" onClick={() => go(`/leads/${customer.id}/orders/${o.id}`)}>{o.order_no}</Link>
                      <Typography variant="body2" noWrap>{o.items[0]?.particulars}{o.items.length > 1 ? ` +${o.items.length - 1} more` : ''}</Typography>
                      <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>
                        {prettyDate(o.order_date)} · {o.payments.map((p) => paymentLine(p)).join(', ')}
                      </Typography>
                    </Box>
                    <Typography sx={{ fontWeight: 800, whiteSpace: 'nowrap' }}>{money(o.total)}</Typography>
                    <Tooltip title="Preview and share">
                      <IconButton size="small" color="primary" aria-label={`Preview order ${o.order_no}`} onClick={() => setPreview(o)}><ShareIcon fontSize="small" /></IconButton>
                    </Tooltip>
                  </Box>
                ))}
              </Section>
            ))}

          </Box>
        </>
      )}
      <OrderPreviewDialog order={preview} onClose={() => setPreview(null)} />
      <WhatsAppDialog lead={message} onClose={() => setMessage(null)} />
    </Drawer>
  )
}
