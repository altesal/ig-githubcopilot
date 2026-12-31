import { createServer } from 'node:http'
import { getStoredInstagramPosts } from './database.ts'
import { getPostsPerPage } from './instagramPosts.ts'
import { parsePostsQuery } from './postsQuery.ts'


const { PORT = '3001' } = process.env

if (!process.env.DATABASE_URL) {
  console.error('Define DATABASE_URL in .env (see .env.example)')
  process.exit(1)
}

let postsPerPage: number
try {
  postsPerPage = getPostsPerPage()
} catch (error) {
  console.error(error)
  process.exit(1)
}

createServer((request, response) => {
  const url = new URL(request.url ?? '/', `http://${request.headers.host ?? 'localhost'}`)
  if (request.method !== 'GET' || url.pathname !== '/api/instagram/posts') {
    response.writeHead(404).end()
    return
  }

  const query = parsePostsQuery(url)
  if ('error' in query) {
    response
      .writeHead(400, { 'Content-Type': 'application/json' })
      .end(JSON.stringify({ message: query.error }))
    return
  }
  getStoredInstagramPosts(query.page, postsPerPage, query.hashtag, query.search)
    .then((postsPage) => {
      response
        .writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
        .end(JSON.stringify(postsPage))
    })
    .catch((error: unknown) => {
      console.error('Failed to read Instagram posts from PostgreSQL:', error)
      const message = error instanceof Error ? error.message : 'Unknown error'
      response
        .writeHead(500, { 'Content-Type': 'application/json' })
        .end(JSON.stringify({ message }))
    })
}).listen(Number(PORT), () => console.log(`API listening on http://localhost:${PORT}`))
