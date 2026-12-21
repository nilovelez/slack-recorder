# Política de privacidad

**Huddle Recorder for Slack**, extensión de Chrome. Fecha de entrada en vigor: 18 de diciembre de 2026.

En resumen: la extensión graba una junta (huddle) de Slack en tu ordenador y guarda el vídeo en tu carpeta de Descargas. No envía nada al autor de la extensión ni a nadie más, no tiene analítica y no necesita ninguna cuenta.

## A qué accede la extensión

Mientras la usas en Slack abierto en Chrome (`app.slack.com`), la extensión lee, solo en tu ordenador:

- el vídeo y el audio de la junta tal como Slack te los muestra y reproduce (cámaras, pantallas compartidas y el audio mezclado de los participantes), y tu micrófono, a través del permiso que ya le diste a Slack en Chrome (en silencio mientras lo tengas silenciado en Slack);
- lo que Slack muestra en la ventana de la junta: los nombres de los participantes, sus identificadores de usuario de Slack, quién está hablando, quién comparte pantalla y si tienes el micrófono silenciado;
- las fotos de perfil de los participantes, que descarga de los servidores de Slack (`*.slack-edge.com`) para dibujarlas en el vídeo.

## Qué hace con ello

- Compone el vídeo y lo graba en tu ordenador.
- Mientras graba, el vídeo se guarda en el almacenamiento privado de Chrome para el sitio web de Slack (origin private file system). Cuando termina la grabación, se guarda en tu carpeta de Descargas, y la copia del almacenamiento de Chrome se borra en cuanto Chrome confirma la descarga. Si una grabación se interrumpe, se queda en ese almacenamiento hasta que la guardes o la descartes.
- Los nombres, los identificadores de usuario y el resto del estado de la junta solo se usan, en memoria, para componer el vídeo. No se almacenan, salvo tal como aparecen en el propio vídeo (el nombre de cada participante se dibuja sobre su imagen) y en el nombre del archivo, que incluye el título de la junta.
- Usa el permiso de descargas de Chrome solo para guardar las grabaciones y comprobar que se han guardado.

## Qué no hace

- No envía ningún dato al autor de la extensión ni a terceros. Las únicas peticiones de red que hace son las de las fotos de perfil de los participantes, a los servidores de Slack: las mismas imágenes que muestra Slack.
- No tiene analítica, seguimiento, publicidad ni código remoto.
- No lee tus mensajes, canales ni archivos, y no usa la API de Slack ni tus credenciales de Slack.
- No vende, comparte ni transfiere datos.

## Tu responsabilidad al grabar

Una grabación contiene la voz, la imagen y el nombre de otras personas. Avisa a los participantes de que estás grabando y pide su consentimiento cuando lo exija la ley o las normas de tu comunidad (por ejemplo, el RGPD en la Unión Europea o el código de conducta de la comunidad de WordPress). La extensión te lo recuerda al empezar a grabar.

## Borrar los datos

Las grabaciones de Descargas son archivos normales: bórralas como cualquier otro. Para borrar las grabaciones que hayan quedado en el almacenamiento de Chrome, usa «Descartar» en el panel que muestra la extensión en Slack, o borra los datos del sitio `app.slack.com` en la configuración de Chrome. Al quitar la extensión se borra todo lo que guarda.

## Cambios y contacto

Los cambios en esta política se publican en el repositorio público de la extensión: https://github.com/nilovelez/slack-recorder. Esta es una traducción: si hay diferencias, vale la versión en inglés (`PRIVACY.md`). Para preguntas, abre una incidencia en https://github.com/nilovelez/slack-recorder/issues.
