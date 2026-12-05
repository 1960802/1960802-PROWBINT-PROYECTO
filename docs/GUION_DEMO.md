# Guion de demostración y defensa del proyecto — WhiteArt

Este documento te sirve para presentar y defender el proyecto: qué mostrar, en qué
orden y cómo explicar lo técnico con tus propias palabras.

---

## 1. Presentación (1 minuto)

> "WhiteArt es una plataforma de cursos de arte. Los alumnos buscan y compran cursos,
> avanzan nivel por nivel y obtienen su diploma. Los maestros publican cursos, ven a
> sus alumnos, sus ventas y sus mensajes. El administrador modera comentarios,
> gestiona categorías y bloquea cuentas. Todo está hecho en PHP puro con POO, sin
> frameworks, con una API REST propia y una API de terceros: PayPal."

Menciona los tres roles y que el registro público **solo crea estudiantes**.

---

## 2. Recorrido de la demo (el orden sugerido)

### 2.1 Alumno
1. Entra a `index.html` e inicia sesión (`angel13@gmail.com` / `WhiteArt123!`).
2. `Dashboard.html`: se ven los cursos que vienen de la base y a la derecha tu perfil
   con cursos inscritos y terminados.
3. `busqueda.html`: filtra por texto, categoría y fechas.
4. `detalleCursoValeria.html`: Info del maestro, niveles; deja un comentario y
   **reporta** uno.
5. `pago.html?curso=poesia2`: las tres formas de pago (PayPal, transferencia y
   tarjeta) y, al confirmar, abre el curso.
6. `reproducirCursoPoesia1.html`: marca el nivel como completado.
7. `kardex.html`: el avance y el **diploma** con su fecha; `Perfil.html`: diplomas,
   me gusta y comentarios.

### 2.2 Maestro (ventana de incógnito o perfil de navegador aparte)
1. `DashboardInstructor.html`: panel con sus cursos y alumnos.
2. `crearCurso.html` / `editarCurso.html`: crear un curso con niveles; luego se ve en
   su perfil, en el catálogo del alumno y en el detalle.
3. `perfilInstructor.html`, `kardexInstructor.html` y `ventas.html` (las dos vistas).
4. `mensajesInstructor.html`: responder a un alumno, con texto e imagen.

### 2.3 Administrador (otra ventana)
1. `administrador.html`: moderar un comentario reportado (causa + leyenda), registrar
   una categoría, bloquear/desbloquear un usuario.
2. `reportesUsuarios.html`: reporte con filtros, moneda y fechas formateadas.

> Recuerda: una sola sesión por navegador. Usa incógnito o perfiles distintos.

---

## 3. Lo técnico que debes poder explicar

| Tema | Qué decir |
|------|-----------|
| **MVC** | Las vistas son los HTML; los controladores validan y responden JSON; los modelos son la única capa que usa PDO. |
| **API propia** | Entrada única `api/index.php`, ruta por parámetro `route`, respuesta `{ok, mensaje, data}`. |
| **Fetch + promesas** | `api-client.js` hace todas las llamadas con `credentials: 'include'`, sin recargar la página. |
| **Middleware** | CORS antes de todo; `AuthMiddleware` valida sesión y rol (401/403). |
| **Seguridad** | Validación en servidor, consultas preparadas, `password_hash`, bloqueo tras 3 intentos, credenciales en `.env` (fuera del repo). |
| **Inyección de dependencias** | `Container` construye controladores y modelos por constructor; se puede sustituir una implementación sin tocar la clase que la usa. |
| **PayPal** | Orders v2: crear orden → aprobar → capturar; el monto se toma de la base, no del cliente. Sandbox no cobra. |
| **Certificado** | Al llegar a 100% se genera el registro con la fecha `MAX(fecha_completado)`. |
| **Baja lógica** | El curso se marca inactivo (`activo = 0`) y conserva historial, compras y diplomas. |

---

## 4. Preguntas probables y cómo contestar

**¿Por qué no usaste un framework?**
"El requisito era PHP puro con POO. Implementé mi propio router, contenedor de
dependencias, middlewares y capa de modelos para cumplir el patrón MVC."

**¿Dónde está la validación?**
"En el servidor: el controlador valida con `Validador` y los modelos usan consultas
preparadas; el frontend solo da mensajes al usuario."

**¿Cómo proteges las rutas?**
"`AuthMiddleware` verifica la sesión y el rol; por ejemplo, administrador responde
403 si el usuario es estudiante."

**¿Cómo se guardan las contraseñas?**
"Con `password_hash()` y se verifican con `password_verify()`; nunca se guardan en texto."

**¿Cómo se cobra?**
"Con PayPal sandbox (no se cobra dinero real) o con los métodos simulados de
transferencia y tarjeta; la compra queda registrada e inscribe al alumno."

**¿Qué pasa si el curso ya está comprado?**
"El sistema avisa que ya lo tienes y te lleva a verlo; no genera una compra duplicada."

**¿Qué mejoraría?**
"Subida de archivos PDF por nivel, más pruebas automatizadas, y un panel de retiro de
ganancias real para el maestro."

---

## 5. Checklist de evidencias para el video

- [ ] Importar `database/whiteart_respaldo.sql` en phpMyAdmin y mostrar las tablas.
- [ ] Login de alumno y recorrido del curso.
- [ ] Un comentario reportado y su aparición en el panel del admin.
- [ ] Un pago por PayPal sandbox (o método simulado) y el curso desbloqueado.
- [ ] Un nivel completado → 50% → 100% → diploma en el kardex.
- [ ] Login de maestro: crear/editar curso, kardex de alumnos, ventas en dos vistas.
- [ ] Login de admin: categoría nueva, usuario bloqueado, comentario eliminado.
- [ ] Postman: login, una ruta protegida (401 sin sesión, 200 con sesión).
- [ ] Mostrar `docs/API.md` y la colección de Postman.

---

## 6. Consejos

- Explica lo que **tú** hiciste con tus palabras; si usaste herramientas de apoyo
  (IA incluida), decláralo según las reglas de tu curso. Un maestro nota cuando no
  dominas tu propio código.
- Antes de la defensa, prueba tus credenciales y asegúrate de que XAMPP (Apache y
  MySQL) están encendidos y de abrir con `http://localhost/...`, no con `file://`.
- Si algo falla en vivo: muestra el error de la API (`codigo`, `mensaje`), explica la
  causa y lo que revisarías (sesión, datos, ruta). Eso demuestra criterio.
