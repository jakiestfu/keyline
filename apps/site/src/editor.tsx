import { useEffect, useState, useRef } from 'react'
import { Check, Copy } from 'lucide-react'
import { Button } from './components/ui'
export function CopyButton({
  text,
  title,
  compact = false,
  disabled = false,
}: {
  text: string | (() => string)
  title: string
  compact?: boolean
  disabled?: boolean
}) {
  const [state, set] = useState('')
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(typeof text === 'function' ? text() : text)
      set('Copied')
    } catch {
      set('Copy blocked')
    }
    setTimeout(() => set(''), 1800)
  }
  return (
    <Button
      aria-label={title}
      disabled={disabled}
      title={title}
      variant={compact ? 'ghost' : 'outline'}
      size={compact ? 'icon' : 'sm'}
      onClick={copy}
    >
      {state === 'Copied' ? <Check /> : <Copy />}
      {compact
        ? state && (
            <span
              role="status"
              className="absolute rounded-lg bg-foreground text-background py-1 px-2 text-xs translate-y-9 z-20"
            >
              {state}
            </span>
          )
        : state || title}
    </Button>
  )
}
export function Highlight({ code }: { code: string }) {
  const tokens = code.split(
    /("(?:[^"\\]|\\.)*"|'[^']*'|\b(?:import|from|const|function|return|new|export|default|true|false)\b|\b\d+\b)/g,
  )
  return (
    <>
      {tokens.map((s, i) =>
        i % 2 ? (
          <span
            key={i}
            className={
              s.startsWith('"') || s.startsWith("'")
                ? tokens[i + 1]?.trimStart().startsWith(':')
                  ? 'prop'
                  : 'str'
                : 'kw'
            }
          >
            {s}
          </span>
        ) : (
          s
        ),
      )}
    </>
  )
}
export function Editor({
  code,
  onEdit,
  invalid,
}: {
  code: string
  invalid?: boolean
  onEdit?: (s: string) => void
}) {
  const pre = useRef<HTMLPreElement>(null),
    gutter = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    const viewport = window.visualViewport
    const field = input.current
    const pane = field?.closest<HTMLElement>('.left-pane')
    if (!viewport || !field || !pane) return
    // On iOS the software keyboard shrinks the visual viewport only. Keep the
    // active editor above it without overriding pinch zoom or manual scrolling.
    const reset = () => {
      pane.style.removeProperty('--editor-viewport')
    }
    const fit = () => {
      if (document.activeElement !== field || viewport.scale !== 1 || innerWidth > 900) return
      if (innerHeight - viewport.height < 100) return reset()
      const first = !pane.style.getPropertyValue('--editor-viewport')
      pane.style.setProperty('--editor-viewport', viewport.height + 'px')
      if (first) window.scrollBy(0, pane.getBoundingClientRect().top - viewport.offsetTop)
    }
    viewport.addEventListener('resize', fit)
    field.addEventListener('focus', fit)
    field.addEventListener('blur', reset)
    return () => {
      reset()
      viewport.removeEventListener('resize', fit)
      field.removeEventListener('focus', fit)
      field.removeEventListener('blur', reset)
    }
  }, [])
  return (
    <div className="editor">
      <div className="numbers" ref={gutter} aria-hidden>
        {code.split('\n').map((line, i) => (
          <div key={i} data-line={line}>
            <span>{i + 1}</span>
          </div>
        ))}
      </div>
      <pre
        ref={pre}
        tabIndex={onEdit ? undefined : 0}
        aria-hidden={!!onEdit}
        className={onEdit ? 'readout' : 'source'}
        onScroll={(e) => {
          gutter.current!.scrollTop = e.currentTarget.scrollTop
        }}
      >
        <Highlight code={code} />
      </pre>
      {onEdit && (
        <textarea
          ref={input}
          aria-label="Bindings JSON"
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? 'bindings-error' : undefined}
          value={code}
          wrap="soft"
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          onChange={(e) => onEdit(e.target.value)}
          onScroll={(e) => {
            const t = e.currentTarget
            pre.current!.scrollTo(t.scrollLeft, t.scrollTop)
            gutter.current!.scrollTop = t.scrollTop
          }}
          onKeyDown={(e) => {
            const t = e.currentTarget
            if (e.key === ']' && (e.metaKey || e.ctrlKey)) {
              e.preventDefault()
              document.execCommand('insertText', false, '  ')
            }
            if (e.key === 'Enter') {
              e.preventDefault()
              const line = t.value.slice(0, t.selectionStart).split('\n').pop()!
              document.execCommand(
                'insertText',
                false,
                '\n' + line.match(/^ */)![0] + (/[\[{]$/.test(line.trim()) ? '  ' : ''),
              )
            }
          }}
        />
      )}
    </div>
  )
}
