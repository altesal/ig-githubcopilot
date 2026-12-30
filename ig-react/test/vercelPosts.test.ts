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
        likeCount: 3,
        photoUrls: ['https://example.com/photo.jpg'],
        hashtags: ['#cultura'],
      },
    ],
    page: 1,
    totalPages: 1,
    hasNextPage: false,
  }
  vi.mocked(getStoredInstagramPosts).mockResolvedValue(storedPage)
  vi.stubEnv('VITE_POSTS_PER_PAGE', '2')

  const response = await GET(new Request('https://example.com/api/instagram/posts?page=1'))

  expect(response.status).toBe(200)
  expect(await response.json()).toEqual(storedPage)
  expect(response.headers.get('Cache-Control')).toBe('no-store')
  expect(getStoredInstagramPosts).toHaveBeenCalledWith(1, 2)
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
