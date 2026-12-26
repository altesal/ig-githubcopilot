import { useEffect, useState } from 'react'
import './App.css'

function App() {
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    fetch('/api/instagram/posts')
      .then(() => setIsLoading(false))
      .catch((error: unknown) => {
        console.error('Failed to fetch Instagram posts:', error)
        setIsLoading(false)
      })
  }, [])

  return (
    <main>
      <h1>Posts de @tldr_newsletter</h1>
      {isLoading && <p role="status">Cargando publicaciones...</p>}
    </main>
  )
}

export default App
