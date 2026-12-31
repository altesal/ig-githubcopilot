# Ejecutar la aplicación desde Visual Studio Code

### Terminal 1: 

PS C:\repo\mirepo> $env:NODE_EXTRA_CA_CERTS="C:\Users\nom_user\certs\certifcado-ca.pem"

PS C:\repo\mirepo> npm run server

### Terminal 2: 

PS C:\repo\mirepo> npm run dev

### Configuración de paginación

Define `VITE_POSTS_PER_PAGE` en `.env` para el servidor local y en las variables de entorno del proyecto Vercel para el despliegue. El valor predeterminado es `12`; se aceptan enteros entre 1 y 100. Esta variable solo controla la paginación de lectura de la aplicación.

La API pagina los posts guardados en PostgreSQL, ordenados por `eventdate` descendente (sin fecha, al final). Junto a la caja de búsqueda muestra el total de posts coincidentes con la búsqueda y el hashtag activos, independientemente de la página actual. Cada post muestra el corazón con los likes, `eventdate` en formato `dd/mm/yyyy` y después el caption completo, sin la fecha de publicación, cadenas `YYYYMMDD` ni hashtags al principio o al final; los hashtags insertados en medio del texto se conservan. El lateral muestra los hashtags que terminan en `_mcm`, sin `#` ni sufijo, en mayúsculas y con el número de posts correspondiente; al seleccionarlos, los posts se filtran por ese hashtag. La caja de búsqueda filtra por subcadena del caption sin distinguir mayúsculas y minúsculas; búsqueda, hashtag y paginación se aplican conjuntamente.

## PostgreSQL en Neon y sincronización

El proyecto Neon tiene las ramas `production` y `preview`. La aplicación usa la base de datos `MCMIG` de la rama indicada por su `DATABASE_URL`; la tabla `instagram_posts` se crea y migra automáticamente al leer o sincronizar por primera vez. Guarda el ID de Instagram, fecha del post, `eventdate` (primera fecha válida `YYYYMMDD` del caption, o `NULL`), texto, likes (puede ser `NULL`), URLs de fotografías y hashtags en arreglos JSONB.

El endpoint de lectura obtiene los posts desde PostgreSQL. Para actualizar la tabla localmente:

```powershell
npm run sync:instagram
```

La sincronización solicita a Meta lotes del tamaño de `VITE_POSTS_PER_SYNC` (por defecto 12; se aceptan enteros entre 1 y 100), sigue los cursores secuencialmente y espera un segundo entre páginas. El tamaño del lote no limita el total: se siguen consultando páginas hasta recuperar el total anunciado por `media_count`. Si Meta indica que quedan posts pero no devuelve cursor, la sincronización falla y conserva los datos existentes. Solo reemplaza la tabla después de completar la descarga; la eliminación y la inserción se confirman en una transacción. `VITE_POSTS_PER_SYNC` controla el tamaño de cada petición a Meta; `VITE_POSTS_PER_PAGE` controla cuántos posts muestra cada página al leer PostgreSQL.

En Vercel configura `DATABASE_URL` con la URL pooled de Neon para la base `MCMIG`, además de `IG_USER_ID`, `IG_ACCESS_TOKEN`, `IG_ACCOUNT`, `VITE_POSTS_PER_PAGE`, `VITE_POSTS_PER_SYNC` y un `SYNC_SECRET` largo y aleatorio. La función de sincronización permite hasta 300 segundos para recorrer lotes secuencialmente. Ejecuta la sincronización con:

```http
POST /api/instagram/sync
Authorization: Bearer <SYNC_SECRET>
```

No publiques ni compartas `DATABASE_URL`, `IG_ACCESS_TOKEN` o `SYNC_SECRET`. Si la cuenta crece hasta que el recorrido exceda los 300 segundos, habrá que dividirlo en ejecuciones reanudables.

```
$secure = Read-Host "SYNC_SECRET" -AsSecureString
$secret = [System.Net.NetworkCredential]::new("", $secure).Password
Invoke-RestMethod -Method Post `
  -Uri "https://ig-githubcopilot-ofklborlu-mcmwork.vercel.app/api/instagram/sync" `
  -Headers @{ Authorization = "Bearer $secret" }
Remove-Variable secret, secure
```

# Crear el proyecto
```
 npm create vite@latest ig-react -- --template react-ts
 ```

 Opciones: React + TypeScript + ESLint + NO DevTools


# Instalar las herramientas de testing

npm install -D vitest jsdom   @testing-library/react   @testing-library/jest-dom   @testing-library/user-event

# Configuración del GIT inicial
```
git config --global credential.helper manager
git config --global credential.https://github.com.username <usuario>
git config --global push.autoSetupRemote true
git config --global push.default current
``` 
=============================================================
# Ejecución
## Paso 1. Analizar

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

## Paso 2. Aplicar TDD

Después:

Implementa el primer comportamiento mediante TDD.

Primero escribe una prueba que falle.

No implementes todavía los siguientes comportamientos.

Mantén el código lo más sencillo posible.

## Paso 3. Refactorizar

Cuando pase la prueba:

Revisa el código implementado.

Busca:

Complejidad innecesaria.

Duplicación de conocimiento.

Abstracciones prematuras.

Nombres que no expresen intención.

Elementos que puedan eliminarse.

Propón únicamente mejoras que aumenten la claridad.

No cambies el comportamiento.

Este proceso reduce el riesgo de que Copilot genere estructuras excesivamente complejas.



# ==== DOCU AUTOMATICA DEL PROYECTO ======

# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend updating the configuration to enable type-aware lint rules:

```js
export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...

      // Remove tseslint.configs.recommended and replace with this
      tseslint.configs.recommendedTypeChecked,
      // Alternatively, use this for stricter rules
      tseslint.configs.strictTypeChecked,
      // Optionally, add this for stylistic rules
      tseslint.configs.stylisticTypeChecked,

      // Other configs...
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])

```

You can also install [eslint-plugin-react-x](https://npmx.dev/package/eslint-plugin-react-x) and [eslint-plugin-react-dom](https://npmx.dev/package/eslint-plugin-react-dom) for React-specific lint rules:

```js
// eslint.config.js
import reactX from 'eslint-plugin-react-x'
import reactDom from 'eslint-plugin-react-dom'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...
      // Enable lint rules for React
      reactX.configs['recommended-typescript'],
      // Enable lint rules for React DOM
      reactDom.configs.recommended,
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])

```
