import { neon } from '@neondatabase/serverless'
import type { Post, PostsPage } from './instagramPosts.ts'
import { getEventDateFromCaption } from './eventDate.ts'

interface StoredPostRow {
  id: string
  caption: string
  timestamp: string | Date
  eventdate: string | Date | null
  like_count: number | null
  photo_urls: unknown
  hashtags: unknown
}

interface CountRow {
  total_count: number
}

interface HashtagRow {
  hashtag: string
  post_count: number
}

interface McmHashtag {
  hashtag: string
  postCount: number
}

interface CaptionRow {
  id: string
  caption: string
}

interface StoredPost extends Post {
  eventDate: string | null
}

interface StoredPostsPage extends Omit<PostsPage, 'posts'> {
  posts: StoredPost[]
  totalPosts: number
  mcmHashtags: McmHashtag[]
}

type NeonSql = ReturnType<typeof neon>

let sqlClient: NeonSql | undefined
let schemaPromise: Promise<void> | undefined

function getSqlClient() {
  if (sqlClient) return sqlClient
  const databaseUrl = process.env.DATABASE_URL
  if (!databaseUrl) throw new Error('DATABASE_URL is not configured')
  sqlClient = neon(databaseUrl)
  return sqlClient
}

async function ensureSchema() {
  if (!schemaPromise) {
    const sql = getSqlClient()
    schemaPromise = (async () => {
      await sql`
        CREATE TABLE IF NOT EXISTS instagram_posts (
          instagram_post_id text PRIMARY KEY,
          posted_at timestamptz NOT NULL,
          caption text NOT NULL,
          eventdate date,
          like_count integer,
          photo_urls jsonb NOT NULL DEFAULT '[]'::jsonb,
          hashtags jsonb NOT NULL DEFAULT '[]'::jsonb,
          synced_at timestamptz NOT NULL DEFAULT now()
        )
      `
      await sql`ALTER TABLE instagram_posts ADD COLUMN IF NOT EXISTS eventdate date`
      await sql`
        CREATE INDEX IF NOT EXISTS instagram_posts_posted_at_idx
        ON instagram_posts (posted_at DESC)
      `
      const rows = (await sql`
        SELECT instagram_post_id AS id, caption
        FROM instagram_posts
        WHERE eventdate IS NULL
      `) as CaptionRow[]
      const dates = rows.flatMap((row) => {
        const eventdate = getEventDateFromCaption(row.caption)
        return eventdate ? [{ id: row.id, eventdate }] : []
      })
      if (dates.length > 0) {
        await sql`
          UPDATE instagram_posts AS posts
          SET eventdate = imported.eventdate::date
          FROM jsonb_to_recordset(${JSON.stringify(dates)}::jsonb) AS imported(
            id text,
            eventdate text
          )
          WHERE posts.instagram_post_id = imported.id
            AND posts.eventdate IS NULL
        `
      }
    })()
  }

  try {
    await schemaPromise
  } catch (error) {
    schemaPromise = undefined
    throw error
  }
}

function readStringArray(value: unknown, column: string): string[] {
  if (!Array.isArray(value) || !value.every((item) => typeof item === 'string')) {
    throw new Error(`Invalid ${column} data returned from PostgreSQL`)
  }
  return value
}

function toPost(row: StoredPostRow): StoredPost {
  const timestamp = row.timestamp instanceof Date ? row.timestamp : new Date(row.timestamp)
  if (Number.isNaN(timestamp.getTime())) throw new Error('Invalid post timestamp returned from PostgreSQL')
  const eventDate =
    row.eventdate instanceof Date ? row.eventdate.toISOString().slice(0, 10) : row.eventdate
  if (eventDate !== null && !/^\d{4}-\d{2}-\d{2}$/u.test(eventDate)) {
    throw new Error('Invalid event date returned from PostgreSQL')
  }

  return {
    id: row.id,
    caption: row.caption,
    timestamp: timestamp.toISOString(),
    eventDate,
    likeCount: row.like_count,
    photoUrls: readStringArray(row.photo_urls, 'photo_urls'),
    hashtags: readStringArray(row.hashtags, 'hashtags'),
  }
}

export async function getStoredInstagramPosts(
  page: number,
  postsPerPage: number,
  hashtag?: string,
  search?: string,
): Promise<StoredPostsPage> {
  if (!Number.isSafeInteger(page) || page < 1) throw new Error('Page must be a positive integer')
  if (!Number.isSafeInteger(postsPerPage) || postsPerPage < 1) {
    throw new Error('Posts per page must be a positive integer')
  }

  await ensureSchema()
  const sql = getSqlClient()
  const offset = (page - 1) * postsPerPage
  const hashtagFilter = JSON.stringify(hashtag === undefined ? [] : [hashtag])
  const captionSearch = search ?? ''
  const [countRows, rows, hashtagRows] = await sql.transaction([
    sql`
      SELECT count(*)::int AS total_count
      FROM instagram_posts
      WHERE hashtags @> ${hashtagFilter}::jsonb
        AND strpos(lower(caption), lower(${captionSearch})) > 0
    `,
    sql`
      SELECT
        instagram_post_id AS id,
        caption,
        posted_at AS timestamp,
        eventdate,
        like_count,
        photo_urls,
        hashtags
      FROM instagram_posts
      WHERE hashtags @> ${hashtagFilter}::jsonb
        AND strpos(lower(caption), lower(${captionSearch})) > 0
      ORDER BY eventdate DESC NULLS LAST, posted_at DESC, instagram_post_id
      LIMIT ${postsPerPage}
      OFFSET ${offset}
    `,
    sql`
      SELECT
        tag.value AS hashtag,
        count(DISTINCT posts.instagram_post_id)::int AS post_count
      FROM instagram_posts AS posts
      CROSS JOIN LATERAL jsonb_array_elements_text(posts.hashtags) AS tag(value)
      WHERE RIGHT(LOWER(tag.value), 4) = '_mcm'
      GROUP BY tag.value
      ORDER BY hashtag
    `,
  ], { isolationLevel: 'RepeatableRead', readOnly: true })
  const totalPosts = (countRows as CountRow[])[0]?.total_count ?? 0
  const posts = (rows as StoredPostRow[]).map(toPost)
  const mcmHashtags = (hashtagRows as HashtagRow[]).map(({ hashtag, post_count }) => ({
    hashtag,
    postCount: post_count,
  }))

  return {
    posts,
    totalPosts,
    page,
    totalPages: Math.ceil(totalPosts / postsPerPage),
    hasNextPage: page < Math.ceil(totalPosts / postsPerPage),
    mcmHashtags,
  }
}

export async function replaceStoredInstagramPosts(posts: Post[]): Promise<void> {
  await ensureSchema()
  const sql = getSqlClient()
  const serializedPosts = JSON.stringify(
    posts.map((post) => ({
      id: post.id,
      posted_at: post.timestamp,
      caption: post.caption,
      eventdate: getEventDateFromCaption(post.caption),
      like_count: post.likeCount,
      photo_urls: post.photoUrls,
      hashtags: post.hashtags,
    })),
  )

  await sql.transaction([
    sql`DELETE FROM instagram_posts`,
    sql`
      INSERT INTO instagram_posts (
        instagram_post_id,
        posted_at,
        caption,
        eventdate,
        like_count,
        photo_urls,
        hashtags
      )
      SELECT id, posted_at, caption, eventdate, like_count, photo_urls, hashtags
      FROM jsonb_to_recordset(${serializedPosts}::jsonb) AS post(
        id text,
        posted_at timestamptz,
        caption text,
        eventdate date,
        like_count integer,
        photo_urls jsonb,
        hashtags jsonb
      )
    `,
  ])
}
