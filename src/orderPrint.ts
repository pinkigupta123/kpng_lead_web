import { orderHtml, type LeadOrder } from './orderHtml'
import { orderFileName } from './orderPdf'

const FRAME_ID = 'order-print-frame'

/** Up to this many items the sheet is sure to fit on one page. */
const ONE_PAGE_ITEMS = 15

/**
 * Prints the Order Confirmation sheet without leaving the screen (no new tab): it is loaded into a hidden frame and
 * only that frame is printed. The browser's print window also offers "Save as PDF".
 */
export function printOrder(order: LeadOrder) {
  document.getElementById(FRAME_ID)?.remove()

  let html = orderHtml(order)
  if (order.items.length <= ONE_PAGE_ITEMS) {
    // without a page margin the browser leaves out its own date / address header; the space comes from padding
    html = html.replace('</style>', '  @page { margin: 0; }\n  @media print { body { padding: 14mm; } }\n</style>')
  }

  const frame = document.createElement('iframe')
  frame.id = FRAME_ID
  frame.setAttribute('aria-hidden', 'true')
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0'
  frame.onload = () => {
    const win = frame.contentWindow
    if (!win) return
    const title = document.title
    document.title = orderFileName(order).replace(/\.pdf$/, '') // suggested file name for "Save as PDF"
    win.onafterprint = () => { document.title = title; frame.remove() }
    win.focus()
    win.print()
  }
  frame.srcdoc = html
  document.body.appendChild(frame)
}
