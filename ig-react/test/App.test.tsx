import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import App from '../src/App'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  window.history.replaceState(null, '', '/')
})

function stubPostsResponse(
  posts: { id: string; caption: string; timestamp: string }[],
  totalPages = 1,
) {
  vi.stubGlobal(
    'fetch',
    vi.fn(() =>
      Promise.resolve(Response.json({ posts, page: 1, totalPages, hasNextPage: totalPages > 1 })),
    ),
  )
}

it('shows the date and the first 256 characters of each post', async () => {
  const longCaption = 'a'.repeat(256) + 'b'.repeat(50)
  stubPostsResponse([
    { id: '1', caption: 'Primer post', timestamp: '2024-03-05T12:00:00+0000' },
    { id: '2', caption: longCaption, timestamp: '2024-03-04T12:00:00+0000' },
  ])

  render(<App />)

  expect(await screen.findByText('Primer post')).toBeInTheDocument()
  expect(screen.getByText('5/3/2024')).toBeInTheDocument()
  expect(screen.getByText('4/3/2024')).toBeInTheDocument()
  expect(screen.getByText('a'.repeat(256) + '…')).toBeInTheDocument()
  expect(screen.queryByText(/b/)).not.toBeInTheDocument()
  expect(screen.queryByText(/Cargando publicaciones/)).not.toBeInTheDocument()
})

it('shows page links and loads the selected page', async () => {
  const fetchMock = vi.fn((input: RequestInfo | URL) => {
    const requestedPage = new URL(String(input), window.location.origin).searchParams.get('page')
    const post =
      requestedPage === '2'
        ? { id: '2', caption: 'Segundo', timestamp: '2024-03-04T12:00:00+0000' }
        : { id: '1', caption: 'Primero', timestamp: '2024-03-05T12:00:00+0000' }
    return Promise.resolve(
      Response.json({
        posts: [post],
        page: Number(requestedPage),
        totalPages: 20,
        hasNextPage: true,
        nextCursor: `cursor-${requestedPage}`,
      }),
    )
  })
  vi.stubGlobal('fetch', fetchMock)

  render(<App />)

  expect(await screen.findByText('Primero')).toBeInTheDocument()
  const pagination = screen.getByRole('navigation', { name: 'Paginación de publicaciones' })
  expect(pagination).toHaveTextContent('1')
  expect(pagination).toHaveTextContent('2')
  expect(pagination).toHaveTextContent('3')
  expect(pagination).toHaveTextContent('20')
  expect(pagination).toHaveTextContent('…')

  fireEvent.click(screen.getByRole('link', { name: '2' }))

  expect(await screen.findByText('Segundo')).toBeInTheDocument()
  expect(fetchMock).toHaveBeenLastCalledWith('/api/instagram/posts?page=2&after=cursor-1')
  expect(screen.getByRole('link', { name: '2' })).toHaveAttribute('aria-current', 'page')
})

it('shows the reason of the failure when the posts cannot be loaded', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.resolve(Response.json({ message: 'Invalid OAuth access token' }, { status: 502 }))),
  )
  vi.spyOn(console, 'error').mockImplementation(() => {})

  render(<App />)

  expect(await screen.findByRole('alert')).toHaveTextContent('Invalid OAuth access token')
  expect(screen.queryByText(/Cargando publicaciones/)).not.toBeInTheDocument()
})

it('shows the HTTP status when the failure has no reason', async () => {
  vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response(null, { status: 500 }))))
  vi.spyOn(console, 'error').mockImplementation(() => {})

  render(<App />)

  expect(await screen.findByRole('alert')).toHaveTextContent('HTTP 500')
})

it('shows a loading message while posts are being fetched', () => {
  vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>(() => {})))

  render(<App />)

  expect(fetch).toHaveBeenCalledWith('/api/instagram/posts?page=1')
  expect(screen.getByText('Cargando publicaciones de la página 1...')).toBeInTheDocument()
})
