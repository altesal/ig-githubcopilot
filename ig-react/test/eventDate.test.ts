import { expect, it } from 'vitest'
import { getEventDateFromCaption } from '../server/eventDate'

it('extracts the first valid YYYYMMDD date from a caption', () => {
  expect(getEventDateFromCaption('Evento 20260315 y otro 20260420')).toBe('2026-03-15')
})

it('skips invalid dates and returns null when no valid date exists', () => {
  expect(getEventDateFromCaption('Fechas 20230229 y 20240301')).toBe('2024-03-01')
  expect(getEventDateFromCaption('No hay fecha 20240230')).toBeNull()
})

it('does not match eight digits embedded in a longer number', () => {
  expect(getEventDateFromCaption('12320240301123')).toBeNull()
})
