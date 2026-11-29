import { useEffect, useState } from 'react'
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, Typography } from '@mui/material'
import CloseIcon from '@mui/icons-material/Close'
import DownloadIcon from '@mui/icons-material/Download'
import PrintIcon from '@mui/icons-material/Print'
import ShareIcon from '@mui/icons-material/Share'
import WhatsAppIcon from '@mui/icons-material/WhatsApp'
import type { LeadOrder } from '../orderHtml'
import { orderMessage, orderPdf, orderScreenHtml } from '../orderPdf'
import { printOrder } from '../orderPrint'
import { useFeedback } from './Feedback'

const download = (file: File) => {
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url
  a.download = file.name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

const isPhone = () => /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)

/**
 * Preview of the Order Confirmation sheet with sharing. Nothing is addressed to a particular number:
 * WhatsApp (or the share sheet) asks who to send it to.
 */
export default function OrderPreviewDialog({ order, onClose }: { order: LeadOrder | null; onClose: () => void }) {
  const { notify } = useFeedback()
  const [file, setFile] = useState<File | null>(null)
  const [failed, setFailed] = useState(false)

  // the PDF is prepared as soon as the preview opens: browsers only allow sharing directly on a click
  useEffect(() => {
    setFile(null)
    setFailed(false)
    if (!order) return
    let live = true
    orderPdf(order).then((f) => live && setFile(f)).catch(() => live && setFailed(true))
    return () => { live = false }
  }, [order])

  if (!order) return null

  const canShareFile = !!file && !!navigator.canShare?.({ files: [file] })

  const share = async () => {
    if (!file) return
    try {
      await navigator.share({ files: [file], text: orderMessage(order) })
    } catch (e) {
      if ((e as Error)?.name !== 'AbortError') notify('Could not open sharing. Use the WhatsApp button instead.', 'error')
    }
  }

  const whatsapp = () => {
    // a phone's share sheet can attach the PDF itself
    if (isPhone() && canShareFile) { share(); return }
    // WhatsApp links cannot carry a file: download it, then let the user pick any chat and attach it
    if (file) download(file)
    window.open(`https://wa.me/?text=${encodeURIComponent(orderMessage(order))}`, '_blank', 'noopener')
  }

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="md">
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <Box sx={{ flex: 1 }}>
          Order {order.order_no}
          <Typography variant="body2" color="text.secondary">{order.name}</Typography>
        </Box>
        <IconButton onClick={onClose} aria-label="Close"><CloseIcon /></IconButton>
      </DialogTitle>
      <DialogContent dividers sx={{ p: 0, bgcolor: 'action.hover' }}>
        <Box sx={{ overflow: 'auto', p: 2 }}>
          <Box component="iframe" title="Order preview" srcDoc={orderScreenHtml(order)}
            sx={{ display: 'block', mx: 'auto', width: 794, height: { xs: '55vh', md: '62vh' }, border: 0, bgcolor: '#fff', boxShadow: 2 }} />
        </Box>
      </DialogContent>
      <Box sx={{ px: 3, pt: 1.5 }}>
        {failed
          ? <Alert severity="error">Could not create the PDF. You can still print it, or send the text on WhatsApp.</Alert>
          : !isPhone() && <Typography variant="caption" color="text.secondary">On a computer, WhatsApp downloads the PDF first. Choose a chat and attach the file.</Typography>}
      </Box>
      <DialogActions sx={{ px: 3, pb: 2, flexWrap: 'wrap', gap: 1 }}>
        <Button startIcon={<PrintIcon />} sx={{ mr: 'auto' }} onClick={() => { if (!printOrder(order)) notify('Allow pop-ups to print the order', 'error') }}>Print</Button>
        <Button startIcon={<DownloadIcon />} disabled={!file} onClick={() => file && download(file)}>Download PDF</Button>
        {canShareFile && <Button variant="outlined" startIcon={<ShareIcon />} onClick={share}>Share PDF</Button>}
        <Button variant="contained" color="success" startIcon={<WhatsAppIcon />} disabled={!file && !failed} onClick={whatsapp}>
          {!file && !failed ? 'Preparing…' : 'Share on WhatsApp'}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
