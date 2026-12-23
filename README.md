# ✅ Todo App Pro

[![Deploy en GitHub Pages](https://github.com/SeAcaboElPAI/90/actions/workflows/deploy.yml/badge.svg)](https://github.com/SeAcaboElPAI/90/actions/workflows/deploy.yml)
![TypeScript](https://img.shields.io/badge/TypeScript-5.6%20%C2%B7%20strict-3178C6?logo=typescript&logoColor=white)
![HTML5](https://img.shields.io/badge/HTML5-sem%C3%A1ntico-E34F26?logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-moderno-1572B6?logo=css&logoColor=white)
![GitHub Pages](https://img.shields.io/badge/GitHub%20Pages-despliegue%20autom%C3%A1tico-222222?logo=githubpages)
![Licencia](https://img.shields.io/badge/Licencia-MIT-2ea44f)

Aplicación web profesional de **lista de tareas** construida con **TypeScript en modo estricto**, **HTML5 semántico** y **CSS3 moderno**, con **arquitectura por capas**, accesibilidad de serie y **despliegue automático en GitHub Pages** mediante GitHub Actions.

> 🎯 **Preconfigurado para [`SeAcaboElPAI/90`](https://github.com/SeAcaboElPAI/90)**: los badges, el `homepage` de `package.json` y el enlace del pie de `index.html` ya apuntan a tu repositorio. Solo necesitas subir el código y seguir los pasos de despliegue de más abajo.

---

## ✨ Funcionalidades

| # | Funcionalidad | Detalle |
|---|---------------|---------|
| 1 | ➕ Añadir tareas | Validación: sin tareas vacías, `trim()` y colapso de espacios múltiples, máximo 200 caracteres |
| 2 | ✅ Completar / reabrir | Checkbox accesible con `aria-label` dinámico |
| 3 | ✏️ Edición inline | Doble clic (o `Enter`/`F2` con foco, o botón ✏️) · `Enter` o *blur* guardan · `Escape` cancela |
| 4 | 🗑️ Eliminar | Borrado individual y botón «Limpiar completadas (n)» |
| 5 | 🔎 Filtros | **Todas · Pendientes · Completadas** (radios accesibles con navegación por teclado) |
| 6 | 🔢 Contador dinámico | Pendientes en tiempo real con plural correcto y región `aria-live` |
| 7 | 💾 Persistencia | `localStorage` con `try/catch`, validación de esquema y **3 tareas de ejemplo solo en la primera visita** |
| 8 | 🌗 Tema automático | Modo claro/oscuro según `prefers-color-scheme`, sin JavaScript |
| 9 | ♿ Accesibilidad | HTML semántico, foco visible, gestión de foco tras re-render, anuncios para lectores de pantalla, `prefers-reduced-motion` |

---

## 🏛️ Arquitectura por capas

Separación estricta de responsabilidades con la analogía del restaurante:

```text
┌─────────────────────────────────────────────┐
│  🍽️  CAPA VISUAL — "Comedor"                 │
│  src/ui/todo.ui.ts · clase TodoUI           │
│  Única capa que toca el DOM. Eventos,       │
│  render seguro (textContent) y foco.        │
└──────────────────┬──────────────────────────┘
                   │ invoca la API pública
┌──────────────────▼──────────────────────────┐
│  👨‍🍳  CAPA DE LÓGICA — "Cocina"               │
│  src/services/todo.service.ts · TodoService │
│  CRUD, validación, filtrado y persistencia  │
│  segura. 100% desacoplada del DOM.          │
└──────────────────┬──────────────────────────┘
                   │ usa los contratos
┌──────────────────▼──────────────────────────┐
│  📦  CAPA DE DATOS — "Despensa"              │
│  src/types/todo.types.ts                    │
│  Interfaces, tipos y type guards. Cero any. │
└─────────────────────────────────────────────┘
```

| Capa | Archivo | Responsabilidad | Regla de oro |
|------|---------|-----------------|--------------|
| **Datos** | `src/types/todo.types.ts` | `Todo`, `FilterType`, `isTodo()`, `isFilterType()`, constantes | Solo contratos y guards; sin lógica de negocio |
| **Lógica** | `src/services/todo.service.ts` | CRUD, normalización, validación, filtros, `localStorage` con `try/catch` | No conoce el DOM; el `Storage` es inyectable (testeable) |
| **Visual** | `src/ui/todo.ui.ts` | Escuchar eventos, delegación, render con `textContent`, contadores, foco, anuncios | No decide reglas de negocio; solo pide y pinta |
| **Entrada** | `src/main.ts` | *Composition root*: instancia y cablea las capas al cargar el DOM | Único punto de arranque |

**Flujo de datos unidireccional:** evento DOM → `TodoUI` → método de `TodoService` → estado + persistencia → `render()` repinta desde el estado. El estado vive en un único sitio (el servicio), nunca en el DOM.

---

## 📁 Estructura de carpetas

```text
todo-app-pro/
├── index.html                  # Estructura semántica y accesible (rutas ./ relativas)
├── styles.css                  # Variables CSS, responsive, modo claro/oscuro automático
├── tsconfig.json               # strict: true, ES2020, outDir: dist, rootDir: src
├── package.json                # Scripts y typescript como devDependency
├── .gitignore                  # node_modules/, dist/, .env, .DS_Store
├── .github/
│   └── workflows/
│       └── deploy.yml          # CI/CD oficial de GitHub Pages en cada push a main
├── README.md                   # Este documento
├── src/                        # Código fuente TypeScript
│   ├── main.ts                 # Punto de entrada
│   ├── types/
│   │   └── todo.types.ts       # Capa de Datos
│   ├── services/
│   │   └── todo.service.ts     # Capa de Lógica
│   └── ui/
│       └── todo.ui.ts          # Capa Visual
└── dist/                       # Generado por `npm run build` (ignorado por Git)
    ├── main.js
    ├── types/todo.types.js
    ├── services/todo.service.js
    └── ui/todo.ui.js
```

> 💡 `dist/` **no se versiona**: lo genera `npm run build` en tu máquina y también el workflow de GitHub Actions antes de publicar. Por eso el repositorio queda limpio y el sitio publicado siempre lleva el JS recién compilado.

---

## 🚀 Ejecutar en local (paso a paso)

**Requisitos:** [Node.js](https://nodejs.org) 18 o superior (recomendado 22 LTS).

```bash
# 1. Entrar en la carpeta del proyecto
cd todo-app-pro

# 2. Instalar la única dependencia de desarrollo (TypeScript)
npm install

# 3. Compilar TypeScript → dist/
npm run build

# 4. Servir la carpeta con cualquier servidor estático, por ejemplo:
npx --yes serve@14 .          # → http://localhost:3000
# o bien, si tienes Python:
python3 -m http.server 8080   # → http://localhost:8080
```

> ⚠️ **No abras `index.html` con doble clic (`file://`)**: los módulos ES nativos
> (`<script type="module">`) están sujetos a CORS y el navegador los bloquea con
> ese protocolo. Usa siempre un servidor local como los de arriba.

**Modo desarrollo:** `npm run watch` recompila automáticamente al guardar cambios en `src/`.

---

## 🌐 Activar GitHub Pages (paso a paso)

1. **Crea el repositorio** vacío en GitHub llamado `90` (si aún no existe; no añadas README ni licencia desde la web para evitar conflictos).
2. **Sube el proyecto**:

   ```bash
   git init
   git add .
   git commit -m "feat: todo app pro con arquitectura por capas"
   git branch -M main
   git remote add origin https://github.com/SeAcaboElPAI/90.git
   git push -u origin main
   ```

3. En el repositorio, ve a **Settings → Pages** y en **Build and deployment → Source** selecciona **GitHub Actions** (el workflow también intenta activarlo automáticamente con `enablement: true`).
4. **Listo.** Cada `push` a `main` dispara `.github/workflows/deploy.yml`: instala Node.js 22 → `npm install` → `npm run build` → sube la **raíz del proyecto** (con `dist/` recién compilado) → despliega.
5. Sigue el progreso en la pestaña **Actions**. Al terminar, tu app estará en:

   ```text
   https://seacaboelpai.github.io/90/
   ```

**¿Por qué funciona en una subcarpeta sin tocar nada?** Porque `index.html` usa rutas relativas (`./styles.css`, `./dist/main.js`) y los `import` de TypeScript llevan extensión `.js` (`./services/todo.service.js`), tal y como los necesita el navegador con módulos ES nativos. Nada de rutas absolutas ni bundlers.

---

## ⚙️ Scripts de npm

| Script | Descripción |
|--------|-------------|
| `npm run build` | Compila TypeScript a `dist/` (`tsc`) |
| `npm run watch` | Compilación continua al guardar |
| `npm run typecheck` | Verifica tipos sin emitir archivos (`tsc --noEmit`) |
| `npm run clean` | Borra `dist/` (multiplataforma, sin dependencias extra) |
| `npm start` | Servidor estático local con `serve` (requiere `build` previo) |

---

## 🔐 Seguridad y robustez

- **Anti-XSS:** todo texto de usuario se inserta con `textContent` / `createElement`. Nunca se usa `innerHTML`.
- **Persistencia defensiva:** lecturas y escrituras de `localStorage` envueltas en `try/catch`; sondeo de escritura al arrancar (modo privado, cuotas, bloqueos). Si no hay almacenamiento, la app sigue funcionando en memoria y muestra un aviso.
- **Esquema validado en runtime:** el JSON restaurado pasa por *type guards* (`isTodo`); los registros corruptos se descartan y, si el estado es irrecuperable, se restauran los ejemplos.
- **TypeScript ultra-estricto:** `strict`, `noUncheckedIndexedAccess`, `noUnusedLocals`, `noUnusedParameters`, `noImplicitReturns`, `noFallthroughCasesInSwitch`, `verbatimModuleSyntax` y `noEmitOnError`. Prohibido `any` y las aserciones no-null.
- **IDs robustos:** `crypto.randomUUID()` con respaldo para contextos no seguros.
- **Solo la primera visita:** los ejemplos se siembran únicamente si la clave no existe; si borras todas las tareas, no reaparecen.

---

## 🛠️ Solución de problemas

| Síntoma | Causa probable | Solución |
|---------|----------------|----------|
| Página en blanco en local | Abriste `index.html` con `file://` o falta `dist/` | Usa un servidor local y ejecuta `npm run build` |
| 404 en GitHub Pages | El despliegue aún no termina o la fuente no es GitHub Actions | Revisa **Actions** y **Settings → Pages → Source** |
| El workflow falla en «Deploy» | Pages no está activado | **Settings → Pages → Source: GitHub Actions** y relanza el workflow |
| Los cambios no se guardan | `localStorage` bloqueado (modo privado/navegador) | La app lo avisa y sigue funcionando en memoria |
| Error de tipos al compilar | Modificaste `src/` | `npm run typecheck` te señala archivo y línea exactos |

---

## 📄 Licencia

[MIT](https://opensource.org/licenses/MIT) — úsalo, modifícalo y compártelo libremente.
