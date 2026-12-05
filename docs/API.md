# Documentación de la API propia — WhiteArt

API REST desarrollada en PHP puro (MVC/POO) que alimenta el portal WhiteArt.

## Convenciones

- **Entrada única:** `api/index.php` con el parámetro `route`.
  - `http://localhost/whiteart/PRIMER%20AVANCE/api/index.php?route=auth/login`
  - Base local del proyecto en esta entrega: `{{BASE_URL}}` de la colección Postman.
- **Autenticación:** por sesión (cookie `whiteart_sid`). Las rutas protegidas exigen
  iniciar sesión antes; desde JavaScript se envía `credentials: 'include'`.
- **Formato de respuesta (éxito):**

```json
{ "ok": true, "mensaje": "OK", "data": { } }
```

- **Formato de error:**

```json
{ "ok": false, "codigo": "NO_AUTENTICADO", "mensaje": "Se requiere autenticacion para acceder a este recurso." }
```

- **Códigos HTTP:** `200` correcto, `201` creado, `400` datos inválidos,
  `401` sin sesión, `403` sin permisos / cuenta inactiva, `404` no encontrado,
  `423` cuenta bloqueada, `500` error interno.
- **Roles:** `estudiante`, `instructor`, `administrador`.
- Todas las fechas del backend se guardan en `Y-m-d H:i:s` (hora del servidor) y los
  reportes las devuelven formateadas `d/m/Y` junto con montos `$ 0.00 MXN`.

---

## 1. Autenticación

### POST `auth/registro`
Acceso: público. Crea **solo estudiantes**. Acepta JSON o FormData (`foto_perfil`).

```json
{
  "nombre": "Juan",
  "apellido": "Perez",
  "email": "juan.perez@test.com",
  "password": "Passw0rd!",
  "password_confirmacion": "Passw0rd!"
}
```

```json
{ "ok": true, "mensaje": "Usuario registrado correctamente.", "data": { "usuario_id": 8 } }
```

Errores habituales: `EMAIL_DUPLICADO`, `DATOS_INVALIDOS`, `PASSWORD_DEBIL`.

### POST `auth/login`
Acceso: público.

```json
{ "email": "angel13@gmail.com", "password": "WhiteArt123!" }
```

```json
{
  "ok": true,
  "mensaje": "Inicio de sesion exitoso.",
  "data": {
    "usuario": {
      "id": 7,
      "nombre": "Angel",
      "apellido": "Jimenez",
      "email": "angel13@gmail.com",
      "rol": "estudiante"
    }
  }
}
```

Errores: `CREDENCIALES_INVALIDAS` (401), `CUENTA_INACTIVA` (403),
`CUENTA_BLOQUEADA` (423, tras 3 intentos fallidos se bloquea 15 minutos).

### POST `auth/google`
Acceso: público. Body: `{ "credential": "<token de Google>" }`.

### POST `auth/logout`
Acceso: sesión. Destruye la sesión. `{ "ok": true, "mensaje": "Sesion cerrada.", "data": [] }`

### GET `auth/yo`
Acceso: público. Devuelve el usuario de la sesión actual o `data.usuario = null`.

---

## 2. Perfil

Todas requieren sesión.

| Método | Ruta | Descripción |
|--------|------|-------------|
| GET | `perfil` | Datos del usuario conectado |
| POST | `perfil/actualizar` | Actualiza datos, correo, contraseña o foto |
| GET | `perfil/resumen` | Usuario + completados + likes + comentarios + compras |
| GET | `perfil/completados` | Solo cursos terminados (con diploma) |
| GET | `perfil/likes` | Cursos marcados con me gusta |
| GET | `perfil/comentarios` | Comentarios que he dejado |

### POST `perfil/actualizar`
JSON o FormData. Campos opcionales: `nombre`, `apellido`, `email`, `biografia`,
`fecha_nacimiento`, `password`, `password_confirmacion`, `foto_perfil` (archivo).

```json
{ "nombre": "Angel", "apellido": "Jimenez", "email": "angel13@gmail.com", "biografia": "Artista digital" }
```

```json
{ "ok": true, "mensaje": "Perfil actualizado correctamente.", "data": { "usuario": { "id": 7, "nombre": "Angel", "email": "angel13@gmail.com" } } }
```

### GET `perfil/completados`

```json
{
  "ok": true,
  "mensaje": "OK",
  "data": {
    "cursos": [
      {
        "id_curso": 2,
        "curso": "Curso Animación 2D y 3D",
        "nombre_maestro": "Mateo Morales",
        "calificacion": "10.00",
        "fecha_terminacion": "2026-12-05 13:52:07",
        "codigo_certificado": "WA-D6856D5A-7-2",
        "costo_total_fmt": "$ 100.00 MXN",
        "fecha_terminacion_fmt": "05/12/2026"
      }
    ]
  }
}
```

> La fecha del diploma es la fecha de terminación del curso
> (`MAX(fecha_completado)` de sus niveles), no la fecha de emisión del certificado.

### GET `perfil/likes`

```json
{ "ok": true, "mensaje": "OK", "data": { "cursos": [ { "id": 2, "titulo": "Curso Animación 2D y 3D", "nombre_maestro": "Mateo Morales", "categoria": "Animacion", "fecha_like": "2026-12-05 14:14:24", "total_likes": 1 } ] } }
```

### GET `perfil/comentarios`

```json
{ "ok": true, "mensaje": "OK", "data": { "comentarios": [ { "id": 1, "id_curso": 2, "calificacion": 5, "comentario": "Excelente curso de animacion, muy claro.", "curso": "Curso Animación 2D y 3D", "maestro": "Mateo Morales", "eliminado": 0, "fecha_creacion_fmt": "05/12/2026" } ] } }
```

---

## 3. Categorías

### GET `categorias`
Acceso: público. Devuelve las categorías activas (creadas por el administrador).

```json
{ "ok": true, "mensaje": "OK", "data": { "categorias": [ { "id": 1, "nombre": "Arte Digital", "descripcion": "Ilustración y pintura digital" }, { "id": 4, "nombre": "Animacion", "descripcion": "Animaciones 2D/3D" } ] } }
```

---

## 4. Cursos, niveles y progreso

| Método | Ruta | Acceso | Parámetros |
|--------|------|--------|------------|
| GET | `cursos` | Público | `q`, `categoria_id`, `instructor_id`, `precio_min`, `precio_max`, `fecha_desde`, `fecha_hasta`, `limite`, `offset` |
| GET | `cursos/detalle` | Público | `id` |
| GET | `cursos/niveles` | Público | `id_curso` |
| POST | `cursos/crear` | Sesión (instructor/admin) | ver abajo |
| POST | `cursos/actualizar` | Sesión (dueño/admin) | `id_curso` + campos |
| POST | `cursos/eliminar` | Sesión (dueño/admin) | `id_curso` |
| POST | `cursos/niveles/crear` | Sesión (dueño/admin) | `id_curso`, `titulo`, `contenido_texto`, ... |
| POST | `cursos/niveles/actualizar` | Sesión (dueño/admin) | `id_curso`, `id_nivel`, campos |
| POST | `cursos/niveles/eliminar` | Sesión (dueño/admin) | `id_curso`, `id_nivel` |
| POST | `cursos/inscribir` | Sesión | `id_curso` |
| POST | `cursos/completar` | Sesión | `id_curso`, `id_nivel` |
| GET | `cursos/kardex` | Sesión | — |
| GET | `cursos/certificado` | Sesión | `id_curso` |
| POST | `cursos/like` | Sesión | `id_curso` |
| GET | `cursos/favoritos` | Sesión | — |

### GET `cursos?q=Animacion&categoria_id=4`
```json
{ "ok": true, "mensaje": "OK", "data": { "cursos": [ { "id": 2, "titulo": "Curso Animación 2D y 3D", "costo_total": "100.00", "categoria": "Animacion", "nombre_maestro": "Mateo Morales", "num_niveles": 2, "total_alumnos": 1, "calificacion_promedio": "5.00", "costo_total_fmt": "$ 100.00 MXN" } ], "filtros": { "q": "Animacion", "categoria_id": "4" } } }
```

### GET `cursos/detalle?id=2`
```json
{ "ok": true, "mensaje": "OK", "data": { "curso": { "id": 2, "titulo": "Curso Animación 2D y 3D", "descripcion": "Fundamentos, Storyboard, Modelado y Rigging", "costo_total": "100.00", "nombre_maestro": "Mateo Morales", "categoria": "Animacion", "num_niveles": 2, "es_favorito": true, "inscrito": true } } }
```

### GET `cursos/niveles?id_curso=2`
```json
{ "ok": true, "mensaje": "OK", "data": { "niveles": [ { "id": 3, "id_curso": 2, "numero_nivel": 1, "titulo": "Nivel 1: Animación 2D", "contenido_texto": "Fundamentos y storyboard", "imagen": null, "video_url": null } ] } }
```

### POST `cursos/crear`
Admite JSON o FormData (para `imagen` de portada). Los niveles pueden venir en
`niveles` como arreglo (JSON) o como cadena JSON en FormData.

```json
{
  "titulo": "Curso nuevo",
  "descripcion": "Descripcion del curso",
  "costo_total": 150,
  "id_categoria": 1,
  "num_niveles": 2,
  "niveles": [
    { "numero_nivel": 1, "titulo": "Nivel uno", "contenido_texto": "Contenido del nivel uno" },
    { "numero_nivel": 2, "titulo": "Nivel dos", "contenido_texto": "Contenido del nivel dos" }
  ]
}
```

```json
{ "ok": true, "mensaje": "Curso creado correctamente.", "data": { "id_curso": 13 } }
```

### POST `cursos/completar`
Marca el nivel como completado y recalcula el porcentaje del curso:
`round(niveles_completados / total_niveles * 100)`. Por eso, en un curso de 2 niveles,
el primero vale **50%** y el segundo **100%**. Al llegar a 100% se genera el
certificado automáticamente y la inscripción queda `completo` con calificación `10.00`.

```json
{ "id_curso": 2, "id_nivel": 4 }
```

```json
{
  "ok": true,
  "mensaje": "Curso completado. Certificado generado automaticamente.",
  "data": {
    "actualizado": true,
    "progreso": 100,
    "certificado": {
      "id": 3,
      "id_curso": 2,
      "id_estudiante": 7,
      "codigo_certificado": "WA-D6856D5A-7-2",
      "calificacion": "10.00",
      "fecha_terminacion": "2026-12-05 13:52:07",
      "fecha_terminacion_fmt": "05/12/2026"
    }
  }
}
```

### GET `cursos/kardex`
```json
{ "ok": true, "mensaje": "OK", "data": { "kardex": [ { "id_curso": 2, "nombre_curso": "Curso Animación 2D y 3D", "progreso": 100, "estado": "Terminado", "calificacion": "10.00", "fecha_terminacion": "2026-12-05 13:52:07", "codigo_certificado": "WA-D6856D5A-7-2" } ] } }
```

### GET `cursos/certificado?id_curso=2`
```json
{ "ok": true, "mensaje": "OK", "data": { "certificado": { "id": 2, "id_estudiante": 7, "id_curso": 2, "codigo_certificado": "WA-D6856D5A-7-2", "curso": "Curso Animación 2D y 3D", "nombre_maestro": "Mateo Morales", "nombre_estudiante": "Angel Jimenez", "fecha_terminacion": "2026-12-05 13:52:07" } } }
```

### POST `cursos/like`
```json
{ "id_curso": 2 }
```
```json
{ "ok": true, "mensaje": "Curso agregado a favoritos.", "data": { "favorito": true } }
```

### POST `cursos/eliminar` (baja lógica)
El curso deja de aparecer en el catálogo pero conserva historial, compras y diplomas.
```json
{ "id_curso": 12 }
```
```json
{ "ok": true, "mensaje": "Curso dado de baja logica correctamente.", "data": { "id_curso": 12 } }
```

---

## 5. Panel del instructor

| Método | Ruta | Descripción |
|--------|------|-------------|
| GET | `instructor/dashboard` | Cursos del instructor conectado + resumen (alumnos, ventas, ingresos) |
| GET | `instructor/kardex` | Alumnos inscritos, progreso, calificación, diploma |
| GET | `instructor/ventas` | `vista=resumen` (por curso) o `vista=detalle` (cada compra) + `desde`, `hasta` |

### GET `instructor/ventas?vista=resumen`
```json
{ "ok": true, "mensaje": "OK", "data": { "vista": "resumen", "filas": [ { "id_curso": 2, "curso": "Curso Animación 2D y 3D", "costo_total_fmt": "$ 100.00 MXN", "total_compras": 1, "total_alumnos": 1, "total_ingresos_fmt": "$ 100.00 MXN" } ], "total_fmt": "$ 100.00 MXN" } }
```

### GET `instructor/ventas?vista=detalle&desde=2026-01-01&hasta=2026-12-31`
```json
{ "ok": true, "mensaje": "OK", "data": { "vista": "detalle", "filas": [ { "id": 1, "fecha_creacion": "2026-12-05 13:52:07", "metodo_pago": "transferencia", "monto_fmt": "$ 100.00 MXN", "estado": "COMPLETED", "referencia": "REF-TEST-001", "alumno": "Angel Jimenez", "email": "angel13@gmail.com", "curso": "Curso Animación 2D y 3D", "fecha_creacion_fmt": "05/12/2026" } ], "total_fmt": "$ 100.00 MXN" } }
```

### GET `instructor/kardex`
```json
{ "ok": true, "mensaje": "OK", "data": { "alumnos": [ { "id_curso": 2, "curso": "Curso Animación 2D y 3D", "id_estudiante": 7, "alumno": "Angel Jimenez", "email": "angel13@gmail.com", "progreso": 100, "estado": "completo", "calificacion_fmt": "10.0", "niveles_completados": 2, "total_niveles": 2, "codigo_certificado": "WA-D6856D5A-7-2", "fecha_terminacion_fmt": "05/12/2026" } ], "total": 1 } }
```

---

## 6. Comentarios y calificaciones

| Método | Ruta | Acceso | Parámetros |
|--------|------|--------|------------|
| GET | `comentarios` | Público | `id_curso` |
| GET | `comentarios/mios` | Sesión | — |
| POST | `comentarios/crear` | Sesión | `id_curso`, `calificacion` (1–5), `comentario` |
| POST | `comentarios/reportar` | Sesión | `comentario_id`, `motivo` |

### GET `comentarios?id_curso=2`
```json
{ "ok": true, "mensaje": "OK", "data": { "comentarios": [ { "id": 2, "autor": "Angel Jimenez", "calificacion": 5, "comentario": "Muy buen curso", "eliminado": 0, "fecha_creacion_fmt": "05/12/2026" } ], "promedio": 5.0, "total": 1 } }
```

### POST `comentarios/crear`
```json
{ "id_curso": 2, "calificacion": 5, "comentario": "Excelente curso, muy claro." }
```
```json
{ "ok": true, "mensaje": "Comentario publicado.", "data": { "comentario_id": 2 } }
```

### POST `comentarios/reportar`
Alumnos e instructores pueden reportar opiniones; el administrador las ve en su panel.
```json
{ "comentario_id": 1, "motivo": "Lenguaje inapropiado" }
```
```json
{ "ok": true, "mensaje": "Comentario reportado. El administrador lo revisara.", "data": [] }
```

---

## 7. Pagos y PayPal

| Método | Ruta | Descripción |
|--------|------|-------------|
| POST | `pagos/registrar` | Registra compra con `transferencia` o `tarjeta` (simuladas) e inscribe |
| GET | `pagos/mis` | Mis compras |
| POST | `paypal/crear-orden` | Crea orden PayPal Orders v2 |
| POST | `paypal/capturar` | Captura la orden aprobada y registra la compra |

### POST `pagos/registrar`
```json
{ "id_curso": 2, "metodo_pago": "transferencia", "referencia": "REF-TRANSFER-001" }
```
```json
{ "ok": true, "mensaje": "Pago registrado. Ya estas inscrito al curso.", "data": { "compra_id": 2, "inscripcion_id": 3, "metodo_pago": "transferencia" } }
```

`metodo_pago` acepta `transferencia` o `tarjeta`. Ambos son de demostración: no se
cobra dinero real.

### POST `paypal/crear-orden`
```json
{ "id_curso": 2 }
```
```json
{ "ok": true, "mensaje": "Orden de PayPal creada.", "data": { "id": "8AB12345CD678901E", "status": "CREATED", "links": [ { "rel": "approve", "href": "https://www.sandbox.paypal.com/checkoutnow?token=8AB12345CD678901E" } ], "id_curso": 2 } }
```

### POST `paypal/capturar`
```json
{ "orderID": "8AB12345CD678901E", "id_curso": 2 }
```
```json
{ "ok": true, "mensaje": "Pago aprobado y curso desbloqueado.", "data": { "orden_id": "8AB12345CD678901E", "estado": "COMPLETED", "compra_id": 3, "inscripcion_id": 4 } }
```

---

## 8. Mensajes privados

| Método | Ruta | Parámetros |
|--------|------|------------|
| GET | `mensajes/conversacion` | `id_destinatario` |
| POST | `mensajes/enviar` | `id_destinatario`, `mensaje`, `id_curso` (opcional), `imagen` (archivo opcional) |
| GET | `mensajes/contactos` | — |
| POST | `mensajes/marcar-leido` | `id_destinatario` |
| GET | `mensajes/no-leidos` | — |

### GET `mensajes/conversacion?id_destinatario=2`
```json
{ "ok": true, "mensaje": "OK", "data": [ { "id": 4, "id_remitente": 2, "id_destinatario": 7, "mensaje": "Hola Angel, felicidades por terminar el curso.", "imagen": null, "leido": 1, "fecha_envio": "2026-12-05 13:52:36", "remitente": "Mateo Morales", "es_propio": false } ] }
```

### POST `mensajes/enviar` (texto)
```json
{ "id_destinatario": 2, "mensaje": "Hola maestro, tengo una duda del curso.", "id_curso": 2 }
```
```json
{ "ok": true, "mensaje": "Mensaje enviado correctamente.", "data": { "mensaje_id": 12, "imagen": null } }
```

### POST `mensajes/enviar` (imagen)
`Content-Type: multipart/form-data` con `id_destinatario`, `mensaje` e `imagen`
(JPG, PNG, WebP o GIF, máximo 5 MB por defecto).
```json
{ "ok": true, "mensaje": "Mensaje enviado correctamente.", "data": { "mensaje_id": 13, "imagen": "/public/uploads/mensajes/acb0d2eaa71447c9f4b0a59fa3fe1198.png" } }
```

### GET `mensajes/contactos`
```json
{ "ok": true, "mensaje": "OK", "data": { "contactos": [ { "id": 2, "nombre": "Mateo Morales", "rol": "instructor", "ultimo_mensaje": "hola", "no_leidos": 1, "ultima_fmt": "05/12/2026 14:24" } ], "no_leidos": 1 } }
```

---

## 9. Reportes

| Método | Ruta | Acceso | Parámetros |
|--------|------|--------|------------|
| GET | `reportes/kardex` | Sesión | `id_estudiante` (opcional; admin/instructor) |
| GET | `reportes/ventas-instructor` | Sesión | `vista` (resumen/detalle), `desde`, `hasta` |
| GET | `reportes/usuarios` | Administrador | `tipo` (estudiante/instructor), `q` |

### GET `reportes/usuarios?tipo=instructor`
```json
{ "ok": true, "mensaje": "OK", "data": { "tipo": "instructor", "filtros": { "q": "" }, "reporte": [ { "id": 2, "nombre": "Mateo", "apellido": "Morales", "email": "mateo.morales@whiteart.com", "cursos_publicados": 1, "total_alumnos": 1, "total_ventas": 1, "ingresos_fmt": "$ 100.00 MXN", "fecha_registro_fmt": "24/10/2026", "estado": "Activo" } ], "total": 5 } }
```

### GET `reportes/kardex?id_estudiante=7`
```json
{ "ok": true, "mensaje": "OK", "data": { "estudiante": { "id": 7, "nombre": "Angel", "email": "angel13@gmail.com" }, "kardex": [ { "id_curso": 2, "nombre_curso": "Curso Animación 2D y 3D", "progreso": 100, "estado": "Terminado", "codigo_certificado": "WA-D6856D5A-7-2", "fecha_terminacion_fmt": "05/12/2026" } ] } }
```

---

## 10. Administrador

Solo el rol `administrador` (si no, `403 SIN_PERMISOS`).

| Método | Ruta | Parámetros |
|--------|------|------------|
| GET | `admin/usuarios` | — |
| POST | `admin/usuarios/bloquear` | `usuario_id`, `activo` (1/0) |
| GET | `admin/categorias` | `incluir_inactivas` |
| POST | `admin/categorias` | `nombre`, `descripcion` |
| POST | `admin/categorias/actualizar` | `categoria_id`, `nombre`, `descripcion` |
| POST | `admin/categorias/eliminar` | `categoria_id` |
| GET | `admin/comentarios/reportados` | — |
| POST | `admin/comentarios/eliminar` | `comentario_id`, `causa`, `leyenda` |
| GET | `admin/reporte-usuarios` | `tipo`, `q` |

### POST `admin/usuarios/bloquear`
```json
{ "usuario_id": 7, "activo": 0 }
```
```json
{ "ok": true, "mensaje": "Usuario bloqueado correctamente.", "data": { "usuario_id": 7, "activo": 0 } }
```

### POST `admin/categorias`
```json
{ "nombre": "Escultura", "descripcion": "Obras tridimensionales" }
```
```json
{ "ok": true, "mensaje": "Categoria creada correctamente.", "data": { "categoria_id": 11 } }
```

### GET `admin/comentarios/reportados`
```json
{ "ok": true, "mensaje": "OK", "data": { "comentarios": [ { "id": 1, "curso": "Curso Animación 2D y 3D", "autor": "Angel Jimenez", "motivo_reporte": "Lenguaje inapropiado", "reportado_por_nombre": "Mateo Morales", "comentario": "Excelente curso de animacion, muy claro.", "eliminado": 1, "causa_eliminacion": "Contenido ofensivo", "leyenda_sustituta": "Comentario retirado por moderacion" } ], "total": 1 } }
```

### POST `admin/comentarios/eliminar`
Elimina la opinión dejando registrada la causa y una leyenda sustituta visible.
```json
{ "comentario_id": 1, "causa": "Lenguaje ofensivo", "leyenda": "Comentario retirado por moderacion" }
```
```json
{ "ok": true, "mensaje": "Comentario eliminado y causa registrada.", "data": [] }
```

---

## 11. Publicaciones

| Método | Ruta | Acceso | Parámetros |
|--------|------|--------|------------|
| GET | `publicaciones/feed` | Público | `categoria_id`, `limite` |
| GET | `publicaciones/mis` | Sesión | — |
| POST | `publicaciones/crear` | Sesión | FormData: `titulo`, `descripcion`, `categoria_id`, `es_publico`, `imagen` |
| GET | `publicaciones/buscar` | Público | `q`, `categoria_id` |

### POST `publicaciones/crear`
FormData: `titulo`, `descripcion`, `categoria_id`, `es_publico` (0/1) e `imagen`.
```json
{ "ok": true, "mensaje": "Publicacion creada.", "data": { "publicacion_id": 3 } }
```

---

## Matriz de permisos

| Ruta | Sin sesión | Estudiante | Instructor | Administrador |
|------|-----------|-----------|-----------|---------------|
| `auth/*`, `categorias`, `cursos` (GET), `comentarios` (GET) | ✅ | ✅ | ✅ | ✅ |
| `perfil*`, `mensajes*`, `cursos/*` (POST), `pagos*`, `paypal*` | ❌ 401 | ✅ | ✅ | ✅ |
| `instructor/*`, `reportes/kardex`, `reportes/ventas-instructor` | ❌ 401 | ✅ | ✅ | ✅ |
| `reportes/usuarios`, `admin/*` | ❌ 401 | ❌ 403 | ❌ 403 | ✅ |
