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
      Promise.resolve(
        Response.json({
          posts: posts.map((post) => ({ ...post, likeCount: null, photoUrls: [], hashtags: [] })),
          page: 1,
          totalPages,
          hasNextPage: totalPages > 1,
          mcmHashtags: [],
        }),
      ),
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
    const post = {
      ...(requestedPage === '2'
        ? { id: '2', caption: 'Segundo', timestamp: '2024-03-04T12:00:00+0000' }
        : { id: '1', caption: 'Primero', timestamp: '2024-03-05T12:00:00+0000' }),
      likeCount: 0,
      photoUrls: [],
      hashtags: [],
    }
    return Promise.resolve(
      Response.json({
        posts: [post],
        page: Number(requestedPage),
        totalPages: 20,
        mcmHashtags: [],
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
  expect(fetchMock).toHaveBeenLastCalledWith('/api/instagram/posts?page=2')
  expect(screen.getByRole('link', { name: '2' })).toHaveAttribute('aria-current', 'page')
})

it('shows MCM hashtags as clean labels and filters posts when selected', async () => {
  const mcmHashtags = ['#cultura_mcm', '#museo_mcm']
  const fetchMock = vi.fn((input: RequestInfo | URL) => {
    const url = new URL(String(input), window.location.origin)
    const hashtag = url.searchParams.get('hashtag')
    return Promise.resolve(
      Response.json({
        posts: hashtag
          ? [
              {
                id: '1',
                caption: 'Post de cultura',
                timestamp: '2024-03-05T12:00:00+0000',
                likeCount: null,
                photoUrls: [],
                hashtags: ['#cultura_mcm'],
              },
            ]
          : [],
        page: 1,
        totalPages: hashtag ? 1 : 0,
        hasNextPage: false,
        mcmHashtags,
      }),
    )
  })
  vi.stubGlobal('fetch', fetchMock)

  render(<App />)

  const cultureFilter = await screen.findByRole('button', { name: 'CULTURA' })
  expect(screen.getByRole('button', { name: 'MUSEO' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: '#cultura_mcm' })).not.toBeInTheDocument()

  fireEvent.click(cultureFilter)

  expect(await screen.findByText('Post de cultura')).toBeInTheDocument()
  expect(fetchMock).toHaveBeenLastCalledWith('/api/instagram/posts?page=1&hashtag=%23cultura_mcm')
  expect(cultureFilter).toHaveAttribute('aria-pressed', 'true')
})

it('shows the saved likes, hashtags, and photos', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(() =>
      Promise.resolve(
        Response.json({
          posts: [
            {
              id: '1',
              caption: 'Post con foto',
              timestamp: '2024-03-05T12:00:00+0000',
              likeCount: 17,
              photoUrls: ['https://example.com/photo.jpg'],
              hashtags: ['#arte', '#cultura'],
            },
          ],
          page: 1,
          totalPages: 1,
          mcmHashtags: [],
        }),
      ),
    ),
  )

  render(<App />)

  expect(await screen.findByText('Me gusta: 17')).toBeInTheDocument()
  expect(screen.getByText('#arte #cultura')).toBeInTheDocument()
  expect(screen.getByRole('img', { name: 'Foto 1 del post de Instagram' })).toHaveAttribute(
    'src',
    'https://example.com/photo.jpg',
  )
  expect(screen.getByRole('img', { name: 'Foto 1 del post de Instagram' }).parentElement?.parentElement)
    .toHaveClass('post-photos')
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
