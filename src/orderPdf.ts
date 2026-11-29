import { money, orderHtml, type LeadOrder } from './orderHtml'

/** A4 at 96 dpi; the sheet's print margin (14mm) is applied as padding, since @page does not apply on screen. */
const PAGE_W = 794
const PAGE_MARGIN = 53

export const orderScreenHtml = (order: LeadOrder) =>
  orderHtml(order).replace('</style>', `  @media screen { html { background: #fff; } body { padding: ${PAGE_MARGIN}px; } }\n</style>`)

export const orderFileName = (order: LeadOrder) =>
  `Order_${(order.order_no || order.name).replace(/[^A-Za-z0-9-]+/g, '_')}.pdf`

/** Plain, informative text that goes with the sheet. */
export const orderMessage = (order: LeadOrder, company = 'KPNG Technologies') =>
  [
    `*Order Confirmation ${order.order_no || ''}*`.trim(),
    `Customer: ${order.name}`,
    `Date: ${String(order.order_date).slice(0, 10).split('-').reverse().join('-')}`,
    '',
    ...order.items.map((i, n) => `${n + 1}. ${i.particulars} - ${money(i.amount)}`),
    '',
    `Total: ${money(order.total)}`,
    ...(Number(order.waived_amount) > 0 ? [`Waived: ${money(order.waived_amount)}`] : []),
    '',
    `Thank you,\n${company}`,
  ].join('\n')

/** Renders the Order Confirmation sheet to a PDF in the browser. */
export async function orderPdf(order: LeadOrder): Promise<File> {
  // loaded only when needed, so the rest of the app does not download these libraries
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import('html2canvas'), import('jspdf')])

  const frame = document.createElement('iframe')
  frame.style.cssText = `position:fixed;left:-10000px;top:0;width:${PAGE_W}px;height:1123px;border:0`
  document.body.appendChild(frame)
  try {
    const doc = frame.contentDocument!
    doc.open()
    doc.write(orderScreenHtml(order))
    doc.close()
    const canvas = await html2canvas(doc.body, { scale: 2, backgroundColor: '#ffffff', windowWidth: PAGE_W })

    const pdf = new jsPDF({ unit: 'mm', format: 'a4' })
    const width = pdf.internal.pageSize.getWidth()
    const height = pdf.internal.pageSize.getHeight()
    const imageHeight = (canvas.height * width) / canvas.width
    const image = canvas.toDataURL('image/jpeg', 0.92)
    // a long order continues on further pages (2mm of tolerance avoids an empty last page)
    for (let offset = 0; offset === 0 || offset < imageHeight - 2; offset += height) {
      if (offset) pdf.addPage()
      pdf.addImage(image, 'JPEG', 0, -offset, width, imageHeight)
    }
    return new File([pdf.output('blob')], orderFileName(order), { type: 'application/pdf' })
  } finally {
    frame.remove()
  }
}
