# Distrito

Oficina local para agentes de Happier. Requiere Node.js 22.4 o posterior y una CLI de Happier vinculada. Puedes indicar su ruta a happier.mjs mediante HAPPIER_CLI_PATH.

En Windows puedes definir `HAPPIER_CLI_PATH` de forma local en `distrito.local.cmd`, con una l?nea como `set "HAPPIER_CLI_PATH=C:\ruta\a\Happier\node_modules\@happier-dev\cli\bin\happier.mjs"`. El lanzador `Abrir Distrito.cmd` carga ese archivo y Git lo ignora.

Ejecuta `npm start` y abre http://127.0.0.1:4371/. Usa `npm test` para probar con datos temporales.

## Arquitectura

Consulta la [wiki de Distrito](docs/Home.md) para ver los diagramas, el flujo de los agentes y la guía de operación.

Distrito funciona como un monolito modular. Un proceso en el computador principal coordina las escrituras y Happier distribuye las sesiones. Separar la coordinación del transporte permite probar el flujo sin iniciar agentes reales. [Arquitectura de aplicaciones web de Microsoft](https://learn.microsoft.com/en-us/dotnet/architecture/modern-web-apps-azure/common-web-application-architectures)

| Módulo | Responsabilidad |
| --- | --- |
| app.js, office.js | Formularios y oficina isométrica |
| server.mjs | HTTP local, validación de origen y límites de carga |
| office-runtime.mjs | Sesiones, bandeja y delegación |
| bridge.mjs | Adaptador de Happier |
| distrito.mjs | Incorporación y herramientas MCP |
| office-store.mjs | Empleados, tareas y memorias |
| library.mjs | Carpetas, documentos y originales |
| storage.mjs | Persistencia y compatibilidad con datos anteriores |

## Biblioteca y datos

La biblioteca admite varios archivos de hasta 20 MiB cada uno. Importa como texto editable los formatos reconocidos en UTF-8 de hasta 24.000 caracteres. Para otros formatos añade una transcripción o resumen. Los agentes consultan la ficha. La descarga recupera el original. Mover documentos conserva su identificador y las asignaciones por empleado.

Usa una instancia por directorio de datos. Para respaldar la oficina, detén el servidor y copia data completo. Allí se guardan office.json y los originales en files. El estado se escribe en un archivo temporal con vaciado a disco antes del reemplazo. Un corte durante la carga puede dejar un original sin referencia. [API de archivos de Node](https://nodejs.org/api/fs.html)

El servidor escucha en la interfaz local y comprueba el origen HTTP. El filtrado por empleado organiza la visibilidad. El servicio confía en el usuario local. Exponerlo en red requeriría autenticación y autorización por identidad. [Transporte MCP](https://modelcontextprotocol.io/specification/2025-06-18/basic/transports)

Al crecer la oficina conviene medir el tiempo de sondeo y el tamaño del estado que recibe el navegador. La paginación de documentos y memorias reduciría esa transferencia. Si se requieren múltiples escritores, convendría migrar a almacenamiento transaccional.
