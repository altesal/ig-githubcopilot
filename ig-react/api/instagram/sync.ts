import { timingSafeEqual } from 'node:crypto'
import { syncInstagramPosts } from '../../server/instagramSync.ts'

function hasValidSyncSecret(request: Request, secret: string) {
  const authorization = request.headers.get('authorization')
  if (!authorization?.startsWith('Bearer ')) return false

  const provided = Buffer.from(authorization.slice('Bearer '.length))
  const expected = Buffer.from(secret)
  return provided.length === expected.length && timingSafeEqual(provided, expected)
}

export async function POST(request: Request) {
  const { IG_USER_ID, IG_ACCESS_TOKEN, IG_ACCOUNT, SYNC_SECRET } = process.env
  if (!SYNC_SECRET) {
    return Response.json({ message: 'SYNC_SECRET no está configurado' }, { status: 500 })
  }
  if (!hasValidSyncSecret(request, SYNC_SECRET)) {
    return Response.json({ message: 'No autorizado' }, { status: 401 })
  }
  if (!IG_USER_ID || !IG_ACCESS_TOKEN || !IG_ACCOUNT) {
    return Response.json({ message: 'Faltan variables IG_*' }, { status: 500 })
  }

  try {
    const count = await syncInstagramPosts({
      userId: IG_USER_ID,
      accessToken: IG_ACCESS_TOKEN,
      account: IG_ACCOUNT,
    })
    return Response.json({ postsSynced: count }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    console.error('Instagram sync failed:', error)
    return Response.json(
      { message: 'No se pudo completar la sincronización; consulta los logs del servidor' },
      { status: 500 },
    )
  }
}
