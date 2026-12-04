# Arquitectura

Distrito es un monolito modular en Jasub. Happier ejecuta las sesiones en el equipo seleccionado. El navegador de Distrito y su MCP HTTP usan la interfaz local.

```mermaid
flowchart LR
    UI["Navegador · oficina y formularios"] --> HTTP["server.mjs · HTTP y MCP"]
    HTTP --> Runtime["office-runtime.mjs"]
    Runtime --> Bridge["bridge.mjs · CLI y MCP de Happier"]
    Bridge <--> Happier["Happier Cloud"]
    Happier <--> Jasub["Agentes en Jasub"]
    Happier <--> Scarlett["Agentes en Scarlett"]
    HTTP --> Library["library.mjs · biblioteca"]
    HTTP --> Tools["distrito.mjs · herramientas"]
    Runtime --> Tools
    Runtime --> Rules["office-store.mjs · reglas"]
    Tools --> Rules
    HTTP --> Storage["storage.mjs · estado JSON"]
    Library --> Originals["data/files · originales"]
```

| Componente | Responsabilidad |
| --- | --- |
| `app.js`, `office.js` | Formularios, navegación y plano isométrico |
| `server.mjs` | HTTP local, validación de origen, carga y descarga |
| `office-runtime.mjs` | Ciclo de sesiones, sondeo, bandeja y delegación |
| `bridge.mjs` | Adaptador de la CLI y del MCP de Happier |
| `distrito.mjs` | Mensaje de incorporación y herramientas de Distrito |
| `office-store.mjs` | Fichas, tareas, memorias y visibilidad |
| `library.mjs`, `storage.mjs` | Carpetas, originales y persistencia |

Distrito guarda las fichas y referencias en `data/office.json`. Mantén una instancia por directorio de datos. El MCP confía en el usuario local. Exponerlo en red requiere autenticación y autorización por identidad.
