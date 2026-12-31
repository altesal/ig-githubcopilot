const MAX_SEARCH_LENGTH = 200

export type PostsQuery = { page: number; hashtag?: string; search?: string }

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

  const search = url.searchParams.get('search')?.trim() ?? ''
  if (search.length > MAX_SEARCH_LENGTH) {
    return { error: `El parámetro search no puede superar ${MAX_SEARCH_LENGTH} caracteres` }
  }

  return { page, hashtag, search: search || undefined }
}
