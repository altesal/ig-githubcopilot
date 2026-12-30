import { afterEach, expect, it, vi } from 'vitest'
import { getAllInstagramPosts, getInstagramPosts } from '../server/instagramPosts'

function credentialsFor(account: string) {
  return { userId: '123', accessToken: 'secret-token', account }
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

it('returns post content, likes, photos and hashtags for the requested account', async () => {
  const credentials = credentialsFor('some_account')
  const fetchMock = vi.fn<typeof fetch>(() =>
    Promise.resolve(
      Response.json({
        business_discovery: {
          media_count: 2,
          media: {
            data: [
              {
                id: '1',
                caption: 'Hola #cultura #arte',
                timestamp: '2024-03-05T12:00:00+0000',
                like_count: 3,
                media_type: 'IMAGE',
                media_url: 'https://example.com/one.jpg',
              },
              { id: '2', timestamp: '2024-03-04T12:00:00+0000' },
            ],
          },
        },
      }),
    ),
  )
  vi.stubGlobal('fetch', fetchMock)

  const result = await getInstagramPosts(credentials, 1)

  expect(result).toEqual({
    posts: [
      {
        id: '1',
        caption: 'Hola #cultura #arte',
        timestamp: '2024-03-05T12:00:00+0000',
        likeCount: 3,
        photoUrls: ['https://example.com/one.jpg'],
        hashtags: ['#cultura', '#arte'],
      },
      {
        id: '2',
        caption: '',
        timestamp: '2024-03-04T12:00:00+0000',
        likeCount: null,
        photoUrls: [],
        hashtags: [],
      },
    ],
    page: 1,
    totalPages: 1,
    hasNextPage: false,
  })
  const requestedUrl = new URL(String(fetchMock.mock.calls[0]?.[0]))
  expect(requestedUrl.pathname).toContain('/123')
  expect(requestedUrl.searchParams.get('fields')).toContain('business_discovery.username(some_account)')
  expect(requestedUrl.searchParams.get('fields')).toContain('like_count,media_type,media_url')
  expect(requestedUrl.searchParams.get('access_token')).toBe('secret-token')
})

it('collects all pages using VITE_POSTS_PER_SYNC independently of the UI page size', async () => {
  const credentials = credentialsFor('carousel_account')
  vi.stubEnv('VITE_POSTS_PER_PAGE', '3')
  vi.stubEnv('VITE_POSTS_PER_SYNC', '5')
  const fetchMock = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(
      Response.json({
        business_discovery: {
          media_count: 2,
          media: {
            data: [
              {
                id: '1',
                caption: 'Carrusel #arte #arte',
                timestamp: '2024-03-05T12:00:00+0000',
                like_count: 8,
                media_type: 'CAROUSEL_ALBUM',
                children: {
                  data: [
                    { media_type: 'IMAGE', media_url: 'https://example.com/one.jpg' },
                    { media_type: 'VIDEO', media_url: 'https://example.com/video.jpg' },
                    { media_type: 'IMAGE', media_url: 'https://example.com/two.jpg' },
                  ],
                },
              },
            ],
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
          media: { data: [{ id: '2', timestamp: '2024-03-04T12:00:00+0000' }] },
        },
      }),
    )
  vi.stubGlobal('fetch', fetchMock)
  const pause = vi.fn(() => Promise.resolve())

  const result = await getAllInstagramPosts(credentials, pause)

  expect(result[0]).toEqual({
    id: '1',
    caption: 'Carrusel #arte #arte',
    timestamp: '2024-03-05T12:00:00+0000',
    likeCount: 8,
    photoUrls: ['https://example.com/one.jpg', 'https://example.com/two.jpg'],
    hashtags: ['#arte'],
  })
  expect(result).toHaveLength(2)
  expect(fetchMock).toHaveBeenCalledTimes(2)
  expect(pause).toHaveBeenCalledOnce()
  const secondRequest = new URL(String(fetchMock.mock.calls[1]?.[0]))
  expect(secondRequest.searchParams.get('fields')).toContain('media.after(cursor-1).limit(5)')
  expect(new URL(String(fetchMock.mock.calls[0]?.[0])).searchParams.get('fields')).toContain(
    'media.limit(5)',
  )
})

it('rejects invalid VITE_POSTS_PER_SYNC values', async () => {
  vi.stubEnv('VITE_POSTS_PER_SYNC', '101')

  await expect(
    getAllInstagramPosts(credentialsFor('invalid_batch_account'), () => Promise.resolve()),
  ).rejects.toThrow('VITE_POSTS_PER_SYNC must be an integer between 1 and 100')
})

it('fails rather than treating an incomplete Meta result as a complete sync', async () => {
  const credentials = credentialsFor('incomplete_account')
  vi.stubGlobal(
    'fetch',
    vi.fn(() =>
      Promise.resolve(
        Response.json({
          business_discovery: {
            media_count: 8,
            media: {
              data: [{ id: '1', timestamp: '2024-03-05T12:00:00+0000' }],
            },
          },
        }),
      ),
    ),
  )

  await expect(getAllInstagramPosts(credentials, () => Promise.resolve())).rejects.toThrow(
    'reports 8 posts, but returned no continuation cursor after 1',
  )
})

it('continues with the after cursor when Meta omits paging.next but media_count shows more posts', async () => {
  const credentials = credentialsFor('cursor_only_account')
  vi.stubEnv('VITE_POSTS_PER_SYNC', '12')
  const fetchMock = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(
      Response.json({
        business_discovery: {
          media_count: 2,
          media: {
            data: [{ id: '1', timestamp: '2024-03-05T12:00:00+0000' }],
            paging: { cursors: { after: 'cursor-1' } },
          },
        },
      }),
    )
    .mockResolvedValueOnce(
      Response.json({
        business_discovery: {
          media_count: 2,
          media: { data: [{ id: '2', timestamp: '2024-03-04T12:00:00+0000' }] },
        },
      }),
    )
  vi.stubGlobal('fetch', fetchMock)
  const pause = vi.fn(() => Promise.resolve())

  const posts = await getAllInstagramPosts(credentials, pause)

  expect(posts.map((post) => post.id)).toEqual(['1', '2'])
  expect(fetchMock).toHaveBeenCalledTimes(2)
  expect(pause).toHaveBeenCalledOnce()
  const secondRequest = new URL(String(fetchMock.mock.calls[1]?.[0]))
  expect(secondRequest.searchParams.get('fields')).toContain('media.after(cursor-1).limit(12)')
})

it('fails with the reason given by Instagram, without leaking the access token', async () => {
  const credentials = credentialsFor('rejected_account')
  const instagramError = { error: { code: 190, message: 'Invalid OAuth access token' } }
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.resolve(Response.json(instagramError, { status: 400 }))),
  )

  const error = await getInstagramPosts(credentials, 1).catch((e: unknown) => e)

  expect(error).toBeInstanceOf(Error)
  expect((error as Error).message).toContain('400')
  expect((error as Error).message).toContain('Invalid OAuth access token')
  expect((error as Error).message).not.toContain('secret-token')
})

it('fails with the underlying cause when Instagram cannot be reached', async () => {
  const credentials = credentialsFor('network_error_account')
  const networkError = new TypeError('fetch failed', {
    cause: new Error('self-signed certificate in certificate chain'),
  })
  vi.stubGlobal('fetch', vi.fn(() => Promise.reject(networkError)))

  const error = await getInstagramPosts(credentials, 1).catch((e: unknown) => e)

  expect(error).toBeInstanceOf(Error)
  expect((error as Error).message).toContain('self-signed certificate in certificate chain')
})
