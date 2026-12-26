import { createServer } from 'node:http'
import { getInstagramPosts } from './instagramPosts.ts'

const { IG_USER_ID, IG_ACCESS_TOKEN, IG_ACCOUNT, PORT = '3001' } = process.env

if (!IG_USER_ID || !IG_ACCESS_TOKEN || !IG_ACCOUNT) {
  console.error('Define IG_USER_ID, IG_ACCESS_TOKEN and IG_ACCOUNT in .env (see .env.example)')
  process.exit(1)
}

const credentials = { userId: IG_USER_ID, accessToken: IG_ACCESS_TOKEN, account: IG_ACCOUNT }

createServer((request, response) => {
  if (request.method !== 'GET' || request.url !== '/api/instagram/posts') {
    response.writeHead(404).end()
    return
  }

  getInstagramPosts(credentials)
    .then((posts) => {
      response.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(posts))
    })
    .catch((error: unknown) => {
      console.error('Failed to fetch Instagram posts:', error)
      const message = error instanceof Error ? error.message : 'Unknown error'
      response
        .writeHead(502, { 'Content-Type': 'application/json' })
        .end(JSON.stringify({ message }))
    })
}).listen(Number(PORT), () => console.log(`API listening on http://localhost:${PORT}`))
