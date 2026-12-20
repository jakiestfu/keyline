'use client'

import { useEffect, useState } from 'react'

export default function Contents({ sections }) {
  const [active, setActive] = useState(sections[0].id)
  useEffect(() => {
    const headings = sections.map(({ id }) => document.getElementById(id))
    const update = () => {
      const bottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 1
      const current = bottom
        ? headings.at(-1)
        : headings.findLast((h) => h.getBoundingClientRect().top <= 150)
      setActive((current || headings[0]).id)
    }
    update()
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [sections])

  const links = sections.map(({ id, text }) => (
    <a
      key={id}
      href={'#' + id}
      aria-current={active === id ? 'location' : undefined}
      onClick={(e) => e.currentTarget.closest('details')?.removeAttribute('open')}
    >
      {text}
    </a>
  ))
  return (
    <nav aria-label="On this page">
      <div>{links}</div>
      <details>
        <summary>{sections.find((s) => s.id === active).text}</summary>
        <div>{links}</div>
      </details>
    </nav>
  )
}
