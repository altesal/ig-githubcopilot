import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import App from '../src/App'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  window.history.replaceState(null, '', '/')
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1024 })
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
          posts: posts.map((post) => ({
            ...post,
            eventDate: null,
            likeCount: null,
            photoUrls: [],
            hashtags: [],
          })),
          page: 1,
          totalPages,
          totalPosts: posts.length,
          hasNextPage: totalPages > 1,
          mcmHashtags: [],
        }),
      ),
    ),
  )
}

it('shows full captions without date strings or edge hashtags', async () => {
  const longCaption = 'a'.repeat(300)
  stubPostsResponse([
    {
      id: '1',
      caption: '20240305 #inicio_mcm Texto #barcelona_mcm en Barcelona #final_mcm',
      timestamp: '2024-03-05T12:00:00+0000',
    },
    { id: '2', caption: longCaption, timestamp: '2024-03-04T12:00:00+0000' },
  ])

  render(<App />)

  expect(await screen.findByText('Texto #barcelona_mcm en Barcelona')).toBeInTheDocument()
  expect(screen.getByText(longCaption)).toBeInTheDocument()
  expect(screen.queryByText(/20240305/)).not.toBeInTheDocument()
  expect(screen.queryByText(/#inicio_mcm|#final_mcm/)).not.toBeInTheDocument()
  expect(screen.queryByText('5/3/2024')).not.toBeInTheDocument()
  expect(screen.queryByText('4/3/2024')).not.toBeInTheDocument()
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
        totalPosts: 1,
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

it('filters captions using the search form without showing a filter label', async () => {
  vi.stubGlobal('scrollTo', vi.fn())
  const fetchMock = vi.fn((input: RequestInfo | URL) => {
    const url = new URL(String(input), window.location.origin)
    const search = url.searchParams.get('search')
    return Promise.resolve(
      Response.json({
        posts: search
          ? [
              {
                id: '1',
                caption: 'Festival de música',
                timestamp: '2024-03-05T12:00:00+0000',
                eventDate: null,
                likeCount: null,
                photoUrls: [],
                hashtags: [],
              },
            ]
          : [],
        page: 1,
        totalPages: search ? 1 : 0,
        totalPosts: search ? 1 : 0,
        mcmHashtags: [],
      }),
    )
  })
  vi.stubGlobal('fetch', fetchMock)

  render(<App />)

  const searchInput = screen.getByRole('searchbox', { name: 'Busca lo que te interesa...' })
  fireEvent.change(searchInput, { target: { value: 'Festival' } })
  fireEvent.submit(screen.getByRole('search'))

  expect(await screen.findByText('Festival de música')).toBeInTheDocument()
  expect(screen.getByText('1 post encontrado')).toBeInTheDocument()
  expect(fetchMock).toHaveBeenLastCalledWith('/api/instagram/posts?page=1&search=Festival')
  expect(screen.queryByText(/^Filtro:/)).not.toBeInTheDocument()
})

it('does not show the result label when the API response has no numeric total', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(() =>
      Promise.resolve(
        Response.json({
          posts: [
            {
              id: '1',
              caption: 'Post sin total',
              timestamp: '2024-03-05T12:00:00+0000',
              eventDate: null,
              likeCount: null,
              photoUrls: [],
              hashtags: [],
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

  expect(await screen.findByText('Post sin total')).toBeInTheDocument()
  expect(screen.queryByText(/posts? encontrados/)).not.toBeInTheDocument()
})

it('does not send the hashtag parameter to the API on mobile', async () => {
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 375 })
  window.history.replaceState(null, '', '/?hashtag=%23cultura_mcm')
  const fetchMock = vi.fn(() =>
    Promise.resolve(
      Response.json({
        posts: [],
        page: 1,
        totalPages: 0,
        totalPosts: 0,
        mcmHashtags: [],
      }),
    ),
  )
  vi.stubGlobal('fetch', fetchMock)

  render(<App />)

  expect(await screen.findByText('0 Posts encontrados')).toBeInTheDocument()
  expect(fetchMock).toHaveBeenCalledWith('/api/instagram/posts?page=1')
})

it('shows MCM hashtags with post counts and filters posts when selected', async () => {
  const mcmHashtags = [
    { hashtag: '#cultura_mcm', postCount: 30 },
    { hashtag: '#museo_mcm', postCount: 1 },
    { hashtag: '#barcelona_mcm', postCount: 5 },
    { hashtag: '#festa_mcm', postCount: 10 },
    { hashtag: '#teatre_mcm', postCount: 20 },
  ]
  const scrollTo = vi.fn()
  vi.stubGlobal('scrollTo', scrollTo)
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
                eventDate: null,
                likeCount: null,
                photoUrls: [],
                hashtags: ['#cultura_mcm'],
              },
            ]
          : [],
        page: 1,
        totalPages: hashtag ? 1 : 0,
        totalPosts: hashtag ? 1 : 0,
        hasNextPage: false,
        mcmHashtags,
      }),
    )
  })
  vi.stubGlobal('fetch', fetchMock)

  render(<App />)

  const cultureFilter = await screen.findByRole('button', { name: 'CULTURA (30)' })
  expect(screen.getByRole('button', { name: 'MUSEO (1)' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'BARCELONA (5)' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'FESTA (10)' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'TEATRE (20)' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: '#cultura_mcm' })).not.toBeInTheDocument()
  expect(cultureFilter).toHaveClass('hashtag-size-5')
  expect(screen.getByRole('button', { name: 'MUSEO (1)' })).toHaveClass('hashtag-size-1')
  expect(screen.getByRole('button', { name: 'BARCELONA (5)' })).toHaveClass('hashtag-size-2')
  expect(screen.getByRole('button', { name: 'FESTA (10)' })).toHaveClass('hashtag-size-3')
  expect(screen.getByRole('button', { name: 'TEATRE (20)' })).toHaveClass('hashtag-size-4')

  fireEvent.click(cultureFilter)

  expect(await screen.findByText('Post de cultura')).toBeInTheDocument()
  expect(screen.getByText('1 post encontrado')).toBeInTheDocument()
  expect(screen.getByText('Filtro: CULTURA')).toBeInTheDocument()
  expect(fetchMock).toHaveBeenLastCalledWith('/api/instagram/posts?page=1&hashtag=%23cultura_mcm')
  expect(cultureFilter).toHaveAttribute('aria-pressed', 'true')
  expect(scrollTo).toHaveBeenCalledWith(0, 0)
})

it('shows photos before the heart, date, and caption, and hides hashtags', async () => {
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
              eventDate: '2024-03-06',
              likeCount: 17,
              photoUrls: ['https://example.com/photo.jpg'],
              hashtags: ['#arte', '#cultura'],
            },
          ],
          page: 1,
          totalPages: 1,
          totalPosts: 1,
          mcmHashtags: [],
        }),
      ),
    ),
  )

  render(<App />)

  const heart = await screen.findByRole('img', { name: 'Me gusta: 17' })
  expect(heart).toBeInTheDocument()
  expect(heart.parentElement).toHaveClass('post-caption')
  expect(heart.parentElement).toHaveTextContent('17 06/03/2024 Post con foto')
  expect(screen.queryByText('#arte #cultura')).not.toBeInTheDocument()
  const photo = screen.getByRole('img', { name: 'Foto 1 del post de Instagram' })
  expect(photo).toHaveAttribute('src', 'https://example.com/photo.jpg')
  const photos = photo.closest('.post-photos')
  expect(photos).toBeInTheDocument()
  expect(photos?.compareDocumentPosition(heart)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
})

it('navigates between photos with desktop arrows', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(() =>
      Promise.resolve(
        Response.json({
          posts: [
            {
              id: '1',
              caption: 'Carrusel',
              timestamp: '2024-03-05T12:00:00+0000',
              eventDate: null,
              likeCount: null,
              photoUrls: [
                'https://example.com/one.jpg',
                'https://example.com/two.jpg',
              ],
              hashtags: [],
            },
          ],
          page: 1,
          totalPages: 1,
          totalPosts: 1,
          mcmHashtags: [],
        }),
      ),
    ),
  )

  render(<App />)

  await screen.findByRole('img', { name: 'Foto 1 del post de Instagram' })
  const track = screen.getByRole('img', { name: 'Foto 1 del post de Instagram' }).closest('.post-photo-track')
  expect(track).toHaveStyle({ transform: 'translateX(-0%)' })

  fireEvent.click(screen.getByRole('button', { name: 'Foto siguiente' }))

  expect(track).toHaveStyle({ transform: 'translateX(-100%)' })
  expect(screen.getByRole('img', { name: 'Foto 2 del post de Instagram' })).toHaveAttribute(
    'src',
    'https://example.com/two.jpg',
  )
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
