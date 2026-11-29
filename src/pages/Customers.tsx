import { useEffect, useState } from 'react'
import {
  Alert, Box, Button, Chip, IconButton, InputAdornment, LinearProgress, MenuItem, Paper, Table, TableBody, TableCell,
  TableContainer, TableHead, TablePagination, TableRow, TextField, Tooltip, Typography,
} from '@mui/material'
import CallIcon from '@mui/icons-material/Call'
import SearchIcon from '@mui/icons-material/Search'
import VisibilityIcon from '@mui/icons-material/Visibility'
import WhatsAppIcon from '@mui/icons-material/WhatsApp'
import { useNavigate } from 'react-router-dom'
import api, { errMsg } from '../api/client'
import StatusChip from '../components/StatusChip'
import WhatsAppDialog from '../components/WhatsAppDialog'
import { money } from '../orderHtml'
import { useAuth } from '../store/auth'
import type { Customer, User } from '../types'

type CustomerType = 'all' | 'lead' | 'direct'
const TYPES: { value: CustomerType; label: string }[] = [
  { value: 'all', label: 'All customers' }, { value: 'lead', label: 'From leads' }, { value: 'direct', label: 'Direct sale' },
]

/** What the customer is now, and how they got here. */
function typeOf(c: Customer): { label: string; color: 'warning' | 'primary'; history: string } {
  if (c.is_direct) return { label: 'Direct sale', color: 'warning', history: '' }
  if (c.first_order_type === 'direct') return { label: 'Lead', color: 'primary', history: 'First bought by direct sale, then enquired' }
  return { label: 'Lead', color: 'primary', history: c.direct_orders_count ? 'Also bought by direct sale' : '' }
}

/**
 * Everyone a user has added, whether as a lead or through a direct sale, with quick ways to contact them.
 * The server limits a sales executive to their own customers; a super admin can pick an executive.
 */
export default function Customers() {
  const nav = useNavigate()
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
                <TableCell>Customer</TableCell><TableCell>Type</TableCell><TableCell>Status</TableCell>
                <TableCell align="right">Orders</TableCell><TableCell>Added on</TableCell>
                {admin && <TableCell>Executive</TableCell>}
                <TableCell align="right">Contact</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((c) => (
                <TableRow key={c.id} hover sx={{ cursor: 'pointer' }} onClick={() => nav(`/leads/${c.id}`)}>
                  <TableCell>
                    <Typography variant="body2" sx={{ fontWeight: 700 }}>{c.name}</Typography>
                    <Typography variant="caption" color="text.secondary">{c.mobile}</Typography>
                  </TableCell>
                  <TableCell>
                    <Chip size="small" variant="outlined" label={typeOf(c).label} color={typeOf(c).color} />
                    {typeOf(c).history && <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>{typeOf(c).history}</Typography>}
                  </TableCell>
                  <TableCell><StatusChip status={c.status} /></TableCell>
                  <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                    {c.orders_count ? (
                      <>
                        <Typography variant="body2" sx={{ fontWeight: 700 }}>{money(c.orders_total)}</Typography>
                        <Typography variant="caption" color="text.secondary">{c.orders_count} order{c.orders_count === 1 ? '' : 's'}</Typography>
                      </>
                    ) : '—'}
                  </TableCell>
                  <TableCell sx={{ whiteSpace: 'nowrap' }}>{new Date(c.created_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</TableCell>
                  {admin && <TableCell>{c.executive?.name || '—'}</TableCell>}
                  <TableCell align="right" sx={{ whiteSpace: 'nowrap' }} onClick={(e) => e.stopPropagation()}>
                    <Tooltip title="Send WhatsApp message"><IconButton size="small" color="success" onClick={() => setMessage(c)}><WhatsAppIcon fontSize="small" /></IconButton></Tooltip>
                    <Tooltip title="Call"><IconButton size="small" href={`tel:${c.mobile}`}><CallIcon fontSize="small" /></IconButton></Tooltip>
                    <Tooltip title="View details"><IconButton size="small" onClick={() => nav(`/leads/${c.id}`)}><VisibilityIcon fontSize="small" /></IconButton></Tooltip>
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
    </Box>
  )
}
