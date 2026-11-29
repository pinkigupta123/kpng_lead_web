import { useCallback, useEffect, useState } from 'react'
import {
  Alert, Box, Button, Card, Chip, IconButton, InputAdornment, LinearProgress, Paper, Table, TableBody, TableCell, TableContainer,
  TableHead, TablePagination, TableRow, TextField, Tooltip, Typography,
} from '@mui/material'
import AddIcon from '@mui/icons-material/Add'
import SearchIcon from '@mui/icons-material/Search'
import VisibilityIcon from '@mui/icons-material/Visibility'
import { useNavigate } from 'react-router-dom'
import ShareIcon from '@mui/icons-material/Share'
import api, { errMsg } from '../api/client'
import OrderPreviewDialog from '../components/OrderPreviewDialog'
import { useSaleFlow } from '../components/SaleFlow'
import { METHOD_LABEL, money, type LeadOrder } from '../orderHtml'
import { useAuth } from '../store/auth'
import { localDate } from '../dates'

type Row = LeadOrder & { executive: string | null; sold_by: string | null; can_view: boolean }

const prettyDate = (d: string) =>
  new Date(`${String(d).slice(0, 10)}T00:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })

type Period = 'all' | 'today' | '7d' | 'month'
const PERIODS: { value: Period; label: string }[] = [
  { value: 'all', label: 'All time' }, { value: 'today', label: 'Today' }, { value: '7d', label: 'Last 7 days' }, { value: 'month', label: 'This month' },
]
/** First day of the period as YYYY-MM-DD (localDate takes a number of days from today). */
const periodStart = (p: Period) => {
  if (p === 'all') return undefined
  if (p === 'today') return localDate()
  if (p === '7d') return localDate(-6)
  return localDate(1 - new Date().getDate())
}

/** Every direct sale, newest first, with the button that starts a new one. */
export default function DirectSales() {
  const admin = useAuth((s) => s.user)?.role === 'super_admin'
  const nav = useNavigate()
  const { openDirectSale } = useSaleFlow()
  const [period, setPeriod] = useState<Period>('all')
  const [amount, setAmount] = useState(0)
  const [search, setSearch] = useState('')
  const [debounced, setDebounced] = useState('')
  const [page, setPage] = useState(0)
  const [rows, setRows] = useState<Row[]>([])
  const [total, setTotal] = useState(0)
  const [perPage, setPerPage] = useState(15)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [preview, setPreview] = useState<LeadOrder | null>(null)
  const [reload, setReload] = useState(0)
  const refresh = useCallback(() => setReload((n) => n + 1), [])

  useEffect(() => {
    const t = setTimeout(() => { setDebounced(search.trim()); setPage(0) }, 350)
    return () => clearTimeout(t)
  }, [search])

  useEffect(() => {
    let live = true
    setLoading(true)
    api.get('/lead/direct-sales', { params: { page: page + 1, search: debounced || undefined, from: periodStart(period) } })
      .then((r) => {
        if (!live) return
        setRows(r.data.data); setTotal(r.data.total); setAmount(r.data.amount); setPerPage(r.data.per_page); setError('')
      })
      .catch((e) => live && setError(errMsg(e, 'Could not load the direct sales.')))
      .finally(() => live && setLoading(false))
    return () => { live = false }
  }, [page, debounced, period, reload])

  const startSale = () => openDirectSale({ onDone: () => { setPage(0); refresh() } })

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, height: { lg: '100%' } }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1.25 }}>
        <TextField size="small" placeholder="Search name, mobile or order no.…" value={search} onChange={(e) => setSearch(e.target.value)}
          sx={{ width: { xs: '100%', sm: 320 } }}
          slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchIcon /></InputAdornment> } }} />
        <Button variant="contained" startIcon={<AddIcon />} onClick={startSale}>New direct sale</Button>
      </Box>

      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
        {PERIODS.map((p) => (
          <Chip key={p.value} label={p.label} clickable color={period === p.value ? 'primary' : 'default'} variant={period === p.value ? 'filled' : 'outlined'}
            onClick={() => { setPeriod(p.value); setPage(0) }} />
        ))}
      </Box>

      <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, minmax(0, 1fr))' } }}>
        {[
          { label: 'Orders', value: String(total) },
          { label: 'Sales value', value: money(amount) },
          { label: 'Average order', value: money(total ? amount / total : 0) },
        ].map((s) => (
          <Card key={s.label} sx={{ px: 2, py: 1.25 }}>
            <Typography variant="body2" color="text.secondary">{s.label}</Typography>
            <Typography sx={{ fontWeight: 800, fontSize: '1.3rem' }}>{error ? '—' : s.value}</Typography>
          </Card>
        ))}
      </Box>

      {error && <Alert severity="error" action={<Button size="small" onClick={refresh}>Retry</Button>}>{error}</Alert>}

      <Paper sx={{ overflow: 'hidden', display: 'flex', flexDirection: 'column', flex: 1, minHeight: 380 }}>
        {loading && <LinearProgress />}
        {/* with no rows the table is only its header, and the message takes the rest of the height */}
        <TableContainer sx={{ flex: rows.length ? 1 : 'none', minHeight: 0, opacity: loading ? 0.5 : 1 }}>
          <Table stickyHeader>
            <TableHead>
              <TableRow>
                <TableCell>Order no.</TableCell><TableCell>Date</TableCell><TableCell>Customer</TableCell><TableCell>Items</TableCell>
                <TableCell align="right">Amount</TableCell><TableCell>Payment</TableCell>
                {admin && <TableCell>Sold by</TableCell>}
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((o) => (
                <TableRow key={o.id} hover sx={{ cursor: 'pointer' }} onClick={() => setPreview(o)}>
                  <TableCell sx={{ fontWeight: 700, whiteSpace: 'nowrap' }}>{o.order_no}</TableCell>
                  <TableCell sx={{ whiteSpace: 'nowrap' }}>{prettyDate(o.order_date)}</TableCell>
                  <TableCell>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>{o.name}</Typography>
                    <Typography variant="caption" color="text.secondary">{o.mobile}</Typography>
                  </TableCell>
                  <TableCell sx={{ maxWidth: 260 }}>
                    <Typography variant="body2" noWrap>{o.items[0]?.particulars}</Typography>
                    {o.items.length > 1 && <Typography variant="caption" color="text.secondary">+{o.items.length - 1} more</Typography>}
                  </TableCell>
                  <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                    <Typography variant="body2" sx={{ fontWeight: 700 }}>{money(o.total)}</Typography>
                    {Number(o.waived_amount) > 0 && <Typography variant="caption" color="text.secondary">Waived {money(o.waived_amount)}</Typography>}
                  </TableCell>
                  <TableCell>{[...new Set(o.payments.map((p) => METHOD_LABEL[p.method] || p.method))].join(', ')}</TableCell>
                  {admin && <TableCell>{o.sold_by || '—'}</TableCell>}
                  <TableCell align="right" sx={{ whiteSpace: 'nowrap' }} onClick={(e) => e.stopPropagation()}>
                    <Tooltip title="Preview and share"><IconButton size="small" onClick={() => setPreview(o)}><ShareIcon fontSize="small" /></IconButton></Tooltip>
                    <Tooltip title={o.can_view ? 'View order' : `Customer of ${o.executive || 'another executive'}`}>
                      <span>
                        <IconButton size="small" aria-label="View order" disabled={!o.can_view} onClick={() => nav(`/leads/${o.customer_id}/orders/${o.id}`)}>
                          <VisibilityIcon fontSize="small" />
                        </IconButton>
                      </span>
                    </Tooltip>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
        {!rows.length && (
          <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', gap: 1.5, p: 3 }}>
            {!loading && !error && (
              <>
                <Typography color="text.secondary">
                  {debounced ? 'No direct sale matches this search.' : period !== 'all' ? 'No direct sales in this period.' : 'No direct sales yet.'}
                </Typography>
                {!debounced && <Button variant="outlined" startIcon={<AddIcon />} onClick={startSale}>New direct sale</Button>}
              </>
            )}
          </Box>
        )}
        <TablePagination component="div" count={total} page={page} onPageChange={(_, p) => setPage(p)} rowsPerPage={perPage} rowsPerPageOptions={[]} />
      </Paper>

      <OrderPreviewDialog order={preview} onClose={() => setPreview(null)} />
    </Box>
  )
}
