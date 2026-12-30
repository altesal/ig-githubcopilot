import { syncInstagramPosts } from './instagramSync.ts'

const { IG_USER_ID, IG_ACCESS_TOKEN, IG_ACCOUNT } = process.env

if (!IG_USER_ID || !IG_ACCESS_TOKEN || !IG_ACCOUNT) {
  console.error('Define IG_USER_ID, IG_ACCESS_TOKEN and IG_ACCOUNT in .env')
  process.exit(1)
}

try {
  const count = await syncInstagramPosts({
    userId: IG_USER_ID,
    accessToken: IG_ACCESS_TOKEN,
    account: IG_ACCOUNT,
  })
  console.log(`Instagram sync complete: ${count} posts saved`)
} catch (error) {
  console.error('Instagram sync failed:', error)
  process.exitCode = 1
}
