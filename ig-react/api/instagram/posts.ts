import { getInstagramPosts, getPostsPerPage } from '../../server/instagramPosts.ts'

const CACHE_CONTROL = 'public, s-maxage=600, stale-while-revalidate=600'

export async function GET(request: Request) {
  const { IG_USER_ID, IG_ACCESS_TOKEN, IG_ACCOUNT } = process.env
  if (!IG_USER_ID || !IG_ACCESS_TOKEN || !IG_ACCOUNT) {
    return Response.json({ message: 'Faltan variables IG_* en Vercel' }, { status: 500 })
  }

  const url = new URL(request.url)
  const pageValue = url.searchParams.get('page') ?? '1'
  const page = Number(pageValue)
  if (!Number.isSafeInteger(page) || page < 1) {
    return Response.json({ message: 'El parámetro page debe ser un entero positivo' }, { status: 400 })
  }
  const after = url.searchParams.get('after') ?? undefined
  if (after !== undefined && (!after || after.length > 4096)) {
    return Response.json({ message: 'El cursor de Instagram no es válido' }, { status: 400 })
  }

  try {
    const posts = await getInstagramPosts(
      { userId: IG_USER_ID, accessToken: IG_ACCESS_TOKEN, account: IG_ACCOUNT },
      page,
      getPostsPerPage(),
      after,
    )
    return Response.json(posts, {
      headers: { 'Cache-Control': CACHE_CONTROL },
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error'
    const isConfigurationError = message.startsWith('VITE_POSTS_PER_PAGE')
    return Response.json({ message }, { status: isConfigurationError ? 500 : 502 })
  }
}