import { afterEach, expect, it, vi } from 'vitest'
import { GET } from '../api/instagram/posts'

function stubInstagramEnv() {
  vi.stubEnv('IG_USER_ID', '123')
  vi.stubEnv('IG_ACCESS_TOKEN', 'secret-token')
  vi.stubEnv('IG_ACCOUNT', 'some_account')
}

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

it('responds with the posts and caches them when Instagram answers', async () => {
  stubInstagramEnv()
  const instagramBody = {
    business_discovery: {
      media: { data: [{ id: '1', caption: 'Hola', timestamp: '2024-03-05T12:00:00+0000' }] },
    },
  }
  vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(Response.json(instagramBody))))

  const response = await GET()

  expect(response.status).toBe(200)
  expect(await response.json()).toEqual([
    { id: '1', caption: 'Hola', timestamp: '2024-03-05T12:00:00+0000' },
  ])
  expect(response.headers.get('Cache-Control')).toContain('s-maxage=900')
})

it('responds 502 with the reason when Instagram rejects the request', async () => {
  stubInstagramEnv()
  const instagramError = { error: { message: 'Invalid OAuth access token' } }
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.resolve(Response.json(instagramError, { status: 400 }))),
  )

  const response = await GET()

  expect(response.status).toBe(502)
  expect(await response.json()).toEqual({
    message: 'Instagram API responded with HTTP 400: Invalid OAuth access token',
  })
})

it('responds 500 when the Instagram variables are not configured', async () => {
  stubInstagramEnv()
  vi.stubEnv('IG_ACCESS_TOKEN', '')

  const response = await GET()

  expect(response.status).toBe(500)
  expect(await response.json()).toEqual({ message: expect.stringContaining('IG_') })
})
