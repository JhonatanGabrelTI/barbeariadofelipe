// Teste local, sem conexão com o Supabase: node scripts/test-comprovante.mjs
// Requer Node 22.6+ (suporte à remoção de tipos TypeScript).
import assert from 'node:assert/strict'
import { createBookingReceiptPdf, bookingReceiptFilename, formatReceiptPrice } from '../src/lib/bookingReceipt.ts'

const receipt = {
    id: '00000000-0000-4000-8000-000000000123',
    client: 'João da Silva',
    professional: 'Felipe',
    service: 'Cabelo e Barba',
    // 14h30 em Ibaiti, ainda que o aparelho use outro fuso.
    dataHora: '2027-01-05T17:30:00.000Z',
    duration: 50,
    price: 'R$ 65.5',
}
assert.equal(bookingReceiptFilename(receipt), 'Comprovante_Felipe_Barbearia_Joao_05-01-2027_14h30.pdf')
assert.equal(formatReceiptPrice(receipt.price), 'R$ 65,50')
assert.equal(formatReceiptPrice('R$ 35'), 'R$ 35,00')
assert.equal(formatReceiptPrice(null), 'Consulte a barbearia')
assert.match(bookingReceiptFilename({ ...receipt, client: 'José / Silva' }), /_Jose_/)
const pdf = createBookingReceiptPdf(receipt)
assert.equal(pdf.getNumberOfPages(), 1)
assert.ok(pdf.output('arraybuffer').byteLength > 1000)
const longPdf = createBookingReceiptPdf({
    ...receipt,
    client: 'João da Silva '.repeat(80),
    service: 'Cabelo, Barba e Sobrancelhas '.repeat(20),
})
assert.ok(longPdf.getNumberOfPages() > 1)
console.log('Comprovante: nome, preço, fuso horário, geração de PDF e textos longos OK.')
