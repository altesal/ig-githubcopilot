import { createServer } from 'node:http'
import { getInstagramPosts, getPostsPerPage } from './instagramPosts.ts'


const { IG_USER_ID, IG_ACCESS_TOKEN, IG_ACCOUNT, PORT = '3001' } = process.env
const CACHE_CONTROL = 'public, s-maxage=600, stale-while-revalidate=600'

if (!IG_USER_ID || !IG_ACCESS_TOKEN || !IG_ACCOUNT) {
  console.error('Define IG_USER_ID, IG_ACCESS_TOKEN and IG_ACCOUNT in .env (see .env.example)')
  process.exit(1)
}

let postsPerPage: number
try {
  postsPerPage = getPostsPerPage()
} catch (error) {
  console.error(error)
  process.exit(1)
}

const credentials = { userId: IG_USER_ID, accessToken: IG_ACCESS_TOKEN, account: IG_ACCOUNT }

createServer((request, response) => {
  const url = new URL(request.url ?? '/', `http://${request.headers.host ?? 'localhost'}`)
  if (request.method !== 'GET' || url.pathname !== '/api/instagram/posts') {
    response.writeHead(404).end()
    return
  }

  const page = Number(url.searchParams.get('page') ?? '1')
  if (!Number.isSafeInteger(page) || page < 1) {
    response
      .writeHead(400, { 'Content-Type': 'application/json' })
      .end(JSON.stringify({ message: 'El parámetro page debe ser un entero positivo' }))
    return
  }
  const after = url.searchParams.get('after') ?? undefined
  if (after !== undefined && (!after || after.length > 4096)) {
    response
      .writeHead(400, { 'Content-Type': 'application/json' })
      .end(JSON.stringify({ message: 'El cursor de Instagram no es válido' }))
    return
  }

  getInstagramPosts(credentials, page, postsPerPage, after)
    .then((posts) => {
      response
        .writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': CACHE_CONTROL })
        .end(JSON.stringify(posts))
    })
    .catch((error: unknown) => {
      console.error('Failed to fetch Instagram posts:', error)
      const message = error instanceof Error ? error.message : 'Unknown error'
      response
        .writeHead(502, { 'Content-Type': 'application/json' })
        .end(JSON.stringify({ message }))
    })
}).listen(Number(PORT), () => console.log(`API listening on http://localhost:${PORT}`))
