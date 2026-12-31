import { jsPDF } from 'jspdf'
import { BARBERSHOP_TIME_ZONE, formatBarbershopTime, getBarbershopDateKey } from './time.ts'

export type BookingReceipt = {
    id: string
    client: string
    professional: string
    service: string
    dataHora: string
    duration: number | null
    price: string | null
}

const green = '#047857'
const dark = '#172b26'
const muted = '#51635e'
const margin = 14
const width = 148 - margin * 2

function dateLabel(dataHora: string) {
    return new Intl.DateTimeFormat('pt-BR', {
        timeZone: BARBERSHOP_TIME_ZONE,
        day: '2-digit', month: '2-digit', year: 'numeric',
    }).format(new Date(dataHora))
}

function cleanText(value: string) {
    return value.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim()
}

export function formatReceiptPrice(price: string | null) {
    const amount = price?.match(/^R\$\s*(\d+(?:[.,]\d{1,2})?)$/)?.[1]
    if (!amount) return 'Consulte a barbearia'
    return new Intl.NumberFormat('pt-BR', {
        style: 'currency', currency: 'BRL',
    }).format(Number(amount.replace(',', '.'))).replace(/\u00a0/g, ' ')
}

export function bookingReceiptFilename(receipt: BookingReceipt) {
    const firstName = cleanText(receipt.client).split(' ')[0]
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9]/g, '').slice(0, 35) || 'Cliente'
    const date = getBarbershopDateKey(receipt.dataHora).split('-').reverse().join('-')
    const time = formatBarbershopTime(receipt.dataHora).replace(':', 'h')
    return `Comprovante_Felipe_Barbearia_${firstName}_${date}_${time}.pdf`
}

// A reserva já está confirmada quando esta função é chamada. O documento é
// exclusivamente local; não envia dados a serviços externos nem grava no banco.
export function createBookingReceiptPdf(receipt: BookingReceipt) {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a5', compress: true })
    doc.setProperties({ title: 'Comprovante de agendamento - Felipe Barbearia', author: 'Felipe Barbearia' })
    const pageHeight = doc.internal.pageSize.getHeight()
    let y = 0

    const startPage = (continuation = false) => {
        doc.setFillColor(green)
        doc.rect(0, 0, 148, 30, 'F')
        doc.setTextColor('#ffffff')
        doc.setFont('helvetica', 'bold')
        doc.setFontSize(19)
        doc.text('FELIPE BARBEARIA', margin, 14)
        doc.setFont('helvetica', 'normal')
        doc.setFontSize(9)
        doc.text(continuation ? 'COMPROVANTE DE AGENDAMENTO (CONT.)' : 'COMPROVANTE DE AGENDAMENTO', margin, 22)
        y = 40
    }
    const ensureSpace = (height: number) => {
        if (y + height > pageHeight - margin) {
            doc.addPage()
            startPage(true)
        }
    }
    const field = (label: string, value: string) => {
        doc.setFont('helvetica', 'bold')
        doc.setFontSize(12)
        const lines = doc.splitTextToSize(cleanText(value) || 'Não informado', width) as string[]
        ensureSpace(15)
        doc.setTextColor(muted)
        doc.setFont('helvetica', 'normal')
        doc.setFontSize(9)
        doc.text(label, margin, y)
        y += 6
        for (const line of lines) {
            ensureSpace(6)
            doc.setFont('helvetica', 'bold')
            doc.setFontSize(12)
            doc.setTextColor(dark)
            doc.text(line, margin, y)
            y += 6
        }
        y += 4
    }

    startPage()
    doc.setFillColor('#ecfdf5')
    doc.roundedRect(margin, 38, width, 43, 3, 3, 'F')
    doc.setTextColor(green)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(10)
    doc.text('AGENDAMENTO CONFIRMADO', margin + 6, 46)
    doc.setFontSize(15)
    const weekday = new Intl.DateTimeFormat('pt-BR', {
        timeZone: BARBERSHOP_TIME_ZONE, weekday: 'long',
    }).format(new Date(receipt.dataHora))
    doc.text(`${weekday.charAt(0).toUpperCase()}${weekday.slice(1)}, ${dateLabel(receipt.dataHora)}`, margin + 6, 56)
    doc.setFontSize(30)
    doc.text(formatBarbershopTime(receipt.dataHora), margin + 6, 70)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.text('Horário de Brasília', margin + 6, 76)
    y = 91

    field('Cliente', receipt.client)
    field('Profissional', receipt.professional)
    field('Serviço', receipt.service)
    field('Duração estimada', receipt.duration && receipt.duration > 0 ? `${receipt.duration} minutos` : 'Não informada')
    field('Valor informado no agendamento', formatReceiptPrice(receipt.price))

    const footer = [
        'Guarde este comprovante para consultar a data e o horário do atendimento sempre que precisar.',
        'Este documento comprova a reserva, não o pagamento. Alterações posteriores não são refletidas neste PDF.',
        `Referência: ${receipt.id}`,
    ]
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8.5)
    const footerLines = footer.flatMap(text => doc.splitTextToSize(text, width) as string[])
    ensureSpace(footerLines.length * 4 + 5)
    doc.setDrawColor('#d1e5df')
    doc.line(margin, y - 2, 148 - margin, y - 2)
    doc.setTextColor(muted)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8.5)
    for (const line of footerLines) {
        doc.text(line, margin, y + 3)
        y += 4
    }
    return doc
}

export function downloadBookingReceipt(receipt: BookingReceipt) {
    createBookingReceiptPdf(receipt).save(bookingReceiptFilename(receipt))
}
