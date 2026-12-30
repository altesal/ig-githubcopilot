import { afterEach, expect, it, vi } from 'vitest'
import { POST } from '../api/instagram/sync'
import { syncInstagramPosts } from '../server/instagramSync'

vi.mock('../server/instagramSync', () => ({
  syncInstagramPosts: vi.fn(),
}))

afterEach(() => {
  vi.unstubAllEnvs()
  vi.clearAllMocks()
})

function syncRequest(secret: string) {
  return new Request('https://example.com/api/instagram/sync', {
    method: 'POST',
    headers: { Authorization: `Bearer ${secret}` },
  })
}

it('requires the configured sync secret before doing any work', async () => {
  vi.stubEnv('SYNC_SECRET', 'expected-secret')

  const response = await POST(syncRequest('wrong-secret'))

  expect(response.status).toBe(401)
  expect(syncInstagramPosts).not.toHaveBeenCalled()
})

it('syncs the configured account when authorized', async () => {
  vi.stubEnv('SYNC_SECRET', 'expected-secret')
  vi.stubEnv('IG_USER_ID', '123')
  vi.stubEnv('IG_ACCESS_TOKEN', 'meta-token')
  vi.stubEnv('IG_ACCOUNT', 'example_account')
  vi.mocked(syncInstagramPosts).mockResolvedValue(17)

  const response = await POST(syncRequest('expected-secret'))

  expect(response.status).toBe(200)
  expect(await response.json()).toEqual({ postsSynced: 17 })
  expect(response.headers.get('Cache-Control')).toBe('no-store')
  expect(syncInstagramPosts).toHaveBeenCalledWith({
    userId: '123',
    accessToken: 'meta-token',
    account: 'example_account',
  })
})

it('fails closed when the sync secret is not configured', async () => {
  const response = await POST(syncRequest('any-secret'))

  expect(response.status).toBe(500)
  expect(await response.json()).toEqual({ message: 'SYNC_SECRET no está configurado' })
  expect(syncInstagramPosts).not.toHaveBeenCalled()
})
