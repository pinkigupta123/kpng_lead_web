import { useEffect, useState } from 'react'
import { Box, Card, Typography } from '@mui/material'
import api from '../api/client'
import { money } from '../orderHtml'

interface Part { orders: number; amount: number }
interface Summary { lead: Part; direct: Part }

/** Dashboard row: order forms split into sales that came from leads and direct sales. */
export default function SalesSummary({ from, executiveId, branch, period }: { from?: string; executiveId?: string; branch?: string; period: string }) {
  const [data, setData] = useState<Summary | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let live = true
    api.get('/lead/sales-summary', { params: { from, executive_id: executiveId, branch } })
      .then((r) => { if (live) { setData(r.data); setFailed(false) } })
      .catch(() => live && setFailed(true))
    return () => { live = false }
  }, [from, executiveId, branch])

  const cards = data ? [
    { title: 'Sales from leads', part: data.lead, color: '#2F4A6D' },
    { title: 'Direct sales', part: data.direct, color: '#C8963E' },
    { title: 'Total sales', part: { orders: data.lead.orders + data.direct.orders, amount: data.lead.amount + data.direct.amount }, color: '#3A8F6B' },
  ] : []

  return (
    <Box sx={{ mb: 2 }}>
      <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>Sales · {period.toLowerCase()}</Typography>
      {failed && <Typography variant="body2" color="error">Could not load the sales figures.</Typography>}
      {!failed && (
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, minmax(0, 1fr))' } }}>
          {cards.map((c) => (
            <Card key={c.title} sx={{ p: 2, borderLeft: 4, borderLeftColor: c.color }}>
              <Typography variant="body2" color="text.secondary">{c.title}</Typography>
              <Typography sx={{ fontWeight: 800, fontSize: '1.4rem' }}>{money(c.part.amount)}</Typography>
              <Typography variant="caption" color="text.secondary">{c.part.orders} order{c.part.orders === 1 ? '' : 's'}</Typography>
            </Card>
          ))}
        </Box>
      )}
    </Box>
  )
}
