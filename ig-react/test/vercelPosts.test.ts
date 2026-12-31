import { afterEach, expect, it, vi } from 'vitest'
import { GET } from '../api/instagram/posts'
import { getStoredInstagramPosts } from '../server/database'

vi.mock('../server/database', () => ({
  getStoredInstagramPosts: vi.fn(),
}))

afterEach(() => {
  vi.unstubAllEnvs()
  vi.clearAllMocks()
})

it('returns the requested posts from PostgreSQL without calling Instagram', async () => {
  const storedPage = {
    posts: [
      {
        id: '1',
        caption: 'Hola #cultura',
        timestamp: '2024-03-05T12:00:00.000Z',
        eventDate: '2024-03-06',
        likeCount: 3,
        photoUrls: ['https://example.com/photo.jpg'],
        hashtags: ['#cultura'],
      },
    ],
    page: 1,
    totalPages: 1,
    totalPosts: 1,
    hasNextPage: false,
    mcmHashtags: [{ hashtag: '#cultura_mcm', postCount: 2 }],
  }
  vi.mocked(getStoredInstagramPosts).mockResolvedValue(storedPage)
  vi.stubEnv('VITE_POSTS_PER_PAGE', '2')

  const response = await GET(new Request('https://example.com/api/instagram/posts?page=1'))

  expect(response.status).toBe(200)
  expect(await response.json()).toEqual(storedPage)
  expect(response.headers.get('Cache-Control')).toBe('no-store')
  expect(getStoredInstagramPosts).toHaveBeenCalledWith(1, 2, undefined, undefined)
})

it('passes an MCM hashtag filter to the PostgreSQL query', async () => {
  vi.stubEnv('VITE_POSTS_PER_PAGE', '12')
  vi.mocked(getStoredInstagramPosts).mockResolvedValue({
    posts: [],
    page: 1,
    totalPages: 0,
    totalPosts: 0,
    hasNextPage: false,
    mcmHashtags: [{ hashtag: '#cultura_mcm', postCount: 2 }],
  })

  const response = await GET(
    new Request('https://example.com/api/instagram/posts?page=1&hashtag=%23cultura_mcm'),
  )

  expect(response.status).toBe(200)
  expect(getStoredInstagramPosts).toHaveBeenCalledWith(1, 12, '#cultura_mcm', undefined)
})

it('passes caption search and hashtag filters to PostgreSQL together', async () => {
  vi.stubEnv('VITE_POSTS_PER_PAGE', '12')
  vi.mocked(getStoredInstagramPosts).mockResolvedValue({
    posts: [],
    page: 1,
    totalPages: 0,
    totalPosts: 0,
    hasNextPage: false,
    mcmHashtags: [],
  })

  const response = await GET(
    new Request(
      'https://example.com/api/instagram/posts?page=1&hashtag=%23cultura_mcm&search=Fiesta',
    ),
  )

  expect(response.status).toBe(200)
  expect(getStoredInstagramPosts).toHaveBeenCalledWith(1, 12, '#cultura_mcm', 'Fiesta')
})

it('rejects caption searches longer than the configured maximum', async () => {
  const search = 'a'.repeat(201)
  const response = await GET(
    new Request(`https://example.com/api/instagram/posts?page=1&search=${search}`),
  )

  expect(response.status).toBe(400)
  expect(getStoredInstagramPosts).not.toHaveBeenCalled()
})

it('rejects hashtag filters without the MCM suffix', async () => {
  const response = await GET(
    new Request('https://example.com/api/instagram/posts?page=1&hashtag=%23cultura'),
  )

  expect(response.status).toBe(400)
  expect(getStoredInstagramPosts).not.toHaveBeenCalled()
})

it('rejects invalid page numbers without querying PostgreSQL', async () => {
  const response = await GET(new Request('https://example.com/api/instagram/posts?page=0'))

  expect(response.status).toBe(400)
  expect(getStoredInstagramPosts).not.toHaveBeenCalled()
})

it('returns a server error when PostgreSQL cannot be queried', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.mocked(getStoredInstagramPosts).mockRejectedValue(new Error('database unavailable'))

  const response = await GET(new Request('https://example.com/api/instagram/posts?page=1'))

  expect(response.status).toBe(500)
  expect(await response.json()).toEqual({ message: 'database unavailable' })
})
