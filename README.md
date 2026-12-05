# WhiteArt — Entrega Final

WhiteArt es una red social / plataforma de cursos de arte. Esta entrega implementa el
backend en **PHP puro con POO (MVC, sin frameworks)**, una **API REST propia**, el
consumo de esa API con **`fetch` + promesas**, una **API de terceros (PayPal Orders v2)**
y **middlewares de acceso** (CORS y sesión/rol), además del portal completo de
estudiantes, instructores y administrador.

- Repositorio: <https://github.com/1960802/1960802-PROWBINT-PROYECTO>
- Base de datos: MySQL / MariaDB (`whiteart`)
- Documentación de la API: [`docs/API.md`](docs/API.md)
- Implementación y operación: [`docs/IMPLEMENTACION_Y_OPERACION.md`](docs/IMPLEMENTACION_Y_OPERACION.md)

---

## 1. Tecnologías

| Capa | Tecnología |
|------|------------|
| Backend | PHP 8+ (POO, PDO, sin frameworks) |
| Base de datos | MySQL / MariaDB (XAMPP) |
| Frontend | HTML5, CSS3, Bootstrap, JavaScript (`fetch` + `async/await`) |
| API de terceros | PayPal Orders v2 (sandbox) |
| Autenticación extra | Google Identity Services (Sign-In) |
| Documentación de API | Postman Collection v2.1 |

---

## 2. Estructura del proyecto (MVC)

```
PRIMER AVANCE/
├── api/
│   ├── index.php          # Punto de entrada de la API REST + registro de rutas
│   └── .htaccess          # Reescribe api/* hacia index.php (opcional)
├── app/
│   ├── Core/              # Env, Config, Database, Router, Container, HttpException
│   ├── Middleware/        # CorsMiddleware, AuthMiddleware
│   ├── Helpers/           # Response, Validador, Upload
│   ├── Models/            # Usuario, Publicacion, Categoria, Curso, Mensaje, Comentario, Compra
│   ├── Controllers/       # Auth, Perfil, Publicacion, Categoria, Admin, PayPal,
│   │                      # Curso, Mensaje, Comentario, Pago, Reporte
│   └── Services/          # PayPalService (Orders v2)
├── config/
│   └── config.php         # Configuración central (lee .env)
├── database/
│   ├── schema.sql               # Solo estructura
│   ├── whiteart_respaldo.sql    # Respaldo completo (estructura + datos)
│   └── migrations/              # Cambios de esquema aplicados a la base
├── docs/
│   ├── API.md                   # Documentación de la API (petición/respuesta por endpoint)
│   └── IMPLEMENTACION_Y_OPERACION.md
├── postman/
│   └── WhiteArt_API.postman_collection.json
├── public/
│   └── uploads/           # Imágenes subidas (perfiles, publicaciones, mensajes)
├── api-client.js          # Cliente de la API (fetch + promesas)
├── portal.js              # Lógica del portal por página
├── .env                   # Variables de entorno (no subir a producción)
├── .env.example           # Plantilla de variables de entorno
└── *.html                 # Vistas / páginas del sitio
```

> **Regla MVC:** las vistas y controladores nunca abren conexiones. La única puerta a
> la base de datos es `app/Core/Database.php`, usada por los modelos (`app/Models`).

---

## 3. Requisitos

- XAMPP con **Apache** y **MySQL/MariaDB** activos.
- PHP **8.0 o superior** con extensiones `pdo_mysql`, `curl`, `fileinfo` y `mbstring`.
- Navegador moderno.
- (Opcional) [Postman](https://www.postman.com/downloads/) para probar la API.

---

## 4. Instalación paso a paso

1. **Copiar el proyecto** dentro de `C:\xampp\htdocs\`, por ejemplo:
   ```
   C:\xampp\htdocs\whiteart\PRIMER AVANCE
   ```

2. **Crear la base de datos e importar el respaldo.** Desde phpMyAdmin importe
   `database/whiteart_respaldo.sql`, o por consola:
   ```powershell
   C:\xampp\mysql\bin\mysql.exe -u root -e "CREATE DATABASE IF NOT EXISTS whiteart CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
   C:\xampp\mysql\bin\mysql.exe -u root whiteart < database\whiteart_respaldo.sql
   ```
   > `database/schema.sql` contiene únicamente la estructura por si se necesita
   > crear la base desde cero sin datos.

3. **Configurar el entorno.** Copie `.env.example` como `.env` y ajuste los valores:
   ```dotenv
   APP_URL=http://localhost/whiteart/PRIMER%20AVANCE
   DB_HOST=127.0.0.1
   DB_PORT=3306
   DB_NAME=whiteart
   DB_USER=root
   DB_PASS=
   ```

4. **Abrir el sitio:**
   ```
   http://localhost/whiteart/PRIMER%20AVANCE/index.html
   ```

> Si cambia la carpeta de instalación, actualice `APP_URL` en `.env` y el `BASE_URL`
> de la colección de Postman. Las rutas de subida se calculan automáticamente.

---

## 5. Usuarios precargados

Todos los usuarios de prueba usan la contraseña **`WhiteArt123!`**.

| Correo | Rol |
|--------|-----|
| `admin@whiteart.test` | administrador |
| `mateo.morales@whiteart.com` | instructor |
| `Valeria.Garza@whiteart.com` | instructor |
| `Ximena_Rangel@whiteart.com` | instructor |
| `damian.garza@whiteart.test` | instructor |
| `sofia.alanis@whiteart.test` | instructor |
| `angel13@gmail.com` | estudiante |

> **Importante:** el registro público (`registro.html`) **solo crea estudiantes**.
> Administradores e instructores ya existen en la base y no pueden auto-registrarse.

---

## 6. API REST propia

- Base local: `http://localhost/whiteart/PRIMER%20AVANCE/api/index.php?route=`
- Formato de respuesta: JSON `{ "ok", "mensaje", "data" }`
- Sesión por cookie (`whiteart_sid`), por lo que las peticiones protegidas deben
  enviarse con credenciales (`credentials: 'include'`).
- La documentación completa con ejemplos de petición y respuesta por endpoint está
  en [`docs/API.md`](docs/API.md).

| Método | Endpoint | Acceso | Descripción |
|--------|----------|--------|-------------|
| POST | `auth/registro` | Público | Registro de **estudiante** (FormData o JSON) |
| POST | `auth/login` | Público | Inicio de sesión |
| POST | `auth/google` | Público | Inicio de sesión con Google |
| POST | `auth/logout` | Sesión | Cerrar sesión |
| GET | `auth/yo` | Público | Usuario de la sesión actual (si existe) |
| GET | `perfil` | Sesión | Ver perfil |
| POST | `perfil/actualizar` | Sesión | Actualizar perfil / foto |
| GET | `perfil/resumen` | Sesión | Resumen del perfil |
| GET | `perfil/completados` | Sesión | Cursos completados / diplomas |
| GET | `perfil/likes` | Sesión | Cursos con me gusta |
| GET | `perfil/comentarios` | Sesión | Comentarios que he dejado |
| GET | `categorias` | Público | Listar categorías activas |
| GET | `cursos` | Público | Catálogo con filtros (texto, categoría, precio, fechas) |
| GET | `cursos/detalle` | Público | Detalle de un curso |
| GET | `cursos/niveles` | Público | Niveles y contenido de un curso |
| POST | `cursos/crear` | Sesión | Crear curso (instructor/admin) |
| POST | `cursos/actualizar` | Sesión | Editar curso |
| POST | `cursos/eliminar` | Sesión | Baja lógica del curso |
| POST | `cursos/niveles/crear` | Sesión | Crear nivel |
| POST | `cursos/niveles/actualizar` | Sesión | Editar nivel |
| POST | `cursos/niveles/eliminar` | Sesión | Eliminar nivel |
| POST | `cursos/inscribir` | Sesión | Inscribirse a un curso |
| POST | `cursos/completar` | Sesión | Marcar nivel completado y recalcular progreso |
| GET | `cursos/kardex` | Sesión | Kardex académico del usuario |
| GET | `cursos/certificado` | Sesión | Diploma de un curso completado |
| POST | `cursos/like` | Sesión | Alternar me gusta |
| GET | `cursos/favoritos` | Sesión | Mis cursos favoritos |
| GET | `instructor/dashboard` | Sesión | Panel del instructor conectado |
| GET | `instructor/kardex` | Sesión | Alumnos, calificaciones y diplomas |
| GET | `instructor/ventas` | Sesión | Ventas (vista resumen / detalle) |
| GET | `comentarios` | Público | Comentarios y promedio de un curso |
| GET | `comentarios/mios` | Sesión | Mis comentarios |
| POST | `comentarios/crear` | Sesión | Comentar y calificar (1–5) |
| POST | `comentarios/reportar` | Sesión | Reportar un comentario |
| POST | `pagos/registrar` | Sesión | Registrar compra (transferencia / tarjeta) |
| GET | `pagos/mis` | Sesión | Mis compras |
| POST | `paypal/crear-orden` | Sesión | Crear orden en PayPal Orders v2 |
| POST | `paypal/capturar` | Sesión | Capturar una orden aprobada |
| GET | `mensajes/conversacion` | Sesión | Conversación (`id_destinatario`) |
| POST | `mensajes/enviar` | Sesión | Enviar mensaje de texto o imagen |
| GET | `mensajes/contactos` | Sesión | Contactos disponibles |
| POST | `mensajes/marcar-leido` | Sesión | Marcar conversación como leída |
| GET | `mensajes/no-leidos` | Sesión | Contador de no leídos |
| GET | `reportes/kardex` | Sesión | Reporte de kardex |
| GET | `reportes/ventas-instructor` | Sesión | Reporte de ventas (dos vistas) |
| GET | `reportes/usuarios` | **Administrador** | Reporte de usuarios |
| GET | `admin/usuarios` | **Administrador** | Listar usuarios |
| POST | `admin/usuarios/bloquear` | **Administrador** | Bloquear / desbloquear usuario |
| GET | `admin/categorias` | **Administrador** | Listar categorías (incl. inactivas) |
| POST | `admin/categorias` | **Administrador** | Crear categoría |
| POST | `admin/categorias/actualizar` | **Administrador** | Editar categoría |
| POST | `admin/categorias/eliminar` | **Administrador** | Eliminar categoría |
| GET | `admin/comentarios/reportados` | **Administrador** | Comentarios reportados |
| POST | `admin/comentarios/eliminar` | **Administrador** | Eliminar comentario con causa y leyenda |
| GET | `admin/reporte-usuarios` | **Administrador** | Reporte de usuarios |
| GET | `publicaciones/feed` | Público | Feed público |
| GET | `publicaciones/mis` | Sesión | Mis publicaciones |
| POST | `publicaciones/crear` | Sesión | Crear publicación (FormData) |
| GET | `publicaciones/buscar` | Público | Buscar por texto/categoría |

También se acepta el formato alterno `api/<endpoint>` (por ejemplo `api/cursos/completar`)
cuando la reescritura de URL de `.htaccess` está activa.

### Ejemplo de consumo sin recargar la página

```js
const res = await fetch('api/index.php?route=cursos/completar', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id_curso: 1, id_nivel: 1 })
});
const data = await res.json();
mostrarProgresoEnPantalla(data.data.progreso); // sin recargar
```

### Mensajería interna (chat alumno–instructor)

Las páginas `mensajes.html` y `mensajesInstructor.html` consumen
`GET mensajes/conversacion` y `POST mensajes/enviar` con `fetch` + `async/await` y
`credentials: 'include'`, de modo que la conversación se actualiza **sin recargar la
página**. Los mensajes se guardan en la tabla `mensajes` e incluyen **texto e imágenes**
(las imágenes se suben como archivo y se guardan en `public/uploads/mensajes`).

- El alumno elige al instructor desde la lista de contactos (Mateo, Valeria,
  Ximena, Damián o Sofía).
- Si al enviar no se indica `id_curso`, el backend usa un **curso en común** entre
  remitente y destinatario.
- El instructor puede responder desde `mensajesInstructor.html` a los alumnos que
  le escribieron.
- Ambas rutas están protegidas por `AuthMiddleware`: sin sesión responden `401`.

---

## 7. Middlewares (control de acceso)

- **`CorsMiddleware`** — se ejecuta siempre antes de cualquier ruta. Solo permite los
  orígenes declarados en `CORS_ALLOWED_ORIGINS` (nunca usa `*` con credenciales) y
  responde `OPTIONS` con `204`.
- **`AuthMiddleware`** — valida que exista sesión (`401` si no) y, cuando se le indica
  un rol, comprueba el rol (`403` si no coincide). Se aplica ruta por ruta en
  `api/index.php`; las rutas de administración usan `new AuthMiddleware(['administrador'])`.

### Seguridad de cuentas

- Contraseñas con **`password_hash()`** / **`password_verify()`**.
- Tras **3 intentos fallidos** la cuenta se **bloquea 15 minutos**; el login responde
  `423 CUENTA_BLOQUEADA`.
- `activo = 0` desactiva la cuenta (`403 CUENTA_INACTIVA`).

---

## 8. API de terceros — PayPal Orders v2

Implementada en `app/Services/PayPalService.php` y expuesta por
`app/Controllers/PayPalController.php`.

1. `POST paypal/crear-orden` con `{ "id_curso": 2 }`
   → obtiene token OAuth2 y crea una orden `CAPTURE` (`intent: CAPTURE`). El monto
   **siempre se toma del curso en la base de datos**, nunca del cliente.
2. El frontend (`pago.html`) redirige al enlace `approve` de PayPal.
3. Al aprobar, PayPal regresa a `pago.html?token=<orden>` y la página llama a
   `POST paypal/capturar` con `{ "orderID": "<orden>", "id_curso": 2 }` para confirmar
   el pago, registrar la compra e inscribir al alumno.

**Modo DEMO:** con `PAYPAL_DEMO=true` (o sin credenciales) el servicio simula la orden
y la captura, de modo que el flujo completo se puede demostrar sin red. Con
`PAYPAL_DEMO=false` y credenciales sandbox se llama a la API real de PayPal (sin
cobros reales). Las credenciales se leen siempre desde `.env`, nunca del código.

---

## 9. Colección de Postman

Archivo: `postman/WhiteArt_API.postman_collection.json` (65 peticiones)

1. Importar en Postman.
2. Verificar la variable `BASE_URL` (por defecto
   `http://localhost/whiteart/PRIMER%20AVANCE`).
3. Ejecutar **Auth → Login**; Postman conserva la cookie de sesión.
4. Probar el resto de carpetas: **Perfil**, **Categorías**, **Cursos, niveles y
   progreso**, **Panel del instructor**, **Comentarios y calificaciones**,
   **Pagos (múltiples formas)**, **Mensajes privados**, **Reportes**,
   **Administrador** y **Publicaciones**.

La colección incluye todos los endpoints documentados en [`docs/API.md`](docs/API.md).

---

## 10. Estado de la entrega (rúbrica)

| Requisito | Estado | Dónde |
|-----------|--------|-------|
| Respaldo de base de datos | ✅ | `database/whiteart_respaldo.sql` |
| MVC en PHP puro con POO | ✅ | `app/Core`, `app/Models`, `app/Controllers` |
| API REST propia integrada al portal | ✅ | `api/index.php` + `api-client.js` |
| Colección Postman sincronizada | ✅ | `postman/WhiteArt_API.postman_collection.json` |
| API de terceros | ✅ | PayPal Orders v2 (`app/Services/PayPalService.php`) |
| Middleware de acceso | ✅ | `CorsMiddleware`, `AuthMiddleware` |
| Inyección de dependencias | ✅ | `app/Core/Container.php` + constructores de controladores |
| Consumo con `fetch` + promesas sin recargar | ✅ | `api-client.js`, `portal.js` |
| Gestión de cursos, niveles y contenido | ✅ | `crearCurso.html`, `editarCurso.html` |
| Categorías administrables | ✅ | `administrador.html` |
| Inscripción y avance del estudiante | ✅ | `kardex.html`, `reproducirCurso*.html` |
| Baja lógica de cursos | ✅ | `cursos/eliminar` (`activo = 0`) |
| Reportes con filtros y formato de moneda/fecha | ✅ | `reportesUsuarios.html`, `ventas.html`, `kardex*.html` |
| Módulo administrador (categorías, bloqueo, moderación) | ✅ | `administrador.html` |
| Comentarios, calificación y promedio | ✅ | `detalleCurso*.html`, `ComentarioController` |
| Mensajería privada (texto e imágenes) | ✅ | `mensajes.html`, `mensajesInstructor.html` |
| Buscador con filtros | ✅ | `busqueda.html`, `busquedaInstructor.html` |
| Compra con al menos dos formas de pago | ✅ | `pago.html` (PayPal, transferencia, tarjeta) |
| Certificado automático al completar | ✅ | `cursos/completar` → `certificados` |
| Seguridad (validación, rutas protegidas, hash, credenciales fuera) | ✅ | `Validador`, `AuthMiddleware`, `.env` |
| Mensajes y avisos (confirmación, éxito, error) | ✅ | `portal.js` (`confirmar`, `mostrarToast`, `apiError`) |
| Documentación de la API + implementación y operación | ✅ | `docs/API.md`, `docs/IMPLEMENTACION_Y_OPERACION.md` |
| Proyecto alojado en Web Hosting | ➖ | No requerido para esta revisión |
| Videos / capturas de evidencia | ⏳ | Grabar por el equipo (ver abajo) |

### Evidencia sugerida para el video

1. Importar el respaldo en phpMyAdmin y mostrar las tablas.
2. Registro de un estudiante nuevo y login.
3. Login con `admin@whiteart.test` y acceso a rutas de administrador.
4. Demostrar `GET /api/perfil` **sin** sesión (401) y **con** sesión (200).
5. Consumir el feed y el kardex con `fetch` sin recargar la página.
6. Completar un nivel y ver el progreso actualizado en el kardex.
7. Crear una orden PayPal (sandbox) y mostrar el enlace de aprobación.
8. Ejecutar la colección de Postman.
9. Abrir `mensajes.html`, enviar un mensaje a un instructor y mostrar la
   conversación actualizada sin recargar.

Capturas recomendadas: estructura de carpetas, `whiteart_respaldo.sql` importado,
Postman con login/401/403, kardex y respuesta de PayPal.

---

## 11. Notas de seguridad

- El archivo `.env` **no se versiona** (está en `.gitignore`); contiene credenciales de
  sandbox de PayPal y un Client ID de Google. Son de prueba, pero conviene
  **rotarlas** antes de publicar el proyecto o moverlas a variables de entorno del
  servidor. La plantilla pública es `.env.example`.
- En producción use `APP_DEBUG=false`, `PAYPAL_MODE=live` y credenciales reales.
- Nunca use `Access-Control-Allow-Origin: *` junto con cookies de sesión.

---

## 12. Créditos

Proyecto académico **WhiteArt** — Programación Web (PROWBINT).
