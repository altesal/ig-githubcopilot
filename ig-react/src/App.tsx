import { useEffect, useState, type FormEvent, type MouseEvent } from 'react'
import './App.css'

interface Post {
  id: string
  caption: string
  timestamp: string
  eventDate: string | null
  likeCount: number | null
  photoUrls: string[]
  hashtags: string[]
}

interface PostsPage {
  posts: Post[]
  page: number
  totalPages: number
  totalPosts: number
  mcmHashtags: { hashtag: string; postCount: number }[]
}

interface PageLoadState {
  page: number
  hashtag: string | null
  search: string
  posts: Post[]
  totalPages: number
  totalPosts: number
  failure: string | null
}

function formatCaption(caption: string) {
  return caption
    .replace(/(?<!\d)\d{8}(?!\d)/gu, '')
    .replace(/^\s*(?:#[\p{L}\p{N}_]+\s*)+/u, '')
    .replace(/(?:\s+#[\p{L}\p{N}_]+)+\s*$/u, '')
    .replace(/[ \t]{2,}/gu, ' ')
    .replace(/[ \t]*\n[ \t]*/gu, '\n')
    .replace(/\n{3,}/gu, '\n\n')
    .trim()
}

function formatEventDate(eventDate: string) {
  const [year, month, day] = eventDate.split('-')
  return `${day}/${month}/${year}`
}

function getHashtagSizeClass(postCount: number, postCounts: number[]) {
  const distinctCounts = [...new Set(postCounts)].sort((first, second) => first - second)
  const countIndex = distinctCounts.indexOf(postCount)
  const sizeTier =
    distinctCounts.length < 2
      ? 5
      : Math.round((countIndex / (distinctCounts.length - 1)) * 4) + 1
  return `hashtag-size-${sizeTier}`
}

function readPageFromUrl() {
  const page = Number(new URLSearchParams(window.location.search).get('page') ?? '1')
  return Number.isSafeInteger(page) && page > 0 ? page : 1
}

function readHashtagFromUrl() {
  return new URLSearchParams(window.location.search).get('hashtag')
}

function readSearchFromUrl() {
  return new URLSearchParams(window.location.search).get('search') ?? ''
}

function getVisiblePages(totalPages: number, currentPage: number) {
  const pages = new Set([1, 2, 3, currentPage - 1, currentPage, currentPage + 1, totalPages])
  const sortedPages = [...pages].filter((page) => page > 0 && page <= totalPages).sort((a, b) => a - b)
  const visiblePages: (number | null)[] = []

  for (const page of sortedPages) {
    const previousPage = visiblePages.at(-1)
    if (typeof previousPage === 'number' && page - previousPage > 1) visiblePages.push(null)
    visiblePages.push(page)
  }

  return visiblePages
}

async function readFailure(response: Response) {
  const body = (await response.json().catch(() => null)) as { message?: string } | null
  return body?.message ?? `HTTP ${response.status}`
}

function PostPhotos({ photoUrls }: { photoUrls: string[] }) {
  const [activePhotoIndex, setActivePhotoIndex] = useState(0)

  function showPreviousPhoto() {
    setActivePhotoIndex((current) => (current - 1 + photoUrls.length) % photoUrls.length)
  }

  function showNextPhoto() {
    setActivePhotoIndex((current) => (current + 1) % photoUrls.length)
  }

  return (
    <div className="post-photos">
      <div className="post-photo-viewport">
        <div
          className="post-photo-track"
          style={{ transform: `translateX(-${activePhotoIndex * 100}%)` }}
        >
          {photoUrls.map((photoUrl, index) => (
            <a href={photoUrl} key={photoUrl} target="_blank" rel="noreferrer">
              <img
                className="post-photo"
                src={photoUrl}
                alt={`Foto ${index + 1} del post de Instagram`}
              />
            </a>
          ))}
        </div>
      </div>
      {photoUrls.length > 1 && (
        <>
          <button
            className="post-photo-arrow post-photo-arrow--previous"
            type="button"
            aria-label="Foto anterior"
            onClick={showPreviousPhoto}
          >
            ‹
          </button>
          <button
            className="post-photo-arrow post-photo-arrow--next"
            type="button"
            aria-label="Foto siguiente"
            onClick={showNextPhoto}
          >
            ›
          </button>
        </>
      )}
    </div>
  )
}

function App() {
  const [page, setPage] = useState(readPageFromUrl)
  const [selectedHashtag, setSelectedHashtag] = useState(readHashtagFromUrl)
  const [selectedSearch, setSelectedSearch] = useState(readSearchFromUrl)
  const [searchText, setSearchText] = useState(readSearchFromUrl)
  const [isMobile, setIsMobile] = useState(() => window.innerWidth <= 720)
  const [mcmHashtags, setMcmHashtags] = useState<PostsPage['mcmHashtags']>([])
  const hashtagCounts = mcmHashtags.map(({ postCount }) => postCount)
  const [loadedPage, setLoadedPage] = useState<PageLoadState>({
    page: 0,
    hashtag: null,
    search: '',
    posts: [],
    totalPages: 0,
    totalPosts: 0,
    failure: null,
  })
  const isLoading =
    loadedPage.page !== page ||
    loadedPage.hashtag !== selectedHashtag ||
    loadedPage.search !== selectedSearch
  const failure = isLoading ? null : loadedPage.failure
  const posts = isLoading ? [] : loadedPage.posts
  const totalPages = isLoading ? 0 : loadedPage.totalPages
  const totalPosts =
    !isLoading &&
    !failure &&
    Number.isSafeInteger(loadedPage.totalPosts) &&
    loadedPage.totalPosts >= 0
      ? loadedPage.totalPosts
      : null

  useEffect(() => {
    const updatePageFromHistory = () => {
      setPage(readPageFromUrl())
      setSelectedHashtag(readHashtagFromUrl())
      const search = readSearchFromUrl()
      setSelectedSearch(search)
      setSearchText(search)
    }
    window.addEventListener('popstate', updatePageFromHistory)
    return () => window.removeEventListener('popstate', updatePageFromHistory)
  }, [])

  useEffect(() => {
    const updateViewport = () => setIsMobile(window.innerWidth <= 720)
    window.addEventListener('resize', updateViewport)
    return () => window.removeEventListener('resize', updateViewport)
  }, [])

  useEffect(() => {
    let cancelled = false

    async function loadPage() {
      try {
        const query = new URLSearchParams({ page: String(page) })
        if (selectedHashtag && !isMobile) query.set('hashtag', selectedHashtag)
        if (selectedSearch) query.set('search', selectedSearch)
        const response = await fetch(`/api/instagram/posts?${query}`)
        if (!response.ok) throw new Error(await readFailure(response))
        const result = (await response.json()) as PostsPage
        if (cancelled) return
        setMcmHashtags(result.mcmHashtags)

        const lastPage = Math.max(result.totalPages, 1)
        if (page > lastPage) {
          const url = new URL(window.location.href)
          url.searchParams.set('page', String(lastPage))
          window.history.replaceState(null, '', url)
          setPage(lastPage)
          return
        }

        setLoadedPage({
          page,
          hashtag: selectedHashtag,
          search: selectedSearch,
          posts: result.posts,
          totalPages: result.totalPages,
          totalPosts: result.totalPosts,
          failure: null,
        })
      } catch (error: unknown) {
        if (cancelled) return
        console.error('Failed to fetch Instagram posts:', error)
        setLoadedPage((current) => ({
          ...current,
          page,
          hashtag: selectedHashtag,
          search: selectedSearch,
          posts: [],
          totalPosts: 0,
          failure: error instanceof Error ? error.message : 'Error desconocido',
        }))
      }
    }

    void loadPage()

    return () => {
      cancelled = true
    }
  }, [page, selectedHashtag, selectedSearch, isMobile])

  function navigateToPage(event: MouseEvent<HTMLAnchorElement>, targetPage: number) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    const url = new URL(window.location.href)
    url.searchParams.set('page', String(targetPage))
    window.history.pushState(null, '', url)
    setPage(targetPage)
  }

  function selectHashtag(hashtag: string | null) {
    const url = new URL(window.location.href)
    url.searchParams.set('page', '1')
    if (hashtag) url.searchParams.set('hashtag', hashtag)
    else url.searchParams.delete('hashtag')
    window.history.pushState(null, '', url)
    setPage(1)
    setSelectedHashtag(hashtag)
    window.scrollTo(0, 0)
  }

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const search = searchText.trim()
    const url = new URL(window.location.href)
    url.searchParams.set('page', '1')
    if (search) url.searchParams.set('search', search)
    else url.searchParams.delete('search')
    window.history.pushState(null, '', url)
    setPage(1)
    setSelectedSearch(search)
    setSearchText(search)
    window.scrollTo(0, 0)
  }

  return (
    <div className="page-layout">
      <aside className="hashtag-sidebar" aria-label="Filtros de hashtags">
        <ul className="hashtag-list">
          <li>
            <button
              className="hashtag-filter"
              type="button"
              aria-pressed={selectedHashtag === null}
              onClick={() => selectHashtag(null)}
            >
              Todos
            </button>
          </li>
          {mcmHashtags.map(({ hashtag, postCount }) => (
            <li key={hashtag}>
              <button
                className={`hashtag-filter ${getHashtagSizeClass(postCount, hashtagCounts)}`}
                type="button"
                aria-pressed={selectedHashtag === hashtag}
                onClick={() => selectHashtag(hashtag)}
              >
                {hashtag.slice(1, -4).toUpperCase()} ({postCount})
              </button>
            </li>
          ))}
        </ul>
      </aside>
      <main className="posts-content">
        <form className="caption-search" role="search" onSubmit={submitSearch}>
          {(totalPosts !== null || selectedHashtag) && (
            <div
              className={`search-result-info${totalPosts === null ? ' search-result-info--filter-only' : ''}`}
            >
              {totalPosts !== null && (
                <output className="search-result-count" aria-live="polite" aria-atomic="true">
                  {totalPosts} {totalPosts === 1 ? 'post encontrado' : 'Posts encontrados'}
                </output>
              )}
              {selectedHashtag && (
                <span className="active-hashtag-filter">
                  Filtro: {selectedHashtag.slice(1, -4).toUpperCase()}
                </span>
              )}
            </div>
          )}
          <label className="visually-hidden" htmlFor="caption-search-input">
            Busca lo que te interesa...
          </label>
          <input
            id="caption-search-input"
            type="search"
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
            placeholder="Busca lo que te interesa..."
          />
          <button type="submit">Buscar</button>
        </form>
        {isLoading && <p role="status">Cargando publicaciones de la página {page}...</p>}
        {failure && <p role="alert">No se pudieron cargar las publicaciones: {failure}</p>}
        <ul className="posts-list">
          {posts.map((post) => (
            <li key={post.id}>
              <div className="post-details">
                {post.photoUrls.length > 0 && <PostPhotos photoUrls={post.photoUrls} />}
                <p className="post-caption">
                  {post.likeCount !== null && (
                    <>
                      <span
                        className="like-count"
                        role="img"
                        aria-label={`Me gusta: ${post.likeCount}`}
                      >
                        <svg viewBox="0 0 24 24" aria-hidden="true">
                          <path d="M12 21.35 10.55 20C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09A6 6 0 0 1 16.5 3C19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.51L12 21.35Z" />
                        </svg>
                        {post.likeCount}
                      </span>
                    </>
                  )}
                  {post.eventDate && (
                    <>
                      {(post.likeCount !== null || post.caption) && ' '}
                      <time dateTime={post.eventDate}>{formatEventDate(post.eventDate)}</time>
                    </>
                  )}
                  {post.eventDate && post.caption && ' '}
                  {formatCaption(post.caption)}
                </p>
              </div>
            </li>
          ))}
        </ul>
        {totalPages > 1 && (
          <nav aria-label="Paginación de publicaciones">
            <ul className="pagination">
              {getVisiblePages(totalPages, page).map((pageNumber, index) =>
                pageNumber === null ? (
                  <li key={`ellipsis-${index}`} aria-hidden="true">
                    …
                  </li>
                ) : (
                  <li key={pageNumber}>
                    <a
                      href={`?page=${pageNumber}${selectedHashtag ? `&hashtag=${encodeURIComponent(selectedHashtag)}` : ''}${selectedSearch ? `&search=${encodeURIComponent(selectedSearch)}` : ''}`}
                      aria-current={pageNumber === page ? 'page' : undefined}
                      onClick={(event) => navigateToPage(event, pageNumber)}
                    >
                      {pageNumber}
                    </a>
                  </li>
                ),
              )}
            </ul>
          </nav>
        )}
      </main>
    </div>
  )
}

export default App
