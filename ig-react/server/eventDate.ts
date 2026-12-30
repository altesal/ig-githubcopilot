const CAPTION_DATE_PATTERN = /(?<!\d)(\d{8})(?!\d)/g

export function getEventDateFromCaption(caption: string): string | null {
  for (const match of caption.matchAll(CAPTION_DATE_PATTERN)) {
    const value = match[1]
    if (!value) continue

    const year = Number(value.slice(0, 4))
    const month = Number(value.slice(4, 6))
    const day = Number(value.slice(6, 8))
    if (year < 1 || month < 1 || month > 12 || day < 1 || day > 31) continue

    const date = new Date(0)
    date.setUTCHours(0, 0, 0, 0)
    date.setUTCFullYear(year, month - 1, day)
    if (
      date.getUTCFullYear() !== year ||
      date.getUTCMonth() !== month - 1 ||
      date.getUTCDate() !== day
    ) {
      continue
    }

    return `${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6, 8)}`
  }

  return null
}
