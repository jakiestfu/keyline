export type TriggerId = 'lt' | 'rt'
export const isTrigger = (id: string): id is TriggerId => id === 'lt' || id === 'rt'
export const isBumper = (id: string) => id === 'lb' || id === 'rb'
export type TriggerOptions = {
  view?: 'rear' | 'flat' | 'front' | 'quarter' | 'side' | 'iso'
  /** Magnification of the focused shoulder, 1 to 3. */
  zoom?: number
  /** Camera elevation above a face-up controller in degrees. */
  elevation?: number
  display?: 'both' | 'bound' | 'only'
  focus?: 'lt' | 'rt' | 'both'
  /** Radial falloff strength, from 0 to 1. */
  fade?: number
  placement?: 'above' | 'below'
  /** Horizontal rotation toward the focused shoulder, in degrees. */
  angle?: number
  /** Elevation from the underside towards the top edge, in degrees. */
  tilt?: number
  travel?: Partial<Record<TriggerId, number>>
}
export const triggerPresets = {
  flat: { view: 'flat', elevation: 4 },
  low: { view: 'quarter', angle: 26, elevation: 6 },
  quarter: { view: 'quarter', angle: 38, elevation: 20 },
  high: { view: 'quarter', angle: 44, elevation: 25 },
  side: { view: 'side', tilt: 34 },
  iso: { view: 'iso' },
  'rear-quarter': { view: 'rear', angle: 33, tilt: 34 },
  rear: { view: 'rear', angle: 0, tilt: 0 },
  front: { view: 'front' },
} as const satisfies Record<string, TriggerOptions>
export const limit = (x: number | undefined, max: number, fallback: number) =>
  Number.isFinite(x) ? Math.min(max, Math.max(0, x!)) : fallback
export function pressure(id: TriggerId, settings?: TriggerOptions, pressed = false) {
  return pressed ? 1 : limit(settings?.travel?.[id], 1, 0)
}
