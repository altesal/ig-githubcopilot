import { afterEach, expect, it, vi } from 'vitest'
import { replaceStoredInstagramPosts } from '../server/database'

const { transactions } = vi.hoisted(() => ({ transactions: [] as { text: string; values: unknown[] }[][] }))

vi.mock('@neondatabase/serverless', () => ({
  neon: vi.fn(() => {
    const sql = (strings: TemplateStringsArray, ...values: unknown[]) => {
      const query = { text: strings.join('?'), values }
      return Object.assign(Promise.resolve([]), { queryData: query })
    }
    return Object.assign(sql, {
      transaction: vi.fn(async (queries: { queryData: { text: string; values: unknown[] } }[]) => {
        transactions.push(queries.map(({ queryData }) => queryData))
        return []
      }),
    })
  }),
}))

afterEach(() => {
  vi.unstubAllEnvs()
  transactions.length = 0
})

it('deletes and inserts posts in one transaction using parameterized post data', async () => {
  vi.stubEnv('DATABASE_URL', 'postgres://example')
  const post = {
    id: 'media-1',
    caption: 'Post #arte 20240305',
    timestamp: '2024-03-05T12:00:00+00:00',
    likeCount: 17,
    photoUrls: ['https://example.com/photo.jpg'],
    hashtags: ['#arte'],
  }

  await replaceStoredInstagramPosts([post])

  expect(transactions).toHaveLength(1)
  expect(transactions[0]).toHaveLength(2)
  expect(transactions[0][0]?.text).toContain('DELETE FROM instagram_posts')
  expect(transactions[0][1]?.text).toContain('jsonb_to_recordset(?::jsonb)')
  expect(transactions[0][1]?.text).toContain('eventdate')
  expect(transactions[0][1]?.values).toContain(
    JSON.stringify([
      {
        id: post.id,
        posted_at: post.timestamp,
        caption: post.caption,
        eventdate: '2024-03-05',
        like_count: post.likeCount,
        photo_urls: post.photoUrls,
        hashtags: post.hashtags,
      },
    ]),
  )
})
