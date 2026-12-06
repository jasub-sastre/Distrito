# Navegación y accesibilidad

## Volver a la ficha de un empleado

Abre **Empleados**, selecciona **Ver ficha** y entra en **Editar empleado**, **Ver contexto** o una tarea. La cabecera permanece visible al desplazarte.

| Control | Resultado |
| --- | --- |
| Atrás o Escape | Regresa un nivel. Desde la primera ficha vuelve al listado o al plano. |
| × | Cierra toda la secuencia de paneles. |
| Atrás y Adelante del navegador | Recorren las secciones, carpetas y fichas visitadas durante la navegación. |
| Guardar | Aplica los cambios. Al editar desde una ficha, vuelve a ella. |

```mermaid
flowchart LR
  A[Empleados] --> B[Ficha del empleado]
  B --> C[Editar empleado]
  B --> D[Ver contexto]
  B --> E[Tarea]
  C -->|Guardar o volver| B
  D -->|Atrás| B
  E -->|Atrás| B
  B -->|Atrás| A
```

## Borradores y teclado

Al recorrer el historial en la misma página, Distrito conserva temporalmente valores de formularios y casillas. Usa Guardar para conservarlos al recargar. Los archivos seleccionados deben elegirse de nuevo. Al regresar a un panel, la interfaz intenta recuperar la posición de lectura y el control anterior. La cabecera identifica el diálogo para lectores de pantalla. Usa Tab y Mayús + Tab para recorrer los controles.

## Implementación

En app.js cada entrada del historial identifica la sección, la carpeta y la secuencia de paneles. Los borradores viven en memoria. El navegador usa pushState, replaceState y popstate para reconstruir cada vista. Esta navegación pertenece a la pestaña y no genera enlaces compartibles a fichas.

## Comprobación manual

1. Abre una ficha desde el directorio, entra al contexto y pulsa Escape. Debe reaparecer la ficha.
2. Edita el rol, vuelve sin guardar y pulsa Adelante. Comprueba el borrador antes de guardarlo.
3. Abre una tarea desde la ficha y pulsa ×. Debes regresar al directorio.
4. Repite desde el plano y prueba Atrás entre dos carpetas de Biblioteca.

Referencias: [W3C, diálogos modales y foco](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/) y [MDN, historial de navegación](https://developer.mozilla.org/en-US/docs/Web/API/History_API/Working_with_the_History_API).
