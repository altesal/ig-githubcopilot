import { getInstagramPosts } from '../../server/instagramPosts.ts'

export async function GET() {
  const { IG_USER_ID, IG_ACCESS_TOKEN, IG_ACCOUNT } = process.env
  if (!IG_USER_ID || !IG_ACCESS_TOKEN || !IG_ACCOUNT) {
    return Response.json({ message: 'Faltan variables IG_* en Vercel' }, { status: 500 })
  }

  try {
    const posts = await getInstagramPosts({ userId: IG_USER_ID, accessToken: IG_ACCESS_TOKEN, account: IG_ACCOUNT })
    return Response.json(posts, {
      headers: { 'Cache-Control': 's-maxage=900, stale-while-revalidate=3600' },
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error'
    return Response.json({ message }, { status: 502 })
  }
}