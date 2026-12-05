# WhiteArt — Segunda Entrega

WhiteArt es una red social / plataforma de cursos de arte. Esta entrega implementa el
backend en **PHP puro con POO (MVC, sin frameworks)**, una **API REST propia**, el
consumo de esa API con **`fetch` + promesas**, una **API de terceros (PayPal Orders v2)**
y **middlewares de acceso** (CORS y sesión/rol).

- Repositorio: <https://github.com/1960802/1960802-PROWBINT-PROYECTO>
- Base de datos: MySQL / MariaDB (`whiteart`)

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
│   ├── index.php          # Punto de entrada de la API REST + rutas
│   └── .htaccess          # Reescribe api/* hacia index.php
├── app/
│   ├── Core/              # Env, Config, Database, Router, HttpException
│   ├── Middleware/        # CorsMiddleware, AuthMiddleware
│   ├── Helpers/           # Response, Validador, Upload
│   ├── Models/            # Usuario, Publicacion, Categoria, Curso, Mensaje
│   ├── Controllers/       # Auth, Perfil, Publicacion, Categoria, Admin, PayPal, Curso, Mensaje
│   └── Services/          # PayPalService (Orders v2)
├── config/
│   └── config.php         # Configuración central (lee .env)
├── database/
│   ├── schema.sql               # Solo estructura (11 tablas)
│   └── whiteart_respaldo.sql    # Respaldo completo (estructura + datos semilla)
├── postman/
│   └── WhiteArt_API.postman_collection.json
├── public/
│   └── uploads/           # Imágenes subidas (perfiles, publicaciones)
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

- Base local: `http://localhost/whiteart/PRIMER%20AVANCE/api`
- Formato de respuesta: JSON `{ "ok", "mensaje", "data" }`
- Sesión por cookie (`whiteart_sid`), por lo que las peticiones protegidas deben
  enviarse con credenciales (`credentials: 'include'`).

| Método | Endpoint | Acceso | Descripción |
|--------|----------|--------|-------------|
| POST | `/auth/registro` | Público | Registro de **estudiante** (FormData o JSON) |
| POST | `/auth/login` | Público | Inicio de sesión |
| POST | `/auth/google` | Público | Inicio de sesión con Google |
| POST | `/auth/logout` | Sesión | Cerrar sesión |
| GET | `/auth/yo` | Sesión | Usuario de la sesión actual |
| GET | `/perfil` | Sesión | Ver perfil |
| POST | `/perfil/actualizar` | Sesión | Actualizar perfil / foto |
| GET | `/publicaciones/feed` | Público | Feed público |
| GET | `/publicaciones/mis` | Sesión | Mis publicaciones |
| POST | `/publicaciones/crear` | Sesión | Crear publicación (FormData) |
| GET | `/publicaciones/buscar` | Público | Buscar por texto/categoría |
| GET | `/categorias` | Público | Listar categorías |
| GET | `/cursos/kardex` | Sesión | Kardex académico del usuario |
| POST | `/cursos/completar` | Sesión | Marcar nivel completado y recalcular progreso |
| GET | `/mensajes/conversacion` | Sesión | Conversación con un instructor/estudiante (`id_destinatario`) |
| POST | `/mensajes/enviar` | Sesión | Enviar mensaje (`id_destinatario`, `mensaje`, `id_curso` opcional) |
| POST | `/paypal/crear-orden` | Sesión | Crear orden en PayPal Orders v2 |
| POST | `/paypal/capturar` | Sesión | Capturar una orden aprobada |
| GET | `/admin/usuarios` | **Administrador** | Listar usuarios |
| POST | `/admin/usuarios/bloquear` | **Administrador** | Activar / desactivar usuario |
| POST | `/admin/categorias` | **Administrador** | Crear categoría |

También se acepta el formato alterno `api/index.php?route=<endpoint>` (por ejemplo
`api/index.php?route=cursos/completar`) cuando la reescritura de URL no está activa.

### Ejemplo de consumo sin recargar la página

```js
const res = await fetch('api/cursos/completar', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id_curso: 1, id_nivel: 1 })
});
const data = await res.json();
mostrarProgresoEnPantalla(data.data.progreso); // sin recargar
```

### Mensajería interna (chat alumno–instructor)

La página `mensajes.html` consume `GET /mensajes/conversacion` y
`POST /mensajes/enviar` con `fetch` + `async/await` y `credentials: 'include'`,
de modo que la conversación se actualiza **sin recargar la página**. Los mensajes
se guardan en la tabla `mensajes`, ya incluida en el respaldo de la base.

- El alumno elige al instructor desde la lista de contactos (Mateo, Valeria,
  Ximena, Damián o Sofía).
- Si al enviar no se indica `id_curso`, el backend usa el **primer curso del
  instructor destinatario** (la tabla `mensajes` exige `id_curso`).
- Cuando un instructor responde a un alumno debe enviar el `id_curso`
  correspondiente.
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

1. `POST /paypal/crear-orden` con `{ "monto": 100.00, "curso": "Curso 1" }`
   → obtiene token OAuth2 y crea una orden `CAPTURE` (`intent: CAPTURE`).
2. El frontend (`pago.html`) redirige al enlace `approve` de PayPal.
3. Al aprobar, PayPal regresa a `pago.html?token=<orden>` y la página llama a
   `POST /paypal/capturar` para confirmar el pago.

**Modo DEMO:** con `PAYPAL_DEMO=true` (o sin credenciales) el servicio simula la orden
y la captura, de modo que el flujo completo se puede demostrar sin red. Con
`PAYPAL_DEMO=false` y credenciales sandbox se llama a la API real de PayPal.
Las credenciales se leen siempre desde `.env`, nunca del código.

---

## 9. Colección de Postman

Archivo: `postman/WhiteArt_API.postman_collection.json`

1. Importar en Postman.
2. Verificar la variable `BASE_URL` (por defecto
   `http://localhost/whiteart/PRIMER%20AVANCE`).
3. Ejecutar **Auth → Login** (credenciales de administrador ya cargadas); Postman
   conserva la cookie de sesión.
4. Probar el resto de carpetas: **Perfil**, **Publicaciones**, **Cursos**,
   **Mensajes**, **PayPal** y **Admin**.

La colección incluye todos los endpoints de la tabla anterior.

---

## 10. Estado de la entrega (rúbrica)

| Requisito | Estado | Dónde |
|-----------|--------|-------|
| Respaldo de base de datos | ✅ | `database/whiteart_respaldo.sql` |
| MVC en PHP puro con POO | ✅ | `app/Core`, `app/Models`, `app/Controllers` |
| API REST propia | ✅ | `api/index.php` + controladores |
| Colección Postman sincronizada | ✅ | `postman/WhiteArt_API.postman_collection.json` |
| API de terceros | ✅ | PayPal Orders v2 (`app/Services/PayPalService.php`) |
| Middleware de acceso | ✅ | `CorsMiddleware`, `AuthMiddleware` |
| Consumo con `fetch` + promesas sin recargar | ✅ | `index.html`, `kardex.html`, `pago.html`, `mensajes.html` |
| Mensajería interna (chat) | ✅ | `mensajes.html`, `MensajeController`, `Mensaje` |
| Registro solo para estudiantes | ✅ | `AuthController::registro` |
| Hash de contraseñas + bloqueo a los 3 intentos | ✅ | `AuthController::login`, `Usuario` |
| Inicio de sesión con Google (extra) | ✅ | `AuthController::google`, `index.html` |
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

- El archivo `.env` de este repositorio contiene **credenciales de sandbox** de PayPal
  y un Client ID de Google. Son de prueba, pero conviene **rotarlas** antes de
  publicar el proyecto o moverlas a variables de entorno del servidor.
- En producción use `APP_DEBUG=false`, `PAYPAL_MODE=live` y credenciales reales.
- Nunca use `Access-Control-Allow-Origin: *` junto con cookies de sesión.

---

## 12. Créditos

Proyecto académico **WhiteArt** — Programación Web (PROWBINT).
