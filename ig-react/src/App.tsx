import { useEffect, useState, type MouseEvent } from 'react'
import './App.css'

interface Post {
  id: string
  caption: string
  timestamp: string
  likeCount: number | null
  photoUrls: string[]
  hashtags: string[]
}

interface PostsPage {
  posts: Post[]
  page: number
  totalPages: number
}

interface PageLoadState {
  page: number
  posts: Post[]
  totalPages: number
  failure: string | null
}

const MAX_CAPTION_LENGTH = 256

function formatCaption(caption: string) {
  if (caption.length <= MAX_CAPTION_LENGTH) return caption
  return caption.slice(0, MAX_CAPTION_LENGTH) + '…'
}

function readPageFromUrl() {
  const page = Number(new URLSearchParams(window.location.search).get('page') ?? '1')
  return Number.isSafeInteger(page) && page > 0 ? page : 1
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

function App() {
  const [page, setPage] = useState(readPageFromUrl)
  const [loadedPage, setLoadedPage] = useState<PageLoadState>({
    page: 0,
    posts: [],
    totalPages: 0,
    failure: null,
  })
  const isLoading = loadedPage.page !== page
  const failure = loadedPage.page === page ? loadedPage.failure : null
  const posts = loadedPage.page === page ? loadedPage.posts : []
  const totalPages = loadedPage.totalPages

  useEffect(() => {
    const updatePageFromHistory = () => setPage(readPageFromUrl())
    window.addEventListener('popstate', updatePageFromHistory)
    return () => window.removeEventListener('popstate', updatePageFromHistory)
  }, [])

  useEffect(() => {
    let cancelled = false

    async function loadPage() {
      try {
        const response = await fetch(`/api/instagram/posts?page=${page}`)
        if (!response.ok) throw new Error(await readFailure(response))
        const result = (await response.json()) as PostsPage
        if (cancelled) return

        const lastPage = Math.max(result.totalPages, 1)
        if (page > lastPage) {
          const url = new URL(window.location.href)
          url.searchParams.set('page', String(lastPage))
          window.history.replaceState(null, '', url)
          setPage(lastPage)
          return
        }

        setLoadedPage({ page, posts: result.posts, totalPages: result.totalPages, failure: null })
      } catch (error: unknown) {
        if (cancelled) return
        console.error('Failed to fetch Instagram posts:', error)
        setLoadedPage((current) => ({
          ...current,
          page,
          posts: [],
          failure: error instanceof Error ? error.message : 'Error desconocido',
        }))
      }
    }

    void loadPage()

    return () => {
      cancelled = true
    }
  }, [page])

  function navigateToPage(event: MouseEvent<HTMLAnchorElement>, targetPage: number) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    const url = new URL(window.location.href)
    url.searchParams.set('page', String(targetPage))
    window.history.pushState(null, '', url)
    setPage(targetPage)
  }

  return (
    <main>
      <h1>Posts de Instagram</h1>
      {isLoading && <p role="status">Cargando publicaciones de la página {page}...</p>}
      {failure && <p role="alert">No se pudieron cargar las publicaciones: {failure}</p>}
      <ul>
        {posts.map((post) => (
          <li key={post.id}>
            <time dateTime={post.timestamp}>
              {new Date(post.timestamp).toLocaleDateString('es-ES')}
            </time>
            <p>{formatCaption(post.caption)}</p>
            {post.likeCount !== null && <p>Me gusta: {post.likeCount}</p>}
            {post.hashtags.length > 0 && <p>{post.hashtags.join(' ')}</p>}
            {post.photoUrls.length > 0 && (
              <div className="post-photos">
                {post.photoUrls.map((photoUrl, index) => (
                  <a href={photoUrl} key={photoUrl} target="_blank" rel="noreferrer">
                    <img
                      className="post-photo"
                      src={photoUrl}
                      alt={`Foto ${index + 1} del post de Instagram`}
                    />
                  </a>
                ))}
              </div>
            )}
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
                    href={`?page=${pageNumber}`}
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
  )
}

export default App
