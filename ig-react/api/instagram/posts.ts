import { getStoredInstagramPosts } from '../../server/database.ts'
import { getPostsPerPage } from '../../server/instagramPosts.ts'
import { parsePostsQuery } from '../../server/postsQuery.ts'

export async function GET(request: Request) {
  const url = new URL(request.url)
  const query = parsePostsQuery(url)
  if ('error' in query) return Response.json({ message: query.error }, { status: 400 })
  try {
    const posts = await getStoredInstagramPosts(
      query.page,
      getPostsPerPage(),
      query.hashtag,
      query.search,
    )
    return Response.json(posts, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    console.error('Failed to read Instagram posts from PostgreSQL:', error)
    const message = error instanceof Error ? error.message : 'Unknown error'
    return Response.json({ message }, { status: 500 })
  }
}