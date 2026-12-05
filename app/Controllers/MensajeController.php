<?php

namespace App\Controllers;

use App\Core\HttpException;
use App\Helpers\Response;
use App\Models\Mensaje;

/**
 * Controlador de mensajeria.
 * No abre conexiones: delega en App\Models\Mensaje.
 */
final class MensajeController
{
    private function usuarioId(): int
    {
        if (session_status() !== PHP_SESSION_ACTIVE) {
            session_start();
        }

        $id = (int) ($_SESSION['usuario_id'] ?? $_SESSION['user_id'] ?? 0);

        if ($id === 0) {
            throw new HttpException(401, 'NO_AUTENTICADO', 'Debes iniciar sesion para usar la mensajeria.');
        }

        return $id;
    }

    public function obtenerConversacion(): string
    {
        $idUsuario = $this->usuarioId();
        $idOtro    = (int) ($_GET['id_destinatario'] ?? $_GET['id_maestro'] ?? 0);

        if ($idOtro <= 0) {
            throw new HttpException(400, 'DESTINATARIO_REQUERIDO', 'Falta el ID del destinatario.');
        }

        $mensajes = (new Mensaje())->conversacion($idUsuario, $idOtro);

        return Response::ok($mensajes);
    }

    public function enviarMensaje(): string
    {
        $idUsuario = $this->usuarioId();

        $body = json_decode(file_get_contents('php://input'), true) ?? [];

        $idDestinatario = (int) ($body['id_destinatario'] ?? $body['id_receptor'] ?? 0);
        $mensaje        = trim((string) ($body['mensaje'] ?? $body['contenido'] ?? ''));
        $idCurso        = (int) ($body['id_curso'] ?? 0);

        if ($idDestinatario <= 0 || $mensaje === '') {
            throw new HttpException(400, 'DATOS_INCOMPLETOS', 'Debes indicar el destinatario y el mensaje.');
        }

        if ($idDestinatario === $idUsuario) {
            throw new HttpException(400, 'DESTINATARIO_INVALIDO', 'No puedes enviarte un mensaje a ti mismo.');
        }

        $modelo = new Mensaje();

        if ($idCurso <= 0) {
            $idCurso = $modelo->primerCursoDeInstructor($idDestinatario) ?? 0;

            if ($idCurso === 0) {
                throw new HttpException(400, 'SIN_CURSO', 'El destinatario no tiene cursos asociados.');
            }
        }

        $modelo->enviar($idUsuario, $idDestinatario, $idCurso, $mensaje);

        return Response::ok([], 'Mensaje enviado correctamente.');
    }
}
