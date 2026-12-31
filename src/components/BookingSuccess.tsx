import { useEffect, useRef, useState } from 'react'
import { CalendarDays, CheckCircle, Download, Phone, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { BookingReceipt } from '@/lib/bookingReceipt'

export type BookingConfirmation = {
    service: string
    professional: string
    date: string
    time: string
    receipt: BookingReceipt | null
}

type PreparedReceipt = { href: string; filename: string; base64: string }

/** A confirmação é uma tela própria, não um modal que pode fechar no celular.
 * O documento é preparado localmente e baixado apenas após toque/clique do cliente.
 */
export function BookingSuccess({ confirmation, whatsappNumber, onDone }: {
    confirmation: BookingConfirmation
    whatsappNumber: string
    onDone: () => void
}) {
    const titleRef = useRef<HTMLHeadingElement>(null)
    const [pdf, setPdf] = useState<PreparedReceipt | null>(null)
    const [failed, setFailed] = useState(false)
    const [attempt, setAttempt] = useState(0)

    useEffect(() => {
        // Mesmo que o formulário estivesse no fim da página, exibe a confirmação no topo.
        window.scrollTo(0, 0)
        titleRef.current?.focus({ preventScroll: true })
    }, [])

    useEffect(() => {
        const receipt = confirmation.receipt
        if (!receipt) return
        let disposed = false
        let href: string | undefined
        setPdf(null)
        setFailed(false)
        void import('@/lib/bookingReceipt')
            .then(({ createBookingReceiptPdf, bookingReceiptFilename }) => {
                if (disposed) return
                const filename = bookingReceiptFilename(receipt)
                const bytes = new Uint8Array(createBookingReceiptPdf(receipt).output('arraybuffer'))
                const chunks: string[] = []
                for (let offset = 0; offset < bytes.length; offset += 8192) {
                    chunks.push(String.fromCharCode(...bytes.subarray(offset, offset + 8192)))
                }
                const base64 = btoa(chunks.join(''))
                // No ambiente Vite local, sem a função da Vercel, o download
                // continua disponível pelo link de arquivo, sem target="_blank".
                href = URL.createObjectURL(new Blob([bytes], { type: 'application/octet-stream' }))
                setPdf({ href, filename, base64 })
            })
            .catch(() => {
                if (!disposed) setFailed(true)
            })
        return () => {
            disposed = true
            if (href) URL.revokeObjectURL(href)
        }
    }, [confirmation.receipt, attempt])

    const message = `Olá! Acabei de agendar um(a) *${confirmation.service}* com *${confirmation.professional}* para o dia *${confirmation.date}* às *${confirmation.time}*. Gostaria de confirmar!`

    return (
        <section aria-labelledby="booking-success-title" className="relative z-10 min-h-[75vh] px-3 pt-6 pb-12 sm:px-6 sm:pt-12">
            <div className="mx-auto max-w-md rounded-3xl border border-[#d8e8df] bg-[#ffffff] p-4 shadow-xl sm:p-7">
                <header className="flex items-center gap-3 pb-4">
                    <div className="flex size-12 shrink-0 items-center justify-center rounded-full bg-[#dff7eb] text-[#047857]">
                        <CheckCircle className="size-7" aria-hidden="true" />
                    </div>
                    <div>
                        <h1 ref={titleRef} tabIndex={-1} id="booking-success-title" className="text-xl font-black leading-tight text-[#10251c] outline-none sm:text-2xl">
                            Agendamento confirmado!
                        </h1>
                        <p className="mt-1 text-sm text-[#52655b]">Seu horário está reservado.</p>
                    </div>
                </header>

                <div className="rounded-2xl border border-[#d8e8df] bg-[#f3faf6] p-4">
                    <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[#38624d]">
                        <CalendarDays className="size-4" aria-hidden="true" /> Seu horário
                    </p>
                    <p className="mt-1 text-base font-semibold text-[#18382a]">{confirmation.date}</p>
                    <p className="text-4xl font-black tabular-nums text-[#047857]">{confirmation.time}</p>
                    <div className="mt-3 border-t border-[#d8e8df] pt-3 text-sm text-[#18382a]">
                        <p className="break-words font-semibold">{confirmation.service}</p>
                        <p className="mt-1">Profissional: <strong>{confirmation.professional}</strong></p>
                    </div>
                </div>

                <div className="mt-4 space-y-3">
                    <div className="rounded-xl border border-[#f1d7a6] bg-[#fff8e8] p-3 text-[#633b0b]">
                        <p className="font-bold">Não esqueça seu horário!</p>
                        <p className="mt-1 text-sm leading-relaxed">Salve seu comprovante de agendamento no celular para consultar a data e o horário do seu atendimento sempre que precisar.</p>
                    </div>

                    {pdf ? (
                        <>
                            {import.meta.env.DEV ? (
                                <Button asChild className="min-h-14 w-full whitespace-normal rounded-xl bg-[#047857] py-3 text-base font-bold text-white hover:bg-[#065f46]">
                                    <a href={pdf.href} download={pdf.filename}>
                                        <Download className="size-5" aria-hidden="true" /> Baixar comprovante (PDF)
                                    </a>
                                </Button>
                            ) : (
                                <form method="post" action="/api/baixar-comprovante" encType="application/x-www-form-urlencoded">
                                    <input type="hidden" name="filename" value={pdf.filename} />
                                    <input type="hidden" name="pdf" value={pdf.base64} />
                                    <Button type="submit" className="min-h-14 w-full whitespace-normal rounded-xl bg-[#047857] py-3 text-base font-bold text-white hover:bg-[#065f46]">
                                        <Download className="size-5" aria-hidden="true" /> Baixar comprovante (PDF)
                                    </Button>
                                </form>
                            )}
                            <p className="text-center text-xs leading-relaxed text-[#52655b]">
                                Após baixar, procure o arquivo na pasta Downloads ou Arquivos do seu aparelho.
                            </p>
                        </>
                    ) : failed ? (
                        <div role="status" className="space-y-2">
                            <p className="text-sm text-[#9a3412]">Não foi possível preparar o PDF. Seu horário continua confirmado.</p>
                            <Button type="button" onClick={() => { setFailed(false); setAttempt(n => n + 1) }} className="min-h-12 w-full rounded-xl bg-[#047857] text-white">
                                <RefreshCw className="size-4" /> Tentar baixar novamente
                            </Button>
                            <p className="text-xs text-[#52655b]">Se necessário, guarde uma captura de tela deste resumo.</p>
                        </div>
                    ) : confirmation.receipt ? (
                        <Button type="button" disabled className="min-h-14 w-full whitespace-normal rounded-xl bg-[#047857] text-white">
                            <RefreshCw className="size-5 animate-spin" /> Preparando comprovante...
                        </Button>
                    ) : (
                        <p role="status" className="rounded-xl bg-[#fff8e8] p-3 text-sm text-[#633b0b]">
                            Não foi possível emitir o PDF desta reserva. Guarde uma captura de tela do resumo acima.
                        </p>
                    )}

                    <Button asChild variant="outline" className="min-h-12 w-full whitespace-normal rounded-xl border-[#a9cfb7] bg-[#ffffff] font-bold text-[#166534] hover:bg-[#f0fdf4]">
                        <a href={`https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer">
                            <Phone className="size-5" aria-hidden="true" /> Confirmar no WhatsApp
                        </a>
                    </Button>
                    <Button type="button" variant="ghost" onClick={onDone} className="min-h-11 w-full rounded-xl font-semibold text-[#52655b]">
                        OK, entendi
                    </Button>
                </div>
            </div>
        </section>
    )
}
