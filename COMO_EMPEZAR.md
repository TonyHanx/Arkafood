# Cómo empezar con ArkaFood

Esta guía es para ti, no para Claude Code. Te lleva desde cero hasta tener la fase 0 corriendo en tu máquina.

## 1. Qué trae este kit

```
arkafood-starter/
├── CLAUDE.md                     contexto que Claude Code lee en cada sesión
├── COMO_EMPEZAR.md               esta guía
├── .gitignore
├── .claude/skills/fase/SKILL.md  comando /fase N para ejecutar una fase completa
├── docs/
│   ├── ESPECIFICACION.md         qué construir y cómo: la fuente de verdad
│   ├── FICHA_TECNICA.md          stack, base de datos, APIs y división back/front
│   ├── PROMPTS_CLAUDE_CODE.md    prompts listos para cada fase
│   └── PROGRESO.md               bitácora que Claude Code va llenando
└── data/
    ├── alimentos_peru.csv        222 alimentos y platos peruanos (editable)
    ├── recetas_componentes.csv   ingredientes de cada plato
    ├── alimentos_peru.json       lo que carga la app (generado)
    ├── recalcular_platos.py      recalcula los platos y valida la base
    └── README_DATOS.md           columnas, origen de los datos y cómo editarlos
```

## 2. Instala las herramientas

En Windows, lo más cómodo es trabajar dentro de WSL 2 con Ubuntu: Docker Desktop ya lo usa por debajo y todos los comandos de esta guía funcionan igual que en Linux. Si prefieres Windows nativo, también se puede; usa PowerShell y evita que el proyecto quede dentro de una carpeta sincronizada con OneDrive.

| Herramienta | Para qué | Instalación | Verificación |
|---|---|---|---|
| Git | Control de versiones | git-scm.com (en Windows, Git for Windows) | `git --version` |
| Node.js LTS | Frontend | nodejs.org (versión LTS) | `node -v` |
| uv | Python y dependencias del backend | ver abajo | `uv --version` |
| Python 3.12 o superior | Backend | `uv python install 3.12` | `uv python list` |
| Docker Desktop | PostgreSQL en contenedor | docker.com (en Linux, Docker Engine) | `docker compose version` |
| VS Code | Editor (opcional) | code.visualstudio.com | |

Instalar uv:

```bash
# macOS, Linux o WSL
curl -LsSf https://astral.sh/uv/install.sh | sh
```

```powershell
# Windows (PowerShell)
powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"
```

Configura tu identidad en Git si nunca lo hiciste:

```bash
git config --global user.name "Tu Nombre"
git config --global user.email "tu@correo.com"
```

## 3. Instala Claude Code

```bash
# macOS, Linux o WSL
curl -fsSL https://claude.ai/install.sh | bash
```

```powershell
# Windows (PowerShell)
irm https://claude.ai/install.ps1 | iex
```

También puedes usar `brew install --cask claude-code` (Homebrew) o `winget install Anthropic.ClaudeCode` (WinGet). La instalación por npm está deprecada.

Al ejecutar `claude` por primera vez te pedirá iniciar sesión. Necesitas un plan de Claude que incluya Claude Code (por ejemplo Pro o Max) o una cuenta de Claude Console con créditos de API; los detalles vigentes están en support.claude.com. Guía oficial de instalación: https://code.claude.com/docs/en/setup

## 4. Crea el repositorio

```bash
unzip arkafood-starter.zip
mv arkafood-starter arkafood
cd arkafood
python3 data/recalcular_platos.py --check   # debe decir "Validación OK"
git init
git add -A
git commit -m "chore: add project kit (spec, food data, Claude Code context)"
```

En PowerShell: `Expand-Archive arkafood-starter.zip -DestinationPath .`, luego `Rename-Item arkafood-starter arkafood` y `py data\recalcular_platos.py --check`.

Ojo con la carpeta oculta `.claude`: si copias archivos a mano en vez de descomprimir, asegúrate de que venga incluida (en macOS, Finder la esconde; muéstrala con `Cmd+Shift+.`).

Te recomiendo crear un repositorio vacío en GitHub y subirlo desde el primer día. Un historial con un commit por fase se ve muy bien en un portafolio para prácticas.

## 5. Primera sesión con Claude Code

```bash
cd arkafood
claude
```

1. Pega el **Prompt 0** de `docs/PROMPTS_CLAUDE_CODE.md`. Claude leerá la especificación y te devolverá un resumen y una lista de dudas. Respóndelas.
2. Escribe `/fase 0` (o pega el prompt de la Fase 0).
3. Lee el plan que te propone y apruébalo o corrígelo.
4. Cuando termine, verifica la fase tú mismo (sección 6 de esta guía).
5. Haz commit, ejecuta `/clear` y sigue con `/fase 1`.

El ciclo es siempre el mismo: una fase por sesión, plan antes de código, verificación manual, commit y `/clear`.

## 6. Qué deberías ver al terminar la fase 0

En tres terminales (los comandos exactos quedarán en el README que escriba Claude):

```bash
docker compose up -d db
cd apps/api && uv run fastapi dev app/main.py
cd apps/web && npm install && npm run dev
```

- http://localhost:8000/api/v1/health responde `{"status": "ok", "database": "ok"}`.
- http://localhost:8000/docs muestra la documentación interactiva de la API.
- http://localhost:5173 muestra la app con la barra de navegación. Con las herramientas de desarrollo del navegador, prueba 360 px de ancho y cambia tu sistema a modo oscuro.

## 7. Consejos para sacarle provecho a Claude Code

- Lee cada plan antes de aprobarlo. Si agrega una dependencia que no entiendes, pregúntale por qué.
- Pídele que te explique lo que no entiendas. Es tu proyecto de portafolio y tienes que poder defenderlo en una entrevista; hay un prompt para eso en `docs/PROMPTS_CLAUDE_CODE.md`.
- Revisa los diffs antes de cada commit (`git diff` o el panel de Git de VS Code).
- Si cambias de idea sobre el producto, primero se actualiza la especificación y después el código.
- No le dejes cambiar valores nutricionales sin revisarlos tú.
- Si una sesión se pone lenta o confusa, usa `/compact`, o `/clear` y el prompt "Retoma el proyecto".

## 8. Si algo falla

| Problema | Qué hacer |
|---|---|
| El puerto 5433 está ocupado | El proyecto publica PostgreSQL en el 5433 para no chocar con un PostgreSQL local en el 5432. Si el 5433 también está ocupado, cambia el puerto en `docker-compose.yml` y en `DATABASE_URL`. |
| `docker` no responde | Abre Docker Desktop y espera a que indique que está corriendo. |
| Errores raros de permisos con npm o uv en Windows | Mueve el proyecto fuera de OneDrive o trabaja dentro de WSL 2. |
| Las tildes se ven mal en Excel | Abre el CSV con *Datos > Desde texto/CSV* y elige UTF-8. |
| Claude Code pide permiso para cada comando | Es normal al inicio. Aprueba los comandos frecuentes con la opción de no volver a preguntar o revísalos con `/permissions`. |
| Claude se desvía de la especificación | Presiona `Esc`, dile qué sección debe respetar y, si hace falta, usa `/rewind` para volver atrás. |

## 9. Sobre los datos

La base trae valores aproximados, pensados para uso personal y educativo. Los platos se calcularon desde recetas estándar y pueden variar entre 20 y 30 % según cómo se preparen. Antes de mostrar la app como algo más serio, contrasta los alimentos principales con las Tablas Peruanas de Composición de Alimentos del INS/CENAN y con las etiquetas de los productos de marca. `data/README_DATOS.md` explica cómo corregir un valor y recalcular todo.
