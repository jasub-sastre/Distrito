# Tutorial de uso de Distrito

En esta gu?a, **PC1** ejecuta Distrito y **PC2** es un equipo remoto. Usa los nombres reales que aparecen en Happier para seleccionarlos. Sustituye las rutas de ejemplo por las de tu instalaci?n.

## 1. Abrir Distrito después de encender PC1

1. Enciende PC1, inicia tu sesión de Windows y conéctalo a internet.
2. Abre el Explorador de archivos y entra en la carpeta donde guardaste Distrito, por ejemplo `C:\ruta\a\Distrito`.
3. Abre **Abrir Distrito.cmd** y deja la ventana abierta. Esa ventana ejecuta el servidor de Distrito.
4. Abre [Distrito](http://127.0.0.1:4371/) en el navegador de PC1. Si la interfaz ya estaba abierta, actualízala.
5. Pulsa **Actualizar** y revisa el indicador de Happier en la barra lateral.

También puedes abrir PowerShell en esa carpeta y ejecutar `npm start`. Necesitas Node.js instalado.

## 2. Reconectar PC1 y PC2 después de reiniciarlos

Happier necesita un servicio en cada computador para recibir solicitudes. Para comprobarlo, abre PowerShell en cada equipo con el mismo usuario de Windows que utilizaste para vincularlo.

En **PC1**, ejecuta:

```powershell
& 'C:\ruta\a\Happier\node_modules\.bin\happier.cmd' auth status
```

Si indica que el servicio está detenido, ejecuta:

```powershell
& 'C:\ruta\a\Happier\node_modules\.bin\happier.cmd' daemon start-sync
```

Deja abierta esa ventana mientras uses el servicio.

En **PC2**, comprueba el estado con:

```powershell
happier.cmd auth status
```

Si el servicio está detenido, ejecuta `happier.cmd daemon start-sync` y deja la ventana abierta. Si PowerShell no reconoce el comando, busca la instalación de Happier de ese equipo o abre la aplicación de escritorio de Happier.

Después vuelve a PC1, abre [Happier Cloud](https://cloud.happier.dev/) y comprueba que ambos equipos aparecen en la misma cuenta. En Distrito pulsa **Actualizar** y revisa el selector de equipos al editar un empleado. Para comprobar la conexión de PC2, crea una sesión allí y pídele el nombre del equipo. Si una sesión antigua muestra un mensaje en cola, abre esa sesión en Happier y revisa la opción de reintentar.

Happier también documenta `happier daemon install` para instalar el servicio como tarea de usuario al iniciar sesión en Windows. Comprueba el resultado con `happier daemon service status`. [Documentación del servicio de Happier](https://docs.happier.dev/apps/daemon)

## 3. Primer uso

1. En **Biblioteca → Empresa**, escribe qué hace tu empresa, sus objetivos y normas. Pulsa **Guardar contexto común**.
2. En **Biblioteca**, crea una carpeta y usa **Subir archivos** para añadir procedimientos. Puedes crear un documento de texto desde **Nuevo documento**.
3. En **Empleados → Nuevo empleado**, escribe el nombre, profesión, área, habilidades e instrucciones. Elige equipo, carpeta de trabajo y proveedor. El modelo debe ser un identificador reconocido por ese proveedor.
4. Elige el modo de permisos, marca los documentos que podrá consultar y decide si puede delegar. Si activas **Crear y vincular una sesión nueva al guardar**, Distrito solicita la sesión a Happier y envía el contexto inicial.
5. Abre **Ver ficha → Ver contexto** para revisar el mensaje preparado y el último contexto enviado. En una sesión ya vinculada puedes pulsar **Enviar contexto**.
6. En **Tareas → Nueva tarea**, asigna un encargo pequeño con criterios claros. Guarda, abre la ficha y pulsa **Enviar al agente**. Comprueba el resultado en la ficha y en Happier.

## 4. Recorrer la oficina y gestionar empleados

- En **Oficina**, selecciona un personaje o abre su ficha desde **Empleados**. El estado indica, entre otras situaciones, si hay una sesión activa, un mensaje en cola o una solicitud que requiere atención.
- Usa **Editar empleado** para modificar la ficha. Los cambios de ejecución, como proveedor o modelo, requieren una sesión nueva para aplicarse. Revisa el contexto antes de enviarlo de nuevo.
- En la ficha, **Vincular sesión** permite elegir una sesión existente de Happier. Esa sesión conserva su propia configuración de proveedor, carpeta y permisos.
- Para registrar una memoria, abre la ficha, escribe en **Nuevo resumen de trabajo** y pulsa **Guardar memoria**. Las memorias aparecen en la ficha y el agente puede consultarlas.
- Para eliminar un empleado, abre su ficha y selecciona **Eliminar empleado**. Resuelve antes sus tareas abiertas y delegaciones pendientes.
- Usa **Atrás** o Escape para regresar al panel anterior. La × cierra la secuencia de paneles. [Más detalles de navegación](Navegacion)

## 5. Biblioteca y documentos

En **Biblioteca**, selecciona **Nueva carpeta**, ponle nombre y elige su carpeta superior. Entra en la carpeta y pulsa **Subir archivos**. Para mover o modificar un documento, ábrelo y elige **Editar o mover**.

Los archivos de texto UTF-8 reconocidos se importan como texto hasta 24.000 caracteres. Para un PDF, Word u otro archivo sin texto importado, añade un resumen o transcripción en su ficha para que el agente pueda consultarlo. El original se puede descargar. Cada archivo admite hasta 20 MiB. Asigna los documentos desde **Editar empleado**.

## 6. Tareas y programación

Una tarea sin fecha queda pendiente para que la envíes desde su ficha. Para programarla, indica una fecha y hora futura en **Programar envío único**. La hora es de Colombia.

PC1 debe permanecer despierto con Distrito funcionando y el equipo elegido debe estar disponible en Happier. Distrito espera hasta cinco minutos si el equipo o empleado está ocupado. Después deja un aviso y conserva la ficha para reprogramarla. Consulta los resultados y memorias desde la ficha de la tarea o del empleado. [Detalles de tareas y delegación](Agentes-y-tareas)

## 7. Bandeja, permisos y estadísticas

Abre **Bandeja** para consultar avisos y marcar como leídos los eventos. Si una sesión requiere una aprobación, usa **Abrir Happier** y revisa allí la solicitud. Una notificación de mensaje en cola indica que debes comprobar la sesión antes de asumir que el agente procesó el encargo.

En **Estadísticas** puedes consultar tareas asignadas, completadas y pendientes de revisión, además de memorias y tiempo medio hasta el cierre. Las cifras se calculan con las fichas registradas en Distrito.

## 8. Respaldo

Detén Distrito y copia completa la carpeta `data` del proyecto. Contiene las fichas y los originales de la biblioteca. Guárdala en una ubicación de respaldo para poder restaurarlos juntos.
