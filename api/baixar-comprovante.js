// Recebe o PDF já gerado pelo navegador e devolve o mesmo arquivo como anexo.
// Não consulta o Supabase, não cria arquivos persistentes e não registra o conteúdo.
const MAX_PDF_BYTES = 256 * 1024
const MAX_FORM_BYTES = 2 * MAX_PDF_BYTES

function errorResponse(message, status) {
    return new Response(message, {
        status,
        headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
    })
}

export async function POST(request) {
    // Bloqueia submissões automáticas a partir de outros sites.
    const origin = request.headers.get('origin')
    const site = request.headers.get('sec-fetch-site')
    if ((origin && origin !== new URL(request.url).origin) || (site && site !== 'same-origin' && site !== 'none')) {
        return errorResponse('Solicitação inválida.', 403)
    }

    if (!request.headers.get('content-type')?.startsWith('application/x-www-form-urlencoded')) {
        return errorResponse('Formato inválido.', 415)
    }

    if (Number(request.headers.get('content-length')) > MAX_FORM_BYTES) {
        return errorResponse('Comprovante muito grande.', 413)
    }

    try {
        const body = await request.text()
        if (body.length > MAX_FORM_BYTES) return errorResponse('Comprovante muito grande.', 413)

        const params = new URLSearchParams(body)
        const filename = params.get('filename') || ''
        const base64 = params.get('pdf') || ''
        if (!/^Comprovante_Felipe_Barbearia_[a-zA-Z0-9]{1,35}_\d{2}-\d{2}-\d{4}_\d{2}h\d{2}\.pdf$/.test(filename)) {
            return errorResponse('Nome do comprovante inválido.', 400)
        }
        if (!base64 || base64.length > Math.ceil(MAX_PDF_BYTES / 3) * 4 || base64.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(base64)) {
            return errorResponse('Comprovante inválido.', 400)
        }

        const pdf = Buffer.from(base64, 'base64')
        if (pdf.length > MAX_PDF_BYTES || pdf.length < 100 || pdf.subarray(0, 5).toString('ascii') !== '%PDF-' || !pdf.subarray(-32).toString('ascii').includes('%%EOF')) {
            return errorResponse('Comprovante inválido.', 400)
        }

        // attachment + octet-stream: evita entregar o PDF como visualização
        // inline. O próprio navegador abre seu fluxo nativo de download.
        return new Response(pdf, {
            headers: {
                'Content-Type': 'application/octet-stream',
                'Content-Disposition': `attachment; filename="${filename}"`,
                'Content-Length': String(pdf.length),
                'Cache-Control': 'private, no-store, max-age=0',
                'X-Content-Type-Options': 'nosniff',
                'X-Robots-Tag': 'noindex, nofollow',
            },
        })
    } catch {
        return errorResponse('Não foi possível preparar o download.', 400)
    }
}
