import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import App from './App'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it('shows a loading message while posts are being fetched', () => {
  vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>(() => {})))

  render(<App />)

  expect(fetch).toHaveBeenCalledWith('/api/instagram/posts')
  expect(screen.getByText('Cargando publicaciones...')).toBeInTheDocument()
})
