const GRAPH_API_URL = 'https://graph.facebook.com/v21.0'
const DEFAULT_POSTS_PER_PAGE = 12
const DEFAULT_POSTS_PER_SYNC = 12
const MAX_POSTS_PER_REQUEST = 100
const CACHE_TTL_MS = 10 * 60 * 1000

export interface InstagramCredentials {
  userId: string
  accessToken: string
  account: string
}

export interface Post {
  id: string
  caption: string
  timestamp: string
  likeCount: number | null
  photoUrls: string[]
  hashtags: string[]
}

export interface PostsPage {
  posts: Post[]
  page: number
  totalPages: number
  hasNextPage: boolean
  nextCursor?: string
}

interface MetaMediaPage {
  posts: Post[]
  mediaCount?: number
  nextUrl?: string
  after?: string
}

interface MetaMedia {
  id: string
  caption?: string
  timestamp: string
  like_count?: number
  media_type?: string
  media_url?: string
  children?: {
    data?: { media_type?: string; media_url?: string }[]
  }
}

interface BusinessDiscoveryResponse {
  business_discovery?: {
    media_count?: number
    media?: {
      data?: MetaMedia[]
      paging?: { next?: string; cursors?: { after?: string } }
    }
  }
}

interface InstagramErrorResponse {
  error?: { code?: number; message?: string }
}

interface CachedMetaPage {
  expiresAt: number
  response: Promise<MetaMediaPage>
}

const metaPageCache = new Map<string, CachedMetaPage>()

function getHashtags(caption: string) {
  return [...new Set(caption.match(/#[\p{L}\p{N}_]+/gu) ?? [])]
}

function getPhotoUrls(media: MetaMedia) {
  if (media.media_type === 'IMAGE' && media.media_url) return [media.media_url]
  if (media.media_type !== 'CAROUSEL_ALBUM') return []
  return [
    ...new Set(
      (media.children?.data ?? [])
        .filter(
          (child): child is { media_type: string; media_url: string } =>
            child.media_type === 'IMAGE' && typeof child.media_url === 'string',
        )
        .map((child) => child.media_url),
    ),
  ]
}

function normalizeMedia(media: MetaMedia): Post {
  const caption = media.caption ?? ''
  return {
    id: media.id,
    caption,
    timestamp: media.timestamp,
    likeCount: media.like_count ?? null,
    photoUrls: getPhotoUrls(media),
    hashtags: getHashtags(caption),
  }
}

export function getPostsPerPage(value = process.env.VITE_POSTS_PER_PAGE): number {
  const postsPerPage = value ? Number(value) : DEFAULT_POSTS_PER_PAGE
  if (!Number.isInteger(postsPerPage) || postsPerPage < 1 || postsPerPage > MAX_POSTS_PER_REQUEST) {
    throw new Error(`VITE_POSTS_PER_PAGE must be an integer between 1 and ${MAX_POSTS_PER_REQUEST}`)
  }
  return postsPerPage
}

export function getPostsPerSync(value = process.env.VITE_POSTS_PER_SYNC): number {
  const postsPerSync = value ? Number(value) : DEFAULT_POSTS_PER_SYNC
  if (!Number.isInteger(postsPerSync) || postsPerSync < 1 || postsPerSync > MAX_POSTS_PER_REQUEST) {
    throw new Error(`VITE_POSTS_PER_SYNC must be an integer between 1 and ${MAX_POSTS_PER_REQUEST}`)
  }
  return postsPerSync
}

async function describeRejection(response: Response) {
  const body = (await response.json().catch(() => null)) as InstagramErrorResponse | null
  const reason = body?.error?.message
  return reason
    ? `Instagram API responded with HTTP ${response.status}: ${reason}`
    : `Instagram API responded with HTTP ${response.status}`
}

async function fetchFromInstagram(url: URL) {
  try {
    return await fetch(url)
  } catch (error) {
    const cause = error instanceof Error && error.cause instanceof Error ? error.cause.message : String(error)
    throw new Error(`Could not reach Instagram: ${cause}`, { cause: error })
  }
}

function createMetaUrl(
  { userId, accessToken, account }: InstagramCredentials,
  postsPerPage: number,
  cursor?: string,
) {
  const url = new URL(`${GRAPH_API_URL}/${userId}`)
  url.searchParams.set(
    'fields',
    `business_discovery.username(${account}){media_count,media${cursor ? `.after(${cursor})` : ''}.limit(${postsPerPage}){id,caption,timestamp,like_count,media_type,media_url,children{media_type,media_url}}}`,
  )
  url.searchParams.set('access_token', accessToken)
  return url
}

function getCacheKey(credentials: InstagramCredentials, postsPerPage: number, cursor: string) {
  return JSON.stringify([credentials.userId, credentials.account, postsPerPage, cursor])
}

function getTotalPages(metaPage: MetaMediaPage, page: number, postsPerPage: number) {
  return metaPage.mediaCount === undefined
    ? metaPage.nextUrl
      ? page + 1
      : page
    : Math.ceil(metaPage.mediaCount / postsPerPage)
}

function cacheMetaPage(key: string, url: URL, refresh = false): Promise<MetaMediaPage> {
  const existing = metaPageCache.get(key)
  if (!refresh && existing && existing.expiresAt > Date.now()) return existing.response
  if (existing) metaPageCache.delete(key)

  const response = (async () => {
    const result = await fetchFromInstagram(url)
    if (!result.ok) throw new Error(await describeRejection(result))

    const body = (await result.json()) as BusinessDiscoveryResponse
    const media = body.business_discovery?.media
    if (!media?.data) throw new Error('Instagram API returned an invalid media response')

    return {
      posts: media.data.map(normalizeMedia),
      mediaCount: body.business_discovery?.media_count,
      nextUrl: media.paging?.next,
      after: media.paging?.cursors?.after,
    }
  })()

  metaPageCache.set(key, { expiresAt: Date.now() + CACHE_TTL_MS, response })
  if (metaPageCache.size > 500) {
    const oldestKey = metaPageCache.keys().next().value
    if (oldestKey !== undefined) metaPageCache.delete(oldestKey)
  }
  void response.catch(() => {
    if (metaPageCache.get(key)?.response === response) metaPageCache.delete(key)
  })
  return response
}

export async function getInstagramPosts(
  credentials: InstagramCredentials,
  page: number,
  postsPerPage = getPostsPerPage(),
  after?: string,
): Promise<PostsPage> {
  if (!Number.isSafeInteger(page) || page < 1) {
    throw new Error('Page must be a positive integer')
  }

  if (after !== undefined) {
    if (!after || after.length > 4096) throw new Error('Invalid Instagram pagination cursor')
    const metaPage = await cacheMetaPage(
      getCacheKey(credentials, postsPerPage, after),
      createMetaUrl(credentials, postsPerPage, after),
    )
    return {
      posts: metaPage.posts,
      page,
      totalPages: getTotalPages(metaPage, page, postsPerPage),
      hasNextPage: Boolean(metaPage.nextUrl),
      nextCursor: metaPage.after,
    }
  }

  let url: URL | undefined = createMetaUrl(credentials, postsPerPage)
  let cursor = 'first'
  let mediaCount: number | undefined

  for (let currentPage = 1; currentPage <= page; currentPage++) {
    if (!url) {
      const totalPages =
        mediaCount === undefined ? currentPage - 1 : Math.ceil(mediaCount / postsPerPage)
      return { posts: [], page, totalPages, hasNextPage: false }
    }

    const metaPage = await cacheMetaPage(getCacheKey(credentials, postsPerPage, cursor), url)
    mediaCount ??= metaPage.mediaCount
    const totalPages = mediaCount === undefined ? 0 : Math.ceil(mediaCount / postsPerPage)

    if (totalPages > 0 && page > totalPages) {
      return { posts: [], page, totalPages, hasNextPage: false }
    }

    if (currentPage === page) {
      return {
        posts: metaPage.posts,
        page,
        totalPages: getTotalPages(metaPage, page, postsPerPage),
        hasNextPage: Boolean(metaPage.nextUrl),
        nextCursor: metaPage.after,
      }
    }

    if (!metaPage.nextUrl) {
      return {
        posts: [],
        page,
        totalPages: getTotalPages(metaPage, currentPage, postsPerPage),
        hasNextPage: false,
      }
    }

    url = new URL(metaPage.nextUrl)
    if (url.hostname !== 'graph.facebook.com') {
      throw new Error('Instagram API returned an invalid pagination URL')
    }
    cursor = metaPage.after ?? String(currentPage + 1)
  }

  throw new Error('Could not resolve the requested Instagram page')
}

export async function getAllInstagramPosts(
  credentials: InstagramCredentials,
  pauseBetweenPages: () => Promise<void> = () => new Promise((resolve) => setTimeout(resolve, 1000)),
): Promise<Post[]> {
  const postsPerRequest = getPostsPerSync()
  const posts: Post[] = []
  const visitedCursors = new Set<string>()
  let cursor: string | undefined
  let expectedPostCount: number | undefined

  for (;;) {
    const cursorKey = cursor ?? 'first'
    if (visitedCursors.has(cursorKey)) {
      throw new Error('Instagram API returned a repeated pagination cursor')
    }
    visitedCursors.add(cursorKey)

    const metaPage = await cacheMetaPage(
      getCacheKey(credentials, postsPerRequest, cursorKey),
      createMetaUrl(credentials, postsPerRequest, cursor),
      true,
    )
    expectedPostCount ??= metaPage.mediaCount
    posts.push(...metaPage.posts)

    const morePostsExpected = expectedPostCount !== undefined && posts.length < expectedPostCount
    if (!metaPage.nextUrl && !morePostsExpected) {
      return posts
    }
    if (!metaPage.after) {
      if (morePostsExpected) {
        throw new Error(
          `Instagram reports ${expectedPostCount} posts, but returned no continuation cursor after ${posts.length}`,
        )
      }
      throw new Error('Instagram API returned an invalid pagination cursor')
    }
    if (metaPage.nextUrl) {
      const nextUrl = new URL(metaPage.nextUrl)
      if (nextUrl.hostname !== 'graph.facebook.com') {
        throw new Error('Instagram API returned an invalid pagination URL')
      }
    }

    await pauseBetweenPages()
    cursor = metaPage.after
  }
}
