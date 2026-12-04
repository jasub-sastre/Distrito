# Biblioteca y operación

En **Biblioteca**, crea una carpeta o abre una existente y selecciona **Subir archivos**. Puedes mover un documento desde su ficha. Distrito conserva su identificador y las asignaciones a empleados.

```mermaid
flowchart LR
    Upload["Archivo local"] --> Original["Original descargable"]
    Upload --> Metadata["Ficha · título y carpeta"]
    Metadata --> Text["Texto UTF-8 compatible o resumen añadido"]
    Text --> Check{"¿Documento asignado al empleado?"}
    Check -->|Sí| Agent["Disponible con read_document"]
```

Cada archivo admite hasta 20 MiB. Los formatos de texto compatibles se importan hasta 24.000 caracteres. Para PDF, Word y otros formatos, añade un resumen o transcripción en la ficha. La descarga conserva el original.

## Arranque y respaldo

1. Con Node.js disponible y Happier vinculado, ejecuta `npm start`.
2. Abre [Distrito local](http://127.0.0.1:4371/). Si la CLI está en otra carpeta, define `HAPPIER_CLI_PATH` con la ruta a `happier.mjs`.
3. Para verificar el proyecto, ejecuta `npm test`.
4. Para respaldar la oficina, detén Distrito y copia el directorio `data` completo, o el directorio indicado por `OFFICE_DATA`. Los originales y las fichas se restauran juntos.
