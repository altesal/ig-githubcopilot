# Ejecutar la aplicación desde Visual Studio Code

### Terminal 1: 

PS C:\repo\mirepo> $env:NODE_EXTRA_CA_CERTS="C:\Users\nom_user\certs\certifcado-ca.pem"

PS C:\repo\mirepo> npm run server

### Terminal 2: 

PS C:\repo\mirepo> npm run dev

### Configuración de paginación

Define `VITE_POSTS_PER_PAGE` en `.env` para el servidor local y en las variables de entorno del proyecto Vercel para el despliegue. El valor predeterminado es `12`; se aceptan enteros entre 1 y 100.

La API pagina usando los cursores de Meta y devuelve el número de páginas a partir de `media_count`. Cada página se cachea durante 10 minutos; en Vercel, la respuesta HTTP se cachea también en el CDN.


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
