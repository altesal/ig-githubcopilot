import { afterEach, expect, it, vi } from 'vitest'
import { GET } from '../api/instagram/posts'

function stubInstagramEnv(account: string, postsPerPage = '2') {
  vi.stubEnv('IG_USER_ID', '123')
  vi.stubEnv('IG_ACCESS_TOKEN', 'secret-token')
  vi.stubEnv('IG_ACCOUNT', account)
  vi.stubEnv('VITE_POSTS_PER_PAGE', postsPerPage)
}

function apiRequest(page = 1, after?: string) {
  const query = new URLSearchParams({ page: String(page) })
  if (after) query.set('after', after)
  return new Request(`https://example.com/api/instagram/posts?${query}`)
}

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

it('returns the requested cursor page and caches it for ten minutes', async () => {
  stubInstagramEnv('first_page')
  const instagramBody = {
    business_discovery: {
      media_count: 1,
      media: { data: [{ id: '1', caption: 'Hola', timestamp: '2024-03-05T12:00:00+0000' }] },
    },
  }
  const fetchMock = vi.fn(() => Promise.resolve(Response.json(instagramBody)))
  vi.stubGlobal('fetch', fetchMock)

  const response = await GET(apiRequest())
  const repeatedResponse = await GET(apiRequest())

  expect(response.status).toBe(200)
  expect(await response.json()).toEqual({
    posts: [{ id: '1', caption: 'Hola', timestamp: '2024-03-05T12:00:00+0000' }],
    page: 1,
    totalPages: 1,
    hasNextPage: false,
  })
  expect(await repeatedResponse.json()).toEqual({
    posts: [{ id: '1', caption: 'Hola', timestamp: '2024-03-05T12:00:00+0000' }],
    page: 1,
    totalPages: 1,
    hasNextPage: false,
  })
  expect(response.headers.get('Cache-Control')).toContain('s-maxage=600')
  expect(fetchMock).toHaveBeenCalledTimes(1)
})

it('follows Meta cursors to return only the requested page', async () => {
  stubInstagramEnv('second_page')
  const fetchMock = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(
      Response.json({
        business_discovery: {
          media_count: 3,
          media: {
            data: [{ id: '1', caption: 'Primero', timestamp: '2024-03-05T12:00:00+0000' }],
            paging: {
              next: 'https://graph.facebook.com/v21.0/123?after=cursor-1',
              cursors: { after: 'cursor-1' },
            },
          },
        },
      }),
    )
    .mockResolvedValueOnce(
      Response.json({
        business_discovery: {
          media_count: 3,
          media: {
            data: [{ id: '2', caption: 'Segundo', timestamp: '2024-03-04T12:00:00+0000' }],
          },
        },
      }),
    )
  vi.stubGlobal('fetch', fetchMock)

  const response = await GET(apiRequest(2))

  expect(response.status).toBe(200)
  expect(await response.json()).toEqual({
    posts: [{ id: '2', caption: 'Segundo', timestamp: '2024-03-04T12:00:00+0000' }],
    page: 2,
    totalPages: 2,
    hasNextPage: false,
  })
  expect(fetchMock).toHaveBeenCalledTimes(2)
  expect(String(fetchMock.mock.calls[1]?.[0])).toContain('after=cursor-1')
})

it('uses a known cursor to fetch only the selected Meta page', async () => {
  stubInstagramEnv('known_cursor')
  const fetchMock = vi.fn<typeof fetch>(() =>
    Promise.resolve(
      Response.json({
        business_discovery: {
          media_count: 3,
          media: {
            data: [{ id: '2', caption: 'Segundo', timestamp: '2024-03-04T12:00:00+0000' }],
            paging: {
              next: 'https://graph.facebook.com/v21.0/123?after=cursor-2',
              cursors: { after: 'cursor-2' },
            },
          },
        },
      }),
    ),
  )
  vi.stubGlobal('fetch', fetchMock)

  const response = await GET(apiRequest(2, 'cursor-1'))

  expect(response.status).toBe(200)
  expect(await response.json()).toEqual({
    posts: [{ id: '2', caption: 'Segundo', timestamp: '2024-03-04T12:00:00+0000' }],
    page: 2,
    totalPages: 2,
    hasNextPage: true,
    nextCursor: 'cursor-2',
  })
  expect(fetchMock).toHaveBeenCalledTimes(1)
  const requestedUrl = new URL(String(fetchMock.mock.calls[0]?.[0]))
  expect(requestedUrl.searchParams.get('fields')).toContain('media.after(cursor-1).limit(2)')
})

it('does not fetch pages beyond Meta media_count', async () => {
  stubInstagramEnv('past_end')
  const fetchMock = vi.fn(() =>
    Promise.resolve(
      Response.json({
        business_discovery: {
          media_count: 1,
          media: { data: [{ id: '1', timestamp: '2024-03-05T12:00:00+0000' }] },
        },
      }),
    ),
  )
  vi.stubGlobal('fetch', fetchMock)

  const response = await GET(apiRequest(2))

  expect(response.status).toBe(200)
  expect(await response.json()).toEqual({ posts: [], page: 2, totalPages: 1, hasNextPage: false })
  expect(fetchMock).toHaveBeenCalledTimes(1)
})

it('responds 502 with the reason when Instagram rejects the request', async () => {
  stubInstagramEnv('rejected')
  const instagramError = { error: { message: 'Invalid OAuth access token' } }
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.resolve(Response.json(instagramError, { status: 400 }))),
  )

  const response = await GET(apiRequest())

  expect(response.status).toBe(502)
  expect(await response.json()).toEqual({
    message: 'Instagram API responded with HTTP 400: Invalid OAuth access token',
  })
})

it('responds 500 when the Instagram variables are not configured', async () => {
  stubInstagramEnv('missing_token')
  vi.stubEnv('IG_ACCESS_TOKEN', '')

  const response = await GET(apiRequest())

  expect(response.status).toBe(500)
  expect(await response.json()).toEqual({ message: expect.stringContaining('IG_') })
})

it('rejects an invalid page number', async () => {
  stubInstagramEnv('invalid_page')

  const response = await GET(new Request('https://example.com/api/instagram/posts?page=0'))

  expect(response.status).toBe(400)
  expect(await response.json()).toEqual({ message: expect.stringContaining('page') })
})
