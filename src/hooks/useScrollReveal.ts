import { useEffect, useRef } from 'react'

const revealSelector = '.scroll-reveal, .scroll-reveal-left, .scroll-reveal-right, .scroll-reveal-scale'

// Progressive enhancement: content is visible even without IntersectionObserver.
export function useScrollReveal() {
    const ref = useRef<HTMLDivElement>(null)

    useEffect(() => {
        const root = ref.current
        if (!root || !('IntersectionObserver' in window)) return
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

        const observed = new WeakSet<Element>()
        const observer = new IntersectionObserver((entries) => {
            for (const entry of entries) {
                if (!entry.isIntersecting) continue
                entry.target.classList.add('revealed')
                observer.unobserve(entry.target)
            }
        }, { threshold: 0.08 })

        const observe = (element: Element) => {
            if (element.matches(revealSelector) && !observed.has(element)) {
                observed.add(element)
                observer.observe(element)
            }
        }
        const observeTree = (element: Element) => {
            observe(element)
            element.querySelectorAll(revealSelector).forEach(observe)
        }

        observeTree(root)
        // Services/products arrive asynchronously; register new cards too.
        const mutations = new MutationObserver((records) => {
            for (const record of records) {
                record.addedNodes.forEach((node) => {
                    if (node instanceof Element) observeTree(node)
                })
            }
        })
        mutations.observe(root, { childList: true, subtree: true })

        return () => {
            mutations.disconnect()
            observer.disconnect()
        }
    }, [])

    return ref
}
