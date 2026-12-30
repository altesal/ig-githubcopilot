import { getAllInstagramPosts, type InstagramCredentials } from './instagramPosts.ts'
import { replaceStoredInstagramPosts } from './database.ts'

export async function syncInstagramPosts(credentials: InstagramCredentials): Promise<number> {
  const posts = await getAllInstagramPosts(credentials)
  await replaceStoredInstagramPosts(posts)
  return posts.length
}
