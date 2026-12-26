// Offline editions and the local preview share the same scene. Weather is
// local to this document so inspecting a variant never changes the original.
const selection = typeof document === 'undefined' ? null :
  document.documentElement.dataset.edition ?? new URLSearchParams(location.search).get('light')
export const edition = selection === 'clear' || selection === 'night' ? selection : 'winter'
export const night = edition === 'night'
export let snowFree = edition === 'clear' || night
export const weather = { windSpeed: 1.2, snowPercent: edition === 'winter' ? 72 : 0 }
export const flakes = { high: 12500, low: 4100 }

// Live bindings keep procedural roof caps and planting in sync across zero.
export let capSnow: number, roofSnow: number, benchSnow: number, plantingSnow: number, branchSnow: number, lampSnow: number
export function setSnowCover(enabled: boolean) {
  snowFree = !enabled
  capSnow = snowFree ? 0xb0aca5 : 0xf7faff
  roofSnow = snowFree ? 0xbebcb6 : 0xf8fbff
  benchSnow = snowFree ? 0x635945 : 0xf0f7ff
  plantingSnow = snowFree ? 0x979587 : 0xeaf2fa
  branchSnow = snowFree ? 0x595441 : 0xeaf2f8
  lampSnow = snowFree ? 0x363841 : 0xf0f7ff
}
setSnowCover(weather.snowPercent > 0)
