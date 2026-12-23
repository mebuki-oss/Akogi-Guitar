# Respuestas para Play Console

Reflejan la versión 1.0.2. Si cambia qué datos usa la app, o si se añaden anuncios, hay que actualizarlas junto con la política.
Los nombres de los menús pueden variar un poco.

## Antes de empezar

- [x] Poner el correo de contacto en `docs/privacidad.html` y `docs/eliminar-cuenta.html`.
- [x] Publicar esas páginas con GitHub Pages: rama `main`, carpeta `/docs`. La portada es `https://mebuki-oss.github.io/Akogi-Guitar/`.
- [x] Enlazar la política desde la app (Ajustes, al final). Google la exige dentro de la app, además de en la ficha.
- [ ] Generar de nuevo el archivo firmado con `npm run firmar`, desde la rama `main`.

## Datos de la app

| Campo | Respuesta |
| --- | --- |
| Tipo | Aplicación (no juego) |
| Categoría | Música y audio |
| Precio | Gratuita. Una app gratuita no puede pasar a ser de pago después. |
| Correo de contacto | `rottioris@gmail.com`, **visible para todo el mundo** |
| Política de privacidad | `https://mebuki-oss.github.io/Akogi-Guitar/privacidad.html` |

## Contenido de la app

| Pregunta | Respuesta |
| --- | --- |
| Acceso a la app | Todas las funciones están disponibles sin acceso especial. Iniciar sesión es opcional y vale cualquier cuenta de Google. |
| Anuncios | No. Cámbialo a Sí en la primera versión que los lleve. |
| ID de publicidad | No se usa |
| Público objetivo | 13 años o más. Incluir a menores de 13 activa las normas de Familias. |
| Noticias, salud, finanzas, gobierno | No |
| Clasificación de contenido | Categoría «Todos los demás tipos de app». Responde No a violencia, sexo, lenguaje ofensivo, drogas, apuestas, compras, ubicación compartida y contacto entre usuarios. |

## Seguridad de los datos

Solo cuenta como «recopilado» lo que sale del dispositivo. Sin iniciar sesión no sale nada, por eso todo es **opcional**.

| Pregunta | Respuesta |
| --- | --- |
| ¿La app recopila datos de los usuarios? | Sí |
| ¿Se cifran en tránsito? | Sí |
| ¿Cómo se crean las cuentas? | Con otra cuenta (OAuth, Google) |
| ¿Se puede pedir que se eliminen los datos? | Sí |
| Página para eliminar la cuenta | `https://mebuki-oss.github.io/Akogi-Guitar/eliminar-cuenta.html` |

Para cada dato de esta tabla: **recopilado sí, compartido no, tratamiento efímero no, opcional**. No es «compartido» porque Supabase trabaja por encargo tuyo.

| Dato | Qué es en Akogi | Finalidad |
| --- | --- | --- |
| Información personal → Nombre | Nombre de Google y nombre en la app | Funciones de la app, gestión de la cuenta |
| Información personal → Correo electrónico | Correo de Google | Gestión de la cuenta |
| Información personal → ID de usuario | Identificador de Google y de Supabase | Funciones de la app, gestión de la cuenta |
| Información personal → Otra información | Enlace a la foto de perfil de Google | Gestión de la cuenta |
| Actividad en la app → Interacciones con la app | Sesiones que se registran solas, meta y preferencias | Funciones de la app |
| Actividad en la app → Otro contenido generado por usuarios | Sesiones, notas y rutina | Funciones de la app |

**No marques «Archivos de audio».** El micrófono se analiza en el dispositivo y el sonido no se envía.

La dirección IP que queda en los registros de Supabase no tiene casilla propia en el formulario. Está explicada en la política.

## Permisos

- **Micrófono:** solo para el afinador, cuando el usuario lo activa.
- **Alarmas exactas (`SCHEDULE_EXACT_ALARM`):** para que los avisos lleguen a la hora elegida. Lo concede el usuario. La declaración especial es para otro permiso, `USE_EXACT_ALARM`, que Akogi no usa.

## Imágenes

Están en `ficha-play/imagenes/` y no se suben a GitHub.

| Archivo | Dónde va |
| --- | --- |
| `icono-512.png` | Icono de la app, igual en todos los idiomas |
| `<idioma>/cabecera.png` | Gráfico de funciones, 1024 × 500 |
| `<idioma>/1-…6-….png` | Capturas de teléfono, 1080 × 1920, en ese orden |

Los textos alternativos están en `textos.md`.

## Prueba cerrada

Si tu cuenta de desarrollador es **personal y creada después del 13 de noviembre de 2023**, Google pide una prueba cerrada con al menos 12 personas apuntadas durante 14 días seguidos antes de dejarte publicar.

## Después de subir el primer archivo

1. En Play Console, abre la firma de la app y copia la huella **SHA-1 de la clave de firma de la app** (la de Google, no la de subida).
2. En Google Cloud, crea otra credencial de Android con el paquete `com.akogi.app` y esa huella. Sin ella, la ventana de cuentas de Google no funciona en la app descargada de Play y se entra por el navegador.

## Si alguien pide por correo que elimines su cuenta

1. Comprueba que escribe desde el correo de esa cuenta.
2. En Supabase, Authentication → Users, busca el correo y elimina al usuario. Su copia se borra con él.
3. Responde para confirmarlo. La página promete un máximo de 30 días.

## Fuentes

- [Recursos gráficos](https://support.google.com/googleplay/android-developer/answer/9866151?hl=es)
- [Normas de los textos](https://support.google.com/googleplay/android-developer/answer/9898842?hl=es)
- [Seguridad de los datos](https://support.google.com/googleplay/android-developer/answer/10787469?hl=es)
- [Política de datos de usuario](https://support.google.com/googleplay/android-developer/answer/10144311?hl=es)
- [Eliminar cuentas](https://support.google.com/googleplay/android-developer/answer/13327111?hl=es)
- [Prueba cerrada](https://support.google.com/googleplay/android-developer/answer/14151465?hl=es)
