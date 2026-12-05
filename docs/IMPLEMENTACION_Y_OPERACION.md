# Implementación y operación — WhiteArt

Documento técnico de la entrega final: cómo está construido el portal, cómo se
instala, cómo se opera y qué se verificó.

---

## 1. Resumen

WhiteArt es una plataforma de cursos de arte con tres roles:

| Rol | Puede |
|-----|-------|
| **Estudiante** | Buscar cursos, comprarlos, inscribirse, avanzar nivel por nivel, obtener diploma, comentar/calificar/reportar, chatear con instructores, gestionar su perfil. |
| **Instructor** | Crear/editar/dar de baja cursos y niveles, ver su dashboard, kardex de alumnos, ventas, responder mensajes y gestionar su perfil. |
| **Administrador** | Gestionar categorías, bloquear/desbloquear cuentas, moderar comentarios reportados, consultar reportes y todos los cursos. |

El registro público (`registro.html`) **solo crea estudiantes**. Instructores y
administrador vienen precargados en la base.

---

## 2. Arquitectura

```
Navegador (HTML + CSS originales)
   │  fetch + promesas (api-client.js / portal.js)
   ▼
api/index.php  ──► Router ──► Middlewares (CORS, Auth)
   │
   ▼
Container (DI) ──► Controlador ──► Modelo ──► PDO (MySQL)
```

- **MVC en PHP puro, POO, sin frameworks.**
- **Vistas:** los `.html` originales se conservan con su diseño; `portal.js` les
  inyecta datos reales mediante la API y `api-client.js` concentra las llamadas.
- **Controladores:** validan la entrada, aplican permisos y devuelven JSON.
- **Modelos:** única capa que usa PDO (`app/Core/Database.php`). Ningún controlador
  abre conexiones ni escribe SQL.
- **Router** (`app/Core/Router.php`): registra rutas `GET`/`POST` y resuelve los
  controladores a través del contenedor.
- **Contenedor DI** (`app/Core/Container.php`): construye controladores y modelos
  resolviendo sus dependencias por constructor. Se puede registrar una
  implementación sustituta sin tocar el controlador (ver §4).
- **Middleware:** `CorsMiddleware` (orígenes permitidos, nunca `*` con cookies) y
  `AuthMiddleware` (sesión y rol).

### Estructura

```
api/index.php                 Entrada única de la API y registro de rutas
app/Core/                     Env, Config, Database, Router, Container, HttpException
app/Middleware/               CorsMiddleware, AuthMiddleware
app/Helpers/                  Response, Validador, Upload
app/Models/                   Usuario, Curso, Categoria, Comentario, Compra, Mensaje, Publicacion
app/Controllers/              Auth, Perfil, Curso, Categoria, Admin, Comentario, Pago, Reporte, Mensaje, Publicacion, PayPal
app/Services/                 PayPalService (Orders v2)
config/config.php             Configuración central (lee .env)
database/                     schema.sql, whiteart_respaldo.sql, migrations/
docs/                         API.md, IMPLEMENTACION_Y_OPERACION.md
postman/                      Colección de la API
public/uploads/               Archivos subidos (perfiles, cursos, publicaciones, mensajes)
api-client.js                 Cliente de la API (fetch + promesas)
portal.js                     Lógica de cada página del portal
*.html                        Vistas del sitio (diseño original)
```

---

## 3. Flujo de una petición

Ejemplo: un alumno completa un nivel.

1. `portal.js` llama `Api.completarNivel(idCurso, idNivel)`.
2. `api-client.js` hace `fetch('api/index.php?route=cursos/completar', {method:'POST', credentials:'include', ...})`.
3. `api/index.php` aplica CORS, el `Router` busca la ruta y ejecuta
   `AuthMiddleware` (sin sesión → 401).
4. El `Container` construye `CursoController` con el modelo `Curso`.
5. El controlador valida `id_curso` e `id_nivel`, verifica la inscripción y llama a
   `Curso::guardarProgreso()`.
6. El modelo inserta/actualiza `progreso_niveles`, recalcula el porcentaje, y si es
   100 crea el registro en `certificados` con `MAX(fecha_completado)`.
7. Respuesta JSON `{ok, mensaje, data:{progreso, certificado}}`; la página actualiza
   el kardex sin recargar.

---

## 4. Inyección de dependencias

- Los controladores reciben sus modelos por **constructor**, por ejemplo
  `CursoController(Curso $cursos, Usuario $usuarios)`.
- `App\Core\Container` resuelve esas dependencias al despachar la ruta; el `Router`
  trabaja con el contenedor.
- Para **sustituir una implementación** basta registrar otra clase en el contenedor
  (por ejemplo un repositorio falso para pruebas) sin modificar el controlador:

```php
$container->set(\App\Models\Curso::class, new CursoFalsoParaPruebas());
$router = new Router($container);
```

---

## 5. Base de datos

12 tablas en MySQL/MariaDB (`whiteart`, utf8mb4):

`usuarios`, `cursos`, `niveles_curso`, `categorias`, `inscripciones`,
`progreso_niveles`, `certificados`, `compras`, `comentarios`, `me_gusta`,
`mensajes`, `publicaciones`.

- `inscripciones` guarda el avance (`progreso`, `estado`, `calificacion`).
- Las fechas de terminación viven en `progreso_niveles.fecha_completado` y en
  `certificados.fecha_terminacion` (se calcula con `MAX(fecha_completado)`).
- `certificados.codigo_certificado` es `NOT NULL UNIQUE`; el formato es
  `WA-XXXXXXXX-<id_estudiante>-<id_curso>`.
- Los cambios de esquema de esta entrega están en
  `database/migrations/2026_12_05_portal_features.sql` y ya están aplicados en el
  respaldo `database/whiteart_respaldo.sql`.

---

## 6. Instalación

Requisitos: XAMPP con Apache y MySQL, PHP 8+ (`pdo_mysql`, `curl`, `fileinfo`,
`mbstring`), navegador moderno y (opcional) Postman.

1. Copiar el proyecto a `C:\xampp\htdocs\whiteart\PRIMER AVANCE`.
2. Crear e importar la base:

```powershell
C:\xampp\mysql\bin\mysql.exe -u root -e "CREATE DATABASE IF NOT EXISTS whiteart CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
Get-Content -Raw "database\whiteart_respaldo.sql" | C:\xampp\mysql\bin\mysql.exe -u root whiteart
```

   `database/schema.sql` contiene solo la estructura. Si se parte de una base
   anterior, aplicar `database/migrations/2026_12_05_portal_features.sql`.

3. Copiar `.env.example` a `.env` y ajustar:

```dotenv
APP_URL=http://localhost/whiteart/PRIMER%20AVANCE
DB_HOST=127.0.0.1
DB_PORT=3306
DB_NAME=whiteart
DB_USER=root
DB_PASS=
PAYPAL_MODE=sandbox
PAYPAL_DEMO=false
PAYPAL_CLIENT_ID=...
PAYPAL_CLIENT_SECRET=...
```

4. Abrir `http://localhost/whiteart/PRIMER%20AVANCE/index.html`.

### Usuarios precargados

Contraseña para todos: `WhiteArt123!`

| Correo | Rol |
|--------|-----|
| `admin@whiteart.test` | administrador |
| `mateo.morales@whiteart.com` | instructor |
| `Valeria.Garza@whiteart.com` | instructor |
| `Ximena_Rangel@whiteart.com` | instructor |
| `damian.garza@whiteart.test` | instructor |
| `sofia.alanis@whiteart.test` | instructor |
| `angel13@gmail.com` | estudiante |

---

## 7. Operación del portal

### Estudiante
1. `registro.html` → crear cuenta (solo estudiante) o `index.html` → iniciar sesión.
2. `Dashboard.html` / `busqueda.html`: explorar y filtrar cursos.
3. `detalleCurso.html`: ver contenido, opiniones y promedio; dar me gusta; comentar
   o reportar una opinión.
4. `pago.html?id_curso=N`: elegir PayPal, transferencia o tarjeta.
5. `reproducirCurso*.html`: marcar niveles; el kardex muestra 50% con el primero y
   100% con el segundo (cursos de 2 niveles); al 100% se genera el diploma.
6. `Perfil.html`: diplomas (solo cursos terminados), me gusta y comentarios.
7. `mensajes.html`: conversar con instructores (texto e imágenes).

### Instructor
1. `DashboardInstructor.html`: resumen propio y tarjetas de sus cursos.
2. `crearCurso.html` / `editarCurso.html?id=N`: publicar o editar cursos y niveles.
   Los cambios se reflejan en su perfil, en el catálogo del alumno y en el detalle.
3. `kardexInstructor.html`: alumnos inscritos, avance, calificación y diploma.
4. `ventas.html`: dos vistas (resumen por curso y detalle de compras) con filtros
   de fecha y montos formateados.
5. `mensajesInstructor.html`: responder a los alumnos.
6. `perfilInstructor.html`: datos del instructor conectado y sus cursos publicados.

### Administrador (`administrador.html`)
- **Moderación:** comentarios reportados; eliminar exige causa y leyenda sustituta.
- **Categorías:** crear/editar/eliminar; las activas aparecen de inmediato para
  instructores (al crear cursos) y estudiantes (filtros de búsqueda).
- **Usuarios:** bloquear/desbloquear estudiantes e instructores (un administrador no
  puede bloquearse a sí mismo).
- `reportesUsuarios.html`: reporte con tipo de usuario, búsqueda, moneda y fechas.

---

## 8. Pagos y PayPal

Formas de pago disponibles: **PayPal Orders v2**, **transferencia** y **tarjeta**
(las dos últimas simuladas: registran la compra e inscriben sin cobrar).

Configuración en `.env`:

| Modo | Configuración | ¿Cobra dinero real? |
|------|----------------|---------------------|
| Demo | `PAYPAL_DEMO=true` | No (simula orden y captura) |
| Sandbox | `PAYPAL_MODE=sandbox` + credenciales sandbox + cuenta compradora sandbox | No |
| Live | `PAYPAL_MODE=live` + credenciales reales + cuenta/tarjeta real | **Sí** |

Flujo: `pago.html` → `paypal/crear-orden` → aprobación en PayPal → regreso con
`?token=` → `paypal/capturar` → se guarda `compras` (estado `COMPLETED`) y se crea la
inscripción. El monto se toma siempre del curso en la base, nunca del cliente.

---

## 9. Seguridad

- Validación de toda la entrada en el servidor (`app/Helpers/Validador.php`) y consultas
  preparadas (PDO, `ATTR_EMULATE_PREPARES = false`).
- Rutas protegidas por `AuthMiddleware` (401 sin sesión; 403 por rol).
- Contraseñas con `password_hash()`/`password_verify()`; bloqueo de 15 minutos tras
  3 intentos fallidos; cuentas inactivas rechazadas.
- Registro público limitado al rol estudiante.
- Credenciales de servicios únicamente en `.env` (fuera del control de versiones).
- Subida de imágenes validada por MIME y tamaño (`Upload`).
- CORS explícito por lista de orígenes, jamás `*` con credenciales.
- Respuestas JSON estandarizadas; los detalles internos solo se muestran con
  `APP_DEBUG=true`.

---

## 10. Pruebas realizadas

- `php -l` sobre los archivos PHP modificados.
- Pruebas de API en navegador con sesiones reales de estudiante, instructor y
  administrador (todas las páginas del portal, sin errores de JavaScript propios).
- Flujos verificados: login/registro, catálogo y filtros, detalle, comentar/reportar,
  moderación, categorías, bloqueo de usuarios, compra (PayPal sandbox/demo,
  transferencia, tarjeta), inscripción, avance 50% → 100%, diploma automático,
  kardex alumno/instructor, ventas en dos vistas, reportes con filtros, perfil
  (diplomas, me gusta, comentarios), mensajería con texto e imagen, crear/editar/
  eliminar cursos y niveles, baja lógica.
- Colección Postman (65 peticiones) probada contra el servidor local.

---

## 11. Mantenimiento

- **Respaldos:** `mysqldump -u root whiteart > whiteart_respaldo.sql` (incluido en
  `database/`).
- **Subidas:** `public/uploads/` debe tener permisos de escritura; conviene respaldarlo.
- **Logs:** `php -S` o el log de Apache (`C:\xampp\apache\logs\error.log`) muestran
  errores del backend.
- **Actualización de esquema:** aplicar los archivos de `database/migrations/` en orden.
- **Rotación de credenciales:** las de PayPal/Google del `.env` de entrega son de
  sandbox; rotarlas antes de publicar.
