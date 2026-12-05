<?php

require_once dirname(__DIR__) . '/app/Core/Env.php';
require_once dirname(__DIR__) . '/app/Core/Config.php';
require_once dirname(__DIR__) . '/app/Core/Database.php';
require_once dirname(__DIR__) . '/app/Core/HttpException.php';
require_once dirname(__DIR__) . '/app/Core/Container.php';
require_once dirname(__DIR__) . '/app/Core/Router.php';

require_once dirname(__DIR__) . '/app/Middleware/CorsMiddleware.php';
require_once dirname(__DIR__) . '/app/Middleware/AuthMiddleware.php';

require_once dirname(__DIR__) . '/app/Helpers/Response.php';
require_once dirname(__DIR__) . '/app/Helpers/Validador.php';
require_once dirname(__DIR__) . '/app/Helpers/Upload.php';

require_once dirname(__DIR__) . '/app/Models/Usuario.php';
require_once dirname(__DIR__) . '/app/Models/Publicacion.php';
require_once dirname(__DIR__) . '/app/Models/Categoria.php';
require_once dirname(__DIR__) . '/app/Models/Curso.php';
require_once dirname(__DIR__) . '/app/Models/Comentario.php';
require_once dirname(__DIR__) . '/app/Models/Compra.php';
require_once dirname(__DIR__) . '/app/Models/Mensaje.php';

require_once dirname(__DIR__) . '/app/Controllers/AuthController.php';
require_once dirname(__DIR__) . '/app/Controllers/PerfilController.php';
require_once dirname(__DIR__) . '/app/Controllers/PublicacionController.php';
require_once dirname(__DIR__) . '/app/Controllers/CategoriaController.php';
require_once dirname(__DIR__) . '/app/Controllers/AdminController.php';
require_once dirname(__DIR__) . '/app/Controllers/PayPalController.php';
require_once dirname(__DIR__) . '/app/Controllers/PagoController.php';
require_once dirname(__DIR__) . '/app/Controllers/CursoController.php';
require_once dirname(__DIR__) . '/app/Controllers/ComentarioController.php';
require_once dirname(__DIR__) . '/app/Controllers/ReporteController.php';
require_once dirname(__DIR__) . '/app/Controllers/MensajeController.php';

require_once dirname(__DIR__) . '/app/Services/PayPalService.php';

use App\Core\Env;
use App\Core\Config;
use App\Core\Container;
use App\Core\HttpException;
use App\Core\Router;
use App\Middleware\AuthMiddleware;
use App\Controllers\AuthController;
use App\Controllers\PerfilController;
use App\Controllers\PublicacionController;
use App\Controllers\CategoriaController;
use App\Controllers\AdminController;
use App\Controllers\PayPalController;
use App\Controllers\PagoController;
use App\Controllers\CursoController;
use App\Controllers\ComentarioController;
use App\Controllers\ReporteController;
use App\Controllers\MensajeController;

Env::load(dirname(__DIR__) . '/.env');
$config = require dirname(__DIR__) . '/config/config.php';
Config::load($config);

if (session_status() !== PHP_SESSION_ACTIVE) {
    $ses = Config::get('session');
        $vidaSesion = (int) ($ses['lifetime'] ?? 28800);
        ini_set('session.gc_maxlifetime', (string) $vidaSesion);
    session_name($ses['name'] ?? 'whiteart_sid');
    session_set_cookie_params([
        'lifetime' => (int) ($ses['lifetime'] ?? 7200),
        'path'     => '/',
        'secure'   => $ses['secure'] ?? false,
        'httponly' => true,
        'samesite' => $ses['samesite'] ?? 'Lax',
    ]);
    session_start();
    // Renueva la cookie en cada peticion para que la sesion no caduque al refrescar.
    if (!empty($_SESSION['usuario_id'])) {
        setcookie(session_name(), session_id(), [
            'expires'  => time() + $vidaSesion,
            'path'     => '/',
            'httponly' => true,
            'samesite' => $ses['samesite'] ?? 'Lax',
        ]);
    }
}

if (Config::get('app.debug')) {
    ini_set('display_errors', 1);
    error_reporting(E_ALL);
} else {
    ini_set('display_errors', 0);
    error_reporting(0);
}

$router = new Router();

// Inyeccion de dependencias: el contenedor construye los controladores
// resolviendo sus dependencias por constructor.
$container = new Container();
$router->setContainer($container);

$router->post('auth/registro', [AuthController::class, 'registro']);
$router->post('auth/login',    [AuthController::class, 'login']);
$router->post('auth/google',   [AuthController::class, 'google']);
$router->post('auth/logout',   [AuthController::class, 'logout']);
$router->get('auth/yo',        [AuthController::class, 'yo']);

// --- Perfil ---
$router->get('perfil',             [PerfilController::class, 'ver'],          [new AuthMiddleware()]);
$router->post('perfil/actualizar', [PerfilController::class, 'actualizar'],   [new AuthMiddleware()]);
$router->get('perfil/resumen',     [PerfilController::class, 'resumen'],      [new AuthMiddleware()]);
$router->get('perfil/completados', [PerfilController::class, 'completados'],  [new AuthMiddleware()]);
$router->get('perfil/likes',       [PerfilController::class, 'likes'],        [new AuthMiddleware()]);
$router->get('perfil/comentarios', [PerfilController::class, 'comentarios'],  [new AuthMiddleware()]);

// --- Publicaciones ---
$router->get('publicaciones/feed',   [PublicacionController::class, 'feed']);
$router->get('publicaciones/mis',    [PublicacionController::class, 'misPublicaciones'], [new AuthMiddleware()]);
$router->post('publicaciones/crear', [PublicacionController::class, 'crear'], [new AuthMiddleware()]);
$router->get('publicaciones/buscar', [PublicacionController::class, 'buscar']);

// --- Categorias (publicas) ---
$router->get('categorias', [CategoriaController::class, 'listar']);

// --- Cursos / niveles / progreso ---
$router->get('cursos',                     [CursoController::class, 'listar']);
$router->get('cursos/detalle',             [CursoController::class, 'detalle']);
$router->get('cursos/niveles',             [CursoController::class, 'niveles']);
$router->post('cursos/crear',              [CursoController::class, 'crear'],            [new AuthMiddleware()]);
$router->post('cursos/actualizar',         [CursoController::class, 'actualizar'],       [new AuthMiddleware()]);
$router->post('cursos/eliminar',           [CursoController::class, 'eliminar'],         [new AuthMiddleware()]);
$router->post('cursos/niveles/crear',      [CursoController::class, 'crearNivel'],       [new AuthMiddleware()]);
$router->post('cursos/niveles/actualizar', [CursoController::class, 'actualizarNivel'], [new AuthMiddleware()]);
$router->post('cursos/niveles/eliminar',   [CursoController::class, 'eliminarNivel'],    [new AuthMiddleware()]);
$router->post('cursos/inscribir',          [CursoController::class, 'inscribir'],        [new AuthMiddleware()]);
$router->post('cursos/completar',          [CursoController::class, 'guardarProgreso'],  [new AuthMiddleware()]);
$router->get('cursos/kardex',              [CursoController::class, 'obtenerKardex'],    [new AuthMiddleware()]);
$router->get('cursos/certificado',         [CursoController::class, 'certificado'],      [new AuthMiddleware()]);
$router->post('cursos/like',               [CursoController::class, 'alternarLike'],     [new AuthMiddleware()]);
$router->get('cursos/favoritos',           [CursoController::class, 'favoritos'],        [new AuthMiddleware()]);

// --- Panel del instructor ---
$router->get('instructor/dashboard', [CursoController::class, 'dashboardInstructor'], [new AuthMiddleware()]);
$router->get('instructor/cursos',    [CursoController::class, 'dashboardInstructor'], [new AuthMiddleware()]);
$router->get('instructor/kardex',    [CursoController::class, 'kardexInstructor'],     [new AuthMiddleware()]);
$router->get('instructor/ventas',    [CursoController::class, 'ventasInstructor'],     [new AuthMiddleware()]);

// --- Comentarios / calificaciones ---
$router->get('comentarios',          [ComentarioController::class, 'listar']);
$router->get('comentarios/mios',     [ComentarioController::class, 'mios'],    [new AuthMiddleware()]);
$router->post('comentarios/crear',   [ComentarioController::class, 'crear'],   [new AuthMiddleware()]);
$router->post('comentarios/reportar',[ComentarioController::class, 'reportar'],[new AuthMiddleware()]);

// --- Pagos (al menos dos formas de pago) ---
$router->post('pagos/registrar', [PagoController::class, 'registrar'],   [new AuthMiddleware()]);
$router->get('pagos/mis',        [PagoController::class, 'misCompras'],  [new AuthMiddleware()]);

$router->post('paypal/crear-orden', [PayPalController::class, 'crearOrden'],     [new AuthMiddleware()]);
$router->post('paypal/capturar',    [PayPalController::class, 'capturarOrden'],  [new AuthMiddleware()]);

// --- Mensajeria privada ---
$router->get('mensajes/conversacion',  [MensajeController::class, 'obtenerConversacion'], [new AuthMiddleware()]);
$router->post('mensajes/enviar',       [MensajeController::class, 'enviarMensaje'],      [new AuthMiddleware()]);
$router->get('mensajes/contactos',     [MensajeController::class, 'contactos'],          [new AuthMiddleware()]);
$router->post('mensajes/marcar-leido', [MensajeController::class, 'marcarLeido'],        [new AuthMiddleware()]);
$router->get('mensajes/no-leidos',     [MensajeController::class, 'noLeidos'],           [new AuthMiddleware()]);

// --- Reportes ---
$router->get('reportes/kardex',            [ReporteController::class, 'kardex'],            [new AuthMiddleware()]);
$router->get('reportes/ventas-instructor', [ReporteController::class, 'ventasInstructor'],  [new AuthMiddleware()]);
$router->get('reportes/usuarios',          [ReporteController::class, 'usuarios'],          [new AuthMiddleware(['administrador'])]);

// --- Administrador ---
$router->get('admin/usuarios',              [AdminController::class, 'usuarios'],              [new AuthMiddleware(['administrador'])]);
$router->post('admin/usuarios/bloquear',    [AdminController::class, 'bloquear'],             [new AuthMiddleware(['administrador'])]);
$router->get('admin/categorias',            [AdminController::class, 'categorias'],            [new AuthMiddleware(['administrador'])]);
$router->post('admin/categorias',           [AdminController::class, 'crearCategoria'],        [new AuthMiddleware(['administrador'])]);
$router->post('admin/categorias/actualizar',[AdminController::class, 'editarCategoria'],       [new AuthMiddleware(['administrador'])]);
$router->post('admin/categorias/eliminar',  [AdminController::class, 'eliminarCategoria'],     [new AuthMiddleware(['administrador'])]);
$router->get('admin/comentarios/reportados',[AdminController::class, 'comentariosReportados'], [new AuthMiddleware(['administrador'])]);
$router->post('admin/comentarios/eliminar', [AdminController::class, 'eliminarComentario'],     [new AuthMiddleware(['administrador'])]);
$router->get('admin/reporte-usuarios',      [AdminController::class, 'reporteUsuarios'],       [new AuthMiddleware(['administrador'])]);

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

// Soporta dos formas de llamar la API:
//  1) http://host/.../api/auth/login        (reescritura .htaccess)
//  2) http://host/.../api/index.php?route=auth/login
$routeParam = trim((string) ($_GET['route'] ?? ''));

if ($routeParam !== '') {
    $uri = $routeParam;
} else {
    $uri = $_SERVER['REQUEST_URI'] ?? '/';

    $scriptName = $_SERVER['SCRIPT_NAME'] ?? '';
    if ($scriptName !== '' && strpos($uri, $scriptName) === 0) {
        $uri = substr($uri, strlen($scriptName));
    }
}

try {
    $router->dispatch($method, $uri);
} catch (HttpException $e) {
    http_response_code($e->status());
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode([
        'ok'       => false,
        'codigo'   => $e->codigo(),
        'mensaje'  => $e->getMessage(),
        'detalles' => $e->detalles(),
    ], JSON_UNESCAPED_UNICODE);
} catch (Throwable $e) {
    $debug = Config::get('app.debug');

    http_response_code(500);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode([
        'ok'      => false,
        'codigo'  => 'ERROR_INTERNO',
        'mensaje' => $debug ? $e->getMessage() : 'Error interno del servidor.',
        'traza'   => $debug ? $e->getTrace() : [],
    ], JSON_UNESCAPED_UNICODE);
}
