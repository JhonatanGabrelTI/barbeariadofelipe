import assert from 'node:assert/strict'
import { POST } from '../api/baixar-comprovante.js'
import { createBookingReceiptPdf, bookingReceiptFilename } from '../src/lib/bookingReceipt.ts'

const receipt = {
    id: '00000000-0000-4000-8000-000000000123',
    client: 'João da Silva',
    professional: 'Felipe',
    service: 'Corte de Cabelo',
    dataHora: '2027-01-05T17:30:00.000Z',
    duration: 30,
    price: 'R$ 35',
}
const origin = 'https://barbeariadofelipe.vercel.app'
const filename = bookingReceiptFilename(receipt)
const bytes = Buffer.from(createBookingReceiptPdf(receipt).output('arraybuffer'))
const pdf = bytes.toString('base64')
function request(fields, headers = {}) {
    return new Request(origin + '/api/baixar-comprovante', {
        method: 'POST',
        body: new URLSearchParams(fields),
        headers: { origin, 'sec-fetch-site': 'same-origin', ...headers },
    })
}
const response = await POST(request({ filename, pdf }))
assert.equal(response.status, 200)
assert.equal(response.headers.get('content-disposition'), `attachment; filename="${filename}"`)
assert.equal(response.headers.get('content-type'), 'application/octet-stream')
assert.match(response.headers.get('cache-control'), /no-store/)
assert.deepEqual(Buffer.from(await response.arrayBuffer()), bytes)
assert.equal((await POST(request({ filename, pdf: 'YWJjZA==' }))).status, 400)
assert.equal((await POST(request({ filename: 'x.pdf', pdf }))).status, 400)
assert.equal((await POST(request({ filename, pdf }, { origin: 'https://example.com', 'sec-fetch-site': 'cross-site' }))).status, 403)
console.log('Download: cabeçalhos de anexo, nome, integridade do PDF, validação e bloqueio cross-site OK.')
