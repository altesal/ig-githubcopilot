# Paso 1. Analizar

En GitHub Copilot Chat:

Quiero consultar los posts de la cuenta pública tldr_newsletter en Instagram y mostrarlos en una aplicación web React.

Antes de escribir código:

Analiza el requisito.
Propón la implementación más sencilla posible.
Identifica los comportamientos que debemos probar.
Indica qué archivos necesitas crear.
Justifica cualquier abstracción o dependencia.

Respeta las instrucciones del repositorio.

No escribas código todavía.


## Análisis del requisito
La app debe mostrar las publicaciones recientes de tldr_newsletter: probablemente imagen o miniatura, texto, fecha y enlace a Instagram. El requisito no especifica cuántas publicaciones mostrar ni si hace falta paginación; para la primera versión asumiría las 12 más recientes, sin paginación.

Hay una limitación importante: que una cuenta sea pública no significa que React pueda consultar libremente su feed. La API oficial de Meta permite Business Discovery para cuentas profesionales bajo ciertos requisitos; no es una API pública de lectura para cualquier cuenta. Además, no conviene poner credenciales de Meta en el navegador. La app necesita un endpoint de servidor que gestione el acceso y entregue los posts a React. Documentación de Business Discovery de Meta.

En este repositorio solo hay una plantilla Vite, sin backend ni integración con Instagram. Por tanto, antes de implementar habría que confirmar que la cuenta y la configuración de Meta permiten obtener esos datos, y dónde se alojaría ese endpoint.

## Implementación más sencilla
React consulta un endpoint del servidor, por ejemplo GET /api/instagram/posts.
El endpoint devuelve una lista normalizada de posts; React no conoce ni gestiona las credenciales de Meta.
La página muestra las publicaciones y contempla los estados de carga, error y lista vacía.
No añadiría paginación, caché ni actualización automática en esta primera versión.
Para mantener el frontend mínimo, no añadiría dependencias ni capas de abstracción por ahora. El componente puede encargarse de la consulta y el renderizado; un servicio separado solo se justificaría si la lógica de acceso creciera o se reutilizara.

## Comportamientos que probaría
Muestra un estado de carga mientras espera la respuesta.
Renderiza los posts recibidos con su contenido y enlace.
Muestra un estado vacío cuando la respuesta no contiene posts.
Muestra un error si falla la consulta y permite reintentar.
El repositorio ya incluye Vitest, jsdom y Testing Library, así que estas pruebas no requieren instalar herramientas adicionales.

## Archivos
Modificar App.tsx: consulta al endpoint y estados de la interfaz.
Modificar App.css y index.css: estilos del feed y adaptación a pantallas pequeñas.
Crear test/App.test.tsx: pruebas de los estados y el renderizado.
No modificaría vite.config.ts ni setup.ts: ya están configurados para pruebas de componentes.
La implementación completa también requiere un endpoint de servidor; como este repositorio no tiene backend, no elegiría una tecnología para él sin confirmar primero el entorno de despliegue y el acceso disponible a la API de Meta. No he escrito ni modificado código.

# Paso 2. Aplicar TDD

Después:

Implementa el primer comportamiento mediante TDD.

Primero escribe una prueba que falle.

No implementes todavía los siguientes comportamientos.

Mantén el código lo más sencillo posible.


## Copilot
Implementé únicamente el estado de carga: al montar, la app solicita /api/instagram/posts y muestra «Cargando publicaciones...» mientras la petición está pendiente.

TDD: la prueba falló al no encontrar el mensaje; tras implementarlo, pasó. También pasan el build y el lint de los archivos modificados.

- Actualicé App.tsx.

- Añadí App.test.tsx.

- Instalé @testing-library/dom: el setup existente la necesitaba para cargar jest-dom. Actualicé package.json y package-lock.json.

No añadí la presentación de posts, el estado vacío ni la interfaz de error/reintento. El endpoint /api/instagram/posts todavía no existe en el repositorio, así que la carga real de publicaciones queda pendiente.

Ver que falla: ejecutar desde el directorio del proyecto:
```
npm run test:run -- test/App.test.tsx

```