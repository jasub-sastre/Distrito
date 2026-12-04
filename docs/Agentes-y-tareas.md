# Agentes y tareas

La ficha del empleado conserva su rol, habilidades, instrucciones y permisos al cambiar de sesión. En cada incorporación y encargo, Distrito reúne **Empresa, Distrito, Empleado, Conocimiento y Memoria**. Envía un índice de documentos y extractos recientes. El agente puede consultar el contenido completo cuando lo necesite.

```mermaid
sequenceDiagram
    actor U as Operador
    participant D as Distrito
    participant H as Happier
    participant A as Agente
    U->>D: Crea o edita la ficha
    D->>H: Solicita una sesión en el equipo elegido
    D->>H: Envía el contexto inicial o el primer encargo
    H->>A: Entrega el mensaje
    A->>H: Solicita un recurso con una línea DISTRITO
    D->>H: Lee el historial y envía el resultado
    H->>A: Entrega el recurso
    A->>H: Solicita finalizar la tarea
    D->>D: Guarda resultado y memoria al sondear
```

El agente puede pedir `list_team`, `list_documents`, `read_document`, `read_memory` o `list_tasks`. Las herramientas también se exponen por MCP local. Para usarlas directamente desde un proveedor, su cliente tiene que estar configurado.

**Delegación.** Un empleado autorizado puede crear fichas de empleados y delegar tareas. Distrito intenta despachar las delegaciones directas cuando el destino está disponible y comparte el alcance previsto. Las demás quedan en el tablero.

**Bloqueos.** Un mensaje en cola todavía puede estar pendiente de entrega. Si Happier requiere intervención, abre su bandeja desde Distrito para revisar la solicitud.

## Programar una tarea

En **Tareas → Nueva tarea**, selecciona el empleado, escribe el encargo y elige fecha y hora en **Programar envío único**. Usa hora de Colombia. Guarda la ficha. Mientras esté pendiente puedes editar el horario, quitarlo para volver al modo manual o elegir **Enviar ahora**.

El programador corre en el servidor de Distrito en Jasub, incluso con el navegador cerrado. Jasub debe permanecer despierto con Distrito activo y Happier debe poder alcanzar el equipo del empleado. El servidor revisa los horarios cada cinco segundos y espera hasta cinco minutos por un equipo disponible o por un empleado ocupado. Si vence ese margen, deja un aviso en la bandeja y conserva la tarea para reprogramarla. La marca de envío indica que Happier recibió el encargo. La entrega del agente se registra por separado.

## Eliminar un empleado

En **Empleados → Ver ficha → Eliminar empleado**, confirma el nombre mostrado. Distrito conserva las memorias y la autoría de tareas anteriores. Las tareas propias abiertas y las delegaciones pendientes deben resolverse antes de eliminar la ficha. La sesión del proveedor se gestiona por separado en Happier.
