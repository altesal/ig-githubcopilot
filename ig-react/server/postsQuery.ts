export type PostsQuery = { page: number; hashtag?: string }

export type PostsQueryResult = PostsQuery | { error: string }

export function parsePostsQuery(url: URL): PostsQueryResult {
  const page = Number(url.searchParams.get('page') ?? '1')
  if (!Number.isSafeInteger(page) || page < 1) {
    return { error: 'El parámetro page debe ser un entero positivo' }
  }

  const hashtag = url.searchParams.get('hashtag') ?? undefined
  if (hashtag && !/^#[\p{L}\p{N}_]+_mcm$/iu.test(hashtag)) {
    return { error: 'El parámetro hashtag debe terminar en _mcm' }
  }

  return { page, hashtag }
}
