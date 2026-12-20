import { useState, useRef } from 'react'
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
  return (
    <div className="editor">
      <div className="numbers" ref={gutter} aria-hidden>
        {code.split('\n').map((_, i) => (
          <div key={i}>{i + 1}</div>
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
          aria-label="Bindings JSON"
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? 'bindings-error' : undefined}
          value={code}
          wrap="off"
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
