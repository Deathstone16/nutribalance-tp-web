# Panel profesional · Dirección "Bento" (rediseño v2)

Fecha: 29/11/2026. Aprobado por Bruno ("lo que me recomendaste").

## Intención

Que el panel de la nutricionista se vea actual y atractivo, no un listado plano. Se toma como base el código de `main` con todo lo que ya tiene: DNI, correo sin confirmar, reconocimiento de paciente, turno interno y activación. El rediseño es visual y de interacción; los datos y la API no cambian.

## Enfoques considerados

- **A · Calma:** fondo cálido, una hoja blanca y la próxima paciente al costado. Es tranquila pero se parece demasiado a lo anterior.
- **B · Bento (elegido para Hoy):** bloques de distinto tamaño según importancia; la próxima consulta es un bloque azul protagonista.
- **C · Agenda profesional (tomada para Agenda):** grilla por horas y detalle del turno al costado.

## Decisiones

- **Marco:** encabezado con la marca, pestañas segmentadas (Hoy, Agenda, Pacientes, Configuración), búsqueda de pacientes y botón "Nuevo turno". En el celular las pestañas pasan a una barra inferior.
- **Paleta:** fondo azul grisáceo `#eaeff6`, bloques blancos de radio 22 px con sombra doble muy suave, azul `#1a5fd6`, los cuatro colores de estado y Figtree.
- **Hoy:** saludo con fecha y resumen.
  - El bloque azul muestra la próxima consulta o la elegida: datos, alergia, último peso y su variación, y acciones según el estado.
  - "Tu día" es una línea de tiempo horizontal de 8 a 20 h con la línea roja de la hora actual; al tocar un turno, el bloque azul pasa a mostrar ese turno.
  - "Por confirmar" lista las solicitudes con confirmación directa.
  - "Esta semana" muestra las barras de turnos por día y la cantidad de pacientes.
- **Agenda:** vista "Día" con grilla horaria vertical (anterior, hoy, siguiente) y el detalle del turno al costado. La vista "Lista" muestra el período por días, con filtros de estado y rangos de 7 o 30 días.
- **Pacientes:** búsqueda y tarjetas con iniciales, DNI y contacto; paginación.
- **Ficha:** encabezado con datos y acciones, un bloque con el gráfico de evolución del peso (línea con área, ui-ux-pro-max: cuatro puntos o más; con menos, los valores sueltos), datos clínicos con la alergia destacada, e historial con el detalle desplegable.
- **Configuración:** bloques de perfil, cuenta y página pública (copiar enlace de `/solicitar-turno`).
- **Ventanas e ingreso:** se usa el `<dialog>` nativo con el mismo estilo de bloques; `/ingresar` va en una tarjeta sobre el mismo fondo.

## Restricciones

- La landing (`public.css`, `home*.css`) no se toca.
- Rigen las prohibiciones de impeccable: nada de bordes de color a un costado en cajas redondeadas, texto con degradé, emojis como íconos ni números enormes decorativos.
- Accesibilidad: foco visible, controles de al menos 44 px en el celular, estados que no dependen solo del color y movimiento reducido cuando el sistema lo pide.

## Queda a criterio de quien implementa

Espaciados finos, los textos de estados vacíos y la vista previa con datos ficticios (`/vista-previa-panel`, temporal).
