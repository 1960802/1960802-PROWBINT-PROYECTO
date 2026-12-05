<?php

namespace App\Controllers;

use App\Helpers\Response;
use App\Core\HttpException;
use App\Models\Usuario;
use App\Models\Categoria;
use App\Models\Comentario;

/**
 * Controlador del modulo de administracion.
 * Gestiona categorias, bloqueo de usuarios y moderacion de comentarios.
 */
final class AdminController
{
    private Usuario $usuarios;
    private Categoria $categorias;
    private Comentario $comentarios;

    public function __construct(Usuario $usuarios, Categoria $categorias, Comentario $comentarios)
    {
        $this->usuarios    = $usuarios;
        $this->categorias  = $categorias;
        $this->comentarios = $comentarios;
    }

    private function input(): array
    {
        $input = $_POST;

        if (empty($input)) {
            $json = json_decode(file_get_contents('php://input'), true);
            if (is_array($json)) {
                $input = $json;
            }
        }

        return $input;
    }

    private function adminId(): int
    {
        if (session_status() !== PHP_SESSION_ACTIVE) {
            session_start();
        }

        return (int) ($_SESSION['usuario_id'] ?? 0);
    }

    // ------------------------------------------------------------------
    // Usuarios
    // ------------------------------------------------------------------

    public function usuarios(): string
    {
        return Response::ok(['usuarios' => $this->usuarios->listar()]);
    }

    public function bloquear(): string
    {
        $body   = $this->input();
        $id     = isset($body['usuario_id']) ? (int) $body['usuario_id'] : 0;
        $activo = isset($body['activo']) ? (int) $body['activo'] : 0;

        if ($id === 0) {
            throw new HttpException(400, 'ID_INVALIDO', 'ID de usuario invalido.');
        }

        if ($id === $this->adminId()) {
            throw new HttpException(400, 'ACCION_INVALIDA', 'No puedes bloquear tu propia cuenta.');
        }

        $this->usuarios->cambiarActivo($id, $activo === 1 ? 1 : 0);

        return Response::ok(
            ['usuario_id' => $id, 'activo' => $activo === 1 ? 1 : 0],
            $activo === 1 ? 'Usuario desbloqueado correctamente.' : 'Usuario bloqueado correctamente.'
        );
    }

    // ------------------------------------------------------------------
    // Categorias
    // ------------------------------------------------------------------

    public function categorias(): string
    {
        $incluirInactivas = !empty($_GET['incluir_inactivas']);

        return Response::ok([
            'categorias' => $this->categorias->todas($incluirInactivas),
        ]);
    }

    public function crearCategoria(): string
    {
        $body   = $this->input();
        $nombre = trim((string) ($body['nombre'] ?? ''));
        $desc   = trim((string) ($body['descripcion'] ?? ''));

        if ($nombre === '') {
            throw new HttpException(400, 'NOMBRE_REQUERIDO', 'El nombre de la categoria es obligatorio.');
        }

        $id = $this->categorias->crear($nombre, $desc);

        return Response::creado(['categoria_id' => $id], 'Categoria creada correctamente.');
    }

    public function editarCategoria(): string
    {
        $body   = $this->input();
        $id     = isset($body['categoria_id']) ? (int) $body['categoria_id'] : 0;
        $nombre = trim((string) ($body['nombre'] ?? ''));
        $desc   = trim((string) ($body['descripcion'] ?? ''));

        if ($id === 0 || $nombre === '') {
            throw new HttpException(400, 'DATOS_INVALIDOS', 'ID y nombre de categoria son obligatorios.');
        }

        $this->categorias->actualizar($id, $nombre, $desc);

        return Response::ok([], 'Categoria actualizada correctamente.');
    }

    public function eliminarCategoria(): string
    {
        $body = $this->input();
        $id   = isset($body['categoria_id']) ? (int) $body['categoria_id'] : 0;

        if ($id === 0) {
            throw new HttpException(400, 'ID_INVALIDO', 'ID de categoria invalido.');
        }

        $this->categorias->eliminar($id);

        return Response::ok([], 'Categoria dada de baja correctamente.');
    }

    // ------------------------------------------------------------------
    // Moderacion de comentarios
    // ------------------------------------------------------------------

    public function comentariosReportados(): string
    {
        $reportados = $this->comentarios->reportados();

        return Response::ok([
            'comentarios' => $reportados,
            'total'       => count($reportados),
        ]);
    }

    public function eliminarComentario(): string
    {
        $body         = $this->input();
        $comentarioId = isset($body['comentario_id']) ? (int) $body['comentario_id'] : 0;
        $causa        = trim((string) ($body['causa'] ?? $body['causa_eliminacion'] ?? ''));
        $leyenda      = trim((string) ($body['leyenda'] ?? $body['leyenda_sustituta'] ?? ''));

        if ($comentarioId === 0 || $causa === '') {
            throw new HttpException(
                400,
                'DATOS_INVALIDOS',
                'El ID del comentario y la causa de eliminacion son obligatorios.'
            );
        }

        $this->comentarios->eliminarConCausa($comentarioId, $this->adminId(), $causa, $leyenda);

        return Response::ok([], 'Comentario eliminado y causa registrada.');
    }

    public function reporteUsuarios(): string
    {
        $tipo = (string) ($_GET['tipo'] ?? 'estudiante');

        if (!in_array($tipo, ['instructor', 'estudiante'], true)) {
            throw new HttpException(400, 'TIPO_INVALIDO', 'Tipo de usuario para reporte no valido.');
        }

        $busqueda = trim((string) ($_GET['q'] ?? ''));
        $reporte  = $this->usuarios->obtenerReportePorTipo($tipo, $busqueda);

        return Response::ok(['tipo' => $tipo, 'reporte' => $reporte]);
    }
}
