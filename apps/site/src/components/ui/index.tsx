// Local shadcn/ui primitives, styled for the playground.
import * as React from 'react'
import * as D from '@radix-ui/react-dialog'
import * as S from '@radix-ui/react-select'
import * as Toggle from '@radix-ui/react-switch'
import { Check, ChevronDown, X } from 'lucide-react'
import { cva, type VariantProps } from 'class-variance-authority'
import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'
const cn = (...v: ClassValue[]) => twMerge(clsx(v))
const variants = cva(
  'inline-flex items-center justify-center whitespace-nowrap gap-2 rounded-lg text-sm font-medium transition-colors disabled:pointer-events-none disabled:opacity-50 [&_svg]:shrink-0 [&_svg]:size-4',
  {
    variants: {
      variant: {
        default: 'bg-foreground text-background hover:opacity-85',
        ghost: 'text-muted-foreground hover:text-foreground hover:bg-muted',
        outline: 'border bg-background shadow-xs hover:bg-muted',
      },
      size: { default: 'h-9 px-3.5', icon: 'size-8', sm: 'h-8 px-2.5 text-[13px]' },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
)
export function Button({
  className,
  variant,
  size,
  ...props
}: React.ComponentProps<'button'> & VariantProps<typeof variants>) {
  return <button type="button" className={cn(variants({ variant, size }), className)} {...props} />
}
export function Switch({
  label,
  value,
  change,
}: {
  label: string
  value: boolean
  change: (v: boolean) => void
}) {
  return (
    <label className="inline-flex items-center gap-2.5 text-[13px] font-medium cursor-pointer">
      <Toggle.Root
        aria-label={label}
        checked={value}
        onCheckedChange={change}
        className="peer inline-flex h-[18px] w-[31px] shrink-0 items-center rounded-full border-2 border-transparent transition-colors data-[state=checked]:bg-foreground data-[state=unchecked]:bg-neutral-400"
      >
        <Toggle.Thumb className="block size-[14px] rounded-full bg-background shadow-xs transition-transform data-[state=checked]:translate-x-[13px]" />
      </Toggle.Root>
      {label}
    </label>
  )
}
export function Select({
  label,
  icon,
  items,
  value,
  change,
}: {
  label: string
  icon?: React.ReactNode
  items: Record<string, Record<string, string>>
  value: string
  change: (v: string) => void
}) {
  return (
    <S.Root value={value} onValueChange={change}>
      <S.Trigger aria-label={label} className="selector">
        <span>{icon}</span>
        <S.Value />
        <S.Icon>
          <ChevronDown size={14} />
        </S.Icon>
      </S.Trigger>
      <S.Portal>
        <S.Content
          position="popper"
          sideOffset={6}
          collisionPadding={12}
          className="select-menu z-50 overflow-hidden rounded-xl border bg-background shadow-lg"
        >
          <S.Viewport className="p-1">
            {Object.entries(items).map(([title, list]) => (
              <S.Group key={title}>
                {title && (
                  <S.Label className="px-2 py-1.5 text-xs text-muted-foreground">{title}</S.Label>
                )}
                {Object.entries(list).map(([id, name]) => (
                  <S.Item
                    key={id}
                    value={id}
                    className="flex items-center justify-between gap-4 px-2 py-1.5 text-[13px] rounded-md data-[highlighted]:bg-muted cursor-pointer select-none outline-none"
                  >
                    <S.ItemText>{name}</S.ItemText>
                    <S.ItemIndicator>
                      <Check size={14} />
                    </S.ItemIndicator>
                  </S.Item>
                ))}
              </S.Group>
            ))}
          </S.Viewport>
        </S.Content>
      </S.Portal>
    </S.Root>
  )
}
export function Dialog({
  title,
  trigger,
  className,
  children,
}: {
  title: string
  trigger: React.ReactElement
  className?: string
  children: React.ReactNode
}) {
  return (
    <D.Root>
      <D.Trigger asChild>{trigger}</D.Trigger>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-40 bg-black/35 backdrop-blur-[2px]" />
        <D.Content
          aria-describedby={undefined}
          className={cn(
            'modal fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50 bg-background border shadow-xl rounded-2xl p-6',
            className,
          )}
        >
          <div className="flex items-center justify-between gap-3 mb-5">
            <D.Title className="font-semibold text-lg tracking-tight">{title}</D.Title>
            <D.Close asChild>
              <Button variant="ghost" size="icon" aria-label="Close">
                <X />
              </Button>
            </D.Close>
          </div>
          {children}
        </D.Content>
      </D.Portal>
    </D.Root>
  )
}
