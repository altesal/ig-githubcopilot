import { getStoredInstagramPosts } from '../../server/database.ts'
import { getPostsPerPage } from '../../server/instagramPosts.ts'

export async function GET(request: Request) {
  const url = new URL(request.url)
  const pageValue = url.searchParams.get('page') ?? '1'
  const page = Number(pageValue)
  if (!Number.isSafeInteger(page) || page < 1) {
    return Response.json({ message: 'El parámetro page debe ser un entero positivo' }, { status: 400 })
  }
  try {
    const posts = await getStoredInstagramPosts(page, getPostsPerPage())
    return Response.json(posts, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    console.error('Failed to read Instagram posts from PostgreSQL:', error)
    const message = error instanceof Error ? error.message : 'Unknown error'
    return Response.json({ message }, { status: 500 })
  }
}