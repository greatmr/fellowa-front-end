/**
 * The goal image presets (owner decision 2026-12-06; presentation
 * `GoalModal` :18-40 @ af4966f). They ship with the front-end in
 * `public/goal-presets/` (700×420 JPEG, from Unsplash under the Unsplash
 * License) and are uploaded like any picked file: the API stores uploads
 * only and reads no external image host (BE-USER-11).
 */
export const GOAL_IMAGE_PRESETS = ['monitor', 'mic', 'camera', 'pc'] as const

export type GoalImagePreset = (typeof GOAL_IMAGE_PRESETS)[number]

export const GOAL_PRESET_WIDTH = 700
export const GOAL_PRESET_HEIGHT = 420

export function goalPresetSrc(preset: GoalImagePreset): string {
  return `/goal-presets/${preset}.jpg`
}

/** The preset's static file, read back as a `File` to upload. */
export async function goalPresetFile(preset: GoalImagePreset): Promise<File> {
  const response = await fetch(
    new URL(goalPresetSrc(preset), window.location.origin)
  )
  if (!response.ok) {
    throw new Error(`Preset image ${preset}: HTTP ${response.status}`)
  }
  const blob = await response.blob()
  return new File([blob], `goal-${preset}.jpg`, { type: 'image/jpeg' })
}
