<?php

namespace App\Controllers;

use App\Helpers\Response;
use App\Core\HttpException;
use App\Models\Curso;

/**
 * Controlador de cursos / progreso academico.
 * No abre conexiones: delega en App\Models\Curso.
 */
final class CursoController
{
    private function usuarioId(): int
    {
        if (session_status() !== PHP_SESSION_ACTIVE) {
            session_start();
        }

        $id = (int) ($_SESSION['usuario_id'] ?? 0);

        if ($id === 0) {
            throw new HttpException(401, 'NO_AUTENTICADO', 'Debes iniciar sesion para consultar tu kardex.');
        }

        return $id;
    }

    public function guardarProgreso(): string
    {
        $idUsuario = $this->usuarioId();

        $body    = json_decode(file_get_contents('php://input'), true) ?? [];
        $idCurso = (int) ($body['id_curso'] ?? 0);
        $idNivel = (int) ($body['id_nivel'] ?? 0);

        if ($idCurso <= 0 || $idNivel <= 0) {
            throw new HttpException(400, 'DATOS_INCOMPLETOS', 'Debes indicar id_curso e id_nivel.');
        }

        $progreso = (new Curso())->guardarProgreso($idUsuario, $idCurso, $idNivel);

        return Response::ok(
            ['actualizado' => true, 'progreso' => $progreso],
            'Progreso guardado correctamente.'
        );
    }

    public function obtenerKardex(): string
    {
        $idUsuario = $this->usuarioId();
        $kardex    = (new Curso())->kardexPorUsuario($idUsuario);

        return Response::ok(['kardex' => $kardex]);
    }
}
