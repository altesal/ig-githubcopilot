import { useEffect, useState } from 'react'
import './App.css'

interface Post {
  id: string
  caption: string
  timestamp: string
}

const MAX_CAPTION_LENGTH = 256

function formatCaption(caption: string) {
  if (caption.length <= MAX_CAPTION_LENGTH) return caption
  return caption.slice(0, MAX_CAPTION_LENGTH) + '…'
}

async function readFailure(response: Response) {
  const body = (await response.json().catch(() => null)) as { message?: string } | null
  return body?.message ?? `HTTP ${response.status}`
}

function App() {
  const [isLoading, setIsLoading] = useState(true)
  const [posts, setPosts] = useState<Post[]>([])
  const [failure, setFailure] = useState<string | null>(null)

  useEffect(() => {
    fetch('/api/instagram/posts')
      .then(async (response) => {
        if (!response.ok) throw new Error(await readFailure(response))
        return response.json() as Promise<Post[]>
      })
      .then(setPosts)
      .catch((error: unknown) => {
        console.error('Failed to fetch Instagram posts:', error)
        setFailure(error instanceof Error ? error.message : 'Error desconocido')
      })
      .finally(() => setIsLoading(false))
  }, [])

  return (
    <main>
      <h1>Posts de Instagram</h1>
      {isLoading && <p role="status">Cargando publicaciones...</p>}
      {failure && <p role="alert">No se pudieron cargar las publicaciones: {failure}</p>}
      <ul>
        {posts.map((post) => (
          <li key={post.id}>
            <time dateTime={post.timestamp}>
              {new Date(post.timestamp).toLocaleDateString('es-ES')}
            </time>
            <p>{formatCaption(post.caption)}</p>
          </li>
        ))}
      </ul>
    </main>
  )
}

export default App
