import { afterEach, expect, it, vi } from 'vitest'
import { getInstagramPosts } from '../server/instagramPosts'

function credentialsFor(account: string) {
  return { userId: '123', accessToken: 'secret-token', account }
}

afterEach(() => {
  vi.unstubAllGlobals()
})

it('returns id, caption and timestamp of the posts of the requested account', async () => {
  const credentials = credentialsFor('some_account')
  const fetchMock = vi.fn<typeof fetch>(() =>
    Promise.resolve(
      Response.json({
        business_discovery: {
          media_count: 2,
          media: {
            data: [
              { id: '1', caption: 'Hola', timestamp: '2024-03-05T12:00:00+0000', like_count: 3 },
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
      { id: '1', caption: 'Hola', timestamp: '2024-03-05T12:00:00+0000' },
      { id: '2', caption: '', timestamp: '2024-03-04T12:00:00+0000' },
    ],
    page: 1,
    totalPages: 1,
    hasNextPage: false,
  })
  const requestedUrl = new URL(String(fetchMock.mock.calls[0]?.[0]))
  expect(requestedUrl.pathname).toContain('/123')
  expect(requestedUrl.searchParams.get('fields')).toContain('business_discovery.username(some_account)')
  expect(requestedUrl.searchParams.get('access_token')).toBe('secret-token')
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
