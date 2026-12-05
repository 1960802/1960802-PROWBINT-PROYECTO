<?php

namespace App\Controllers;

use App\Helpers\Response;
use App\Core\HttpException;
use App\Models\Comentario;
use App\Models\Curso;

/**
 * Controlador de comentarios, calificaciones y reportes de opiniones.
 */
final class ComentarioController
{
    private Comentario $comentarios;
    private Curso $cursos;

    public function __construct(Comentario $comentarios, Curso $cursos)
    {
        $this->comentarios = $comentarios;
        $this->cursos      = $cursos;
    }

    private function usuarioId(): int
    {
        if (session_status() !== PHP_SESSION_ACTIVE) {
            session_start();
        }

        $id = (int) ($_SESSION['usuario_id'] ?? 0);

        if ($id === 0) {
            throw new HttpException(401, 'NO_AUTENTICADO', 'Debes iniciar sesion.');
        }

        return $id;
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

    public function listar(): string
    {
        $idCurso = (int) ($_GET['id_curso'] ?? $_GET['id'] ?? 0);

        if ($idCurso <= 0) {
            throw new HttpException(400, 'ID_INVALIDO', 'Falta el ID del curso.');
        }

        return Response::ok([
            'comentarios' => $this->comentarios->porCurso($idCurso),
            'promedio'    => $this->comentarios->promedio($idCurso),
        ]);
    }

    public function crear(): string
    {
        $idUsuario = $this->usuarioId();
        $input     = $this->input();

        $idCurso     = (int) ($input['id_curso'] ?? 0);
        $calificacion = (int) ($input['calificacion'] ?? 0);
        $comentario  = trim((string) ($input['comentario'] ?? ''));

        if ($idCurso <= 0) {
            throw new HttpException(400, 'ID_INVALIDO', 'Falta el ID del curso.');
        }

        if ($calificacion < 1 || $calificacion > 5) {
            throw new HttpException(400, 'CALIFICACION_INVALIDA', 'La calificacion debe estar entre 1 y 5.');
        }

        if ($comentario === '') {
            throw new HttpException(400, 'COMENTARIO_VACIO', 'Escribe tu comentario.');
        }

        if ($this->cursos->detalle($idCurso) === null) {
            throw new HttpException(404, 'CURSO_NO_ENCONTRADO', 'El curso no existe.');
        }

        $id = $this->comentarios->crear($idCurso, $idUsuario, $calificacion, $comentario);

        return Response::creado([
            'comentario_id' => $id,
            'promedio'      => $this->comentarios->promedio($idCurso),
        ], 'Comentario publicado correctamente.');
    }

    public function reportar(): string
    {
        $idUsuario = $this->usuarioId();
        $input     = $this->input();

        $idComentario = (int) ($input['comentario_id'] ?? 0);
        $motivo       = trim((string) ($input['motivo'] ?? $input['motivo_reporte'] ?? ''));

        if ($idComentario <= 0) {
            throw new HttpException(400, 'ID_INVALIDO', 'Falta el ID del comentario.');
        }

        $this->comentarios->reportar($idComentario, $idUsuario, $motivo);

        return Response::ok([], 'Comentario reportado. El administrador lo revisara.');
    }

    public function mios(): string
    {
        $idUsuario = $this->usuarioId();

        return Response::ok(['comentarios' => $this->comentarios->porUsuario($idUsuario)]);
    }
}
