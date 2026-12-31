import { afterEach, expect, it, vi } from 'vitest'
import { replaceStoredInstagramPosts } from '../server/database'

const { transactions, transactionResult } = vi.hoisted(() => ({
  transactions: [] as { text: string; values: unknown[] }[][],
  transactionResult: [] as unknown[][],
}))

vi.mock('@neondatabase/serverless', () => ({
  neon: vi.fn(() => {
    const sql = (strings: TemplateStringsArray, ...values: unknown[]) => {
      const query = { text: strings.join('?'), values }
      return Object.assign(Promise.resolve([]), { queryData: query })
    }
    return Object.assign(sql, {
      transaction: vi.fn(async (queries: { queryData: { text: string; values: unknown[] } }[]) => {
        transactions.push(queries.map(({ queryData }) => queryData))
        return transactionResult
      }),
    })
  }),
}))

afterEach(() => {
  vi.unstubAllEnvs()
  transactions.length = 0
  transactionResult.length = 0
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

it('filters stored posts by hashtag and returns all matching MCM hashtags', async () => {
  vi.stubEnv('DATABASE_URL', 'postgres://example')
  transactionResult.push(
    [{ total_count: 1 }],
    [
      {
        id: 'media-1',
        caption: 'Post #festival_mcm',
        timestamp: '2024-03-05T12:00:00.000Z',
        eventdate: '2024-03-06',
        like_count: 17,
        photo_urls: ['https://example.com/photo.jpg'],
        hashtags: ['#festival_mcm'],
      },
    ],
    [
      { hashtag: '#festival_mcm', post_count: 4 },
      { hashtag: '#show_mcm', post_count: 2 },
    ],
  )
  const { getStoredInstagramPosts } = await import('../server/database')

  const result = await getStoredInstagramPosts(1, 12, '#festival_mcm', 'Fiesta')

  expect(result.posts.map(({ id }) => id)).toEqual(['media-1'])
  expect(result.totalPosts).toBe(1)
  expect(result.posts[0]?.eventDate).toBe('2024-03-06')
  expect(result.mcmHashtags).toEqual([
    { hashtag: '#festival_mcm', postCount: 4 },
    { hashtag: '#show_mcm', postCount: 2 },
  ])
  expect(transactions.at(-1)?.[0]?.text).toContain('hashtags @> ?::jsonb')
  expect(transactions.at(-1)?.[0]?.values).toContain(JSON.stringify(['#festival_mcm']))
  expect(transactions.at(-1)?.[0]?.text).toContain('strpos(lower(caption), lower(?)) > 0')
  expect(transactions.at(-1)?.[0]?.values).toContain('Fiesta')
  expect(transactions.at(-1)?.[1]?.values).toContain('Fiesta')
  expect(transactions.at(-1)?.[1]?.text).toContain('ORDER BY eventdate DESC NULLS LAST')
  expect(transactions.at(-1)?.[2]?.text).toContain("RIGHT(LOWER(tag.value), 4) = '_mcm'")
  expect(transactions.at(-1)?.[2]?.text).toContain('count(DISTINCT posts.instagram_post_id)')
})
