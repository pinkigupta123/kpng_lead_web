import { useEffect, useState } from 'react'
import {
  Alert, Box, Button, Chip, IconButton, InputAdornment, LinearProgress, Link, MenuItem, Paper, Table, TableBody, TableCell,
  TableContainer, TableHead, TablePagination, TableRow, TextField, Tooltip, Typography,
} from '@mui/material'
import ArrowForwardIcon from '@mui/icons-material/ArrowForward'
import CallIcon from '@mui/icons-material/Call'
import SearchIcon from '@mui/icons-material/Search'
import VisibilityIcon from '@mui/icons-material/Visibility'
import WhatsAppIcon from '@mui/icons-material/WhatsApp'
import api, { errMsg } from '../api/client'
import StatusChip from '../components/StatusChip'
import OrderShareButton from '../components/OrderShareButton'
import CustomerViewDrawer from '../components/CustomerViewDrawer'
import WhatsAppDialog from '../components/WhatsAppDialog'
import { money } from '../orderHtml'
import { useAuth } from '../store/auth'
import { cameFromDirect, type Customer, type User } from '../types'

type CustomerType = 'all' | 'lead' | 'direct'
const TYPES: { value: CustomerType; label: string }[] = [
  { value: 'all', label: 'All customers' }, { value: 'lead', label: 'From leads' }, { value: 'direct', label: 'Direct sale' },
]

/**
 * How the customer came, in order: where they started first, then what followed.
 * e.g. "Direct sale -> Lead" bought directly and enquired later; "Lead -> Direct sale" the other way round.
 */
function Journey({ customer: c }: { customer: Customer }) {
  const direct = { label: 'Direct sale', color: 'warning' as const }
  const lead = { label: 'Lead', color: 'primary' as const }
  const steps = cameFromDirect(c)
    ? (c.is_direct ? [direct] : [direct, lead])
    : (c.direct_orders_count ? [lead, direct] : [lead])
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
      {steps.map((step, i) => (
        <Box key={step.label} sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
          {i > 0 && <ArrowForwardIcon sx={{ fontSize: 16, color: 'text.disabled' }} />}
          <Chip size="small" variant="outlined" color={step.color} label={step.label} />
        </Box>
      ))}
    </Box>
  )
}

/** Total value and number of orders; the details of each order are in the View panel. */
function OrderTotals({ customer: c, onOpen }: { customer: Customer; onOpen: () => void }) {
  const count = c.orders_count || 0
  return (
    <Box sx={{ display: 'inline-block', textAlign: 'right' }}>
      <Typography variant="body2" sx={{ fontWeight: 800 }}>{money(c.orders_total)}</Typography>
      <Link component="button" variant="caption" underline="hover" onClick={onOpen}>{count} order{count === 1 ? '' : 's'}</Link>
    </Box>
  )
}

/**
 * Everyone a user has added, whether as a lead or through a direct sale, with quick ways to contact them.
 * The server limits a sales executive to their own customers; a super admin can pick an executive.
 */
export default function Customers() {
  const admin = useAuth((s) => s.user)?.role === 'super_admin'
  const [search, setSearch] = useState('')
  const [debounced, setDebounced] = useState('')
  const [type, setType] = useState<CustomerType>('all')
  const [execId, setExecId] = useState('')
  const [execs, setExecs] = useState<User[]>([])
  const [page, setPage] = useState(0)
  const [rows, setRows] = useState<Customer[]>([])
  const [total, setTotal] = useState(0)
  const [perPage, setPerPage] = useState(15)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)
  const [message, setMessage] = useState<Customer | null>(null)
  const [viewing, setViewing] = useState<Customer | null>(null)

  useEffect(() => {
    const t = setTimeout(() => { setDebounced(search.trim()); setPage(0) }, 350)
    return () => clearTimeout(t)
  }, [search])

  useEffect(() => {
    if (!admin) return
    api.get('/lead/executives').then((r) => {
      const l = r.data?.data || r.data
      setExecs(Array.isArray(l) ? l : [])
    }).catch(() => {})
  }, [admin])

  useEffect(() => {
    let live = true
    setLoading(true)
    api.get('/lead/customers', {
      params: { page: page + 1, search: debounced || undefined, type: type === 'all' ? undefined : type, executive_id: execId || undefined },
    })
      .then((r) => {
        if (!live) return
        setRows(r.data.data)
        setTotal(r.data.meta?.total ?? r.data.total ?? r.data.data.length)
        setPerPage(r.data.meta?.per_page ?? r.data.per_page ?? 15)
        setError('')
      })
      .catch((e) => { if (live) { setRows([]); setTotal(0); setError(errMsg(e, 'Could not load the customers.')) } })
      .finally(() => live && setLoading(false))
    return () => { live = false }
  }, [page, debounced, type, execId, reload])

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, height: { lg: '100%' } }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1.25 }}>
        <TextField size="small" placeholder="Search name or mobile…" value={search} onChange={(e) => setSearch(e.target.value)}
          sx={{ width: { xs: '100%', sm: 320 } }}
          slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchIcon /></InputAdornment> } }} />
        {admin && (
          <TextField select size="small" label="Executive" value={execId} onChange={(e) => { setExecId(e.target.value); setPage(0) }} sx={{ width: { xs: '100%', sm: 220 } }}>
            <MenuItem value="">All executives</MenuItem>
            {execs.map((x) => <MenuItem key={x.id} value={String(x.id)}>{x.name}</MenuItem>)}
          </TextField>
        )}
      </Box>

      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center' }}>
        {TYPES.map((t) => (
          <Chip key={t.value} label={t.label} clickable color={type === t.value ? 'primary' : 'default'} variant={type === t.value ? 'filled' : 'outlined'}
            onClick={() => { setType(t.value); setPage(0) }} />
        ))}
        <Typography variant="body2" color="text.secondary" sx={{ ml: 'auto' }}>{total} customer{total === 1 ? '' : 's'}</Typography>
      </Box>

      {error && <Alert severity="error" action={<Button size="small" onClick={() => setReload((n) => n + 1)}>Retry</Button>}>{error}</Alert>}

      <Paper sx={{ overflow: 'hidden', display: 'flex', flexDirection: 'column', flex: 1, minHeight: 380 }}>
        {loading && <LinearProgress />}
        <TableContainer sx={{ flex: rows.length ? 1 : 'none', minHeight: 0, opacity: loading ? 0.5 : 1 }}>
          <Table stickyHeader>
            <TableHead>
              <TableRow>
                <TableCell>Customer</TableCell><TableCell>Came through</TableCell><TableCell>Lead status</TableCell>
                <TableCell align="right">Orders</TableCell><TableCell>Added on</TableCell>
                {admin && <TableCell>Executive</TableCell>}
                <TableCell align="right">Contact</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((c) => (
                <TableRow key={c.id} hover sx={{ cursor: 'pointer' }} onClick={() => setViewing(c)}>
                  <TableCell>
                    <Typography variant="body2" sx={{ fontWeight: 700 }}>{c.name}</Typography>
                    <Typography variant="caption" color="text.secondary">{c.mobile}</Typography>
                  </TableCell>
                  <TableCell><Journey customer={c} /></TableCell>
                  <TableCell>
                    {/* someone who only bought directly has no enquiry to follow */}
                    {c.is_direct ? <Typography variant="body2" color="text.secondary">No enquiry</Typography> : <StatusChip status={c.status} />}
                  </TableCell>
                  <TableCell align="right" sx={{ whiteSpace: 'nowrap' }} onClick={(e) => e.stopPropagation()}>
                    {c.orders_count ? <OrderTotals customer={c} onOpen={() => setViewing(c)} /> : '—'}
                  </TableCell>
                  <TableCell sx={{ whiteSpace: 'nowrap' }}>{new Date(c.created_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</TableCell>
                  {admin && <TableCell>{c.executive?.name || '—'}</TableCell>}
                  <TableCell align="right" sx={{ whiteSpace: 'nowrap' }} onClick={(e) => e.stopPropagation()}>
                    <Tooltip title="Send WhatsApp message"><IconButton size="small" color="success" onClick={() => setMessage(c)}><WhatsAppIcon fontSize="small" /></IconButton></Tooltip>
                    <OrderShareButton customerId={c.id} count={c.orders_count} />
                    <Tooltip title="Call"><IconButton size="small" href={`tel:${c.mobile}`}><CallIcon fontSize="small" /></IconButton></Tooltip>
                    <Tooltip title="View"><IconButton size="small" aria-label="View customer" onClick={() => setViewing(c)}><VisibilityIcon fontSize="small" /></IconButton></Tooltip>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
        {!rows.length && (
          <Box sx={{ flex: 1, display: 'grid', placeItems: 'center', textAlign: 'center', p: 3 }}>
            {!loading && !error && (
              <Typography color="text.secondary">
                {debounced || type !== 'all' || execId ? 'No customer matches these filters.' : 'No customers yet. They appear here when you add a lead or a direct sale.'}
              </Typography>
            )}
          </Box>
        )}
        <TablePagination component="div" count={total} page={page} onPageChange={(_, p) => setPage(p)} rowsPerPage={perPage} rowsPerPageOptions={[]} />
      </Paper>

      <WhatsAppDialog lead={message} onClose={() => setMessage(null)} />
      <CustomerViewDrawer customer={viewing} onClose={() => setViewing(null)} />
    </Box>
  )
}
