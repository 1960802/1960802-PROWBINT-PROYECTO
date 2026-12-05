<?php

namespace App\Controllers;

use App\Core\HttpException;
use App\Helpers\Response;
use App\Helpers\Upload;
use App\Models\Mensaje;

/**
 * Controlador de mensajeria privada (texto e imagenes).
 * Las dependencias se reciben por constructor (inyeccion de dependencias).
 */
final class MensajeController
{
    private Mensaje $mensajes;

    public function __construct(Mensaje $mensajes)
    {
        $this->mensajes = $mensajes;
    }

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

    private function normalizarImagen(?string $imagen): ?string
    {
        if (empty($imagen)) {
            return null;
        }

        if (preg_match('#^https?://#i', $imagen) === 1 || str_starts_with($imagen, '/')) {
            return $imagen;
        }

        return $imagen;
    }

    public function obtenerConversacion(): string
    {
        $idUsuario = $this->usuarioId();
        $idOtro    = (int) ($_GET['id_destinatario'] ?? $_GET['id_maestro'] ?? 0);

        if ($idOtro <= 0) {
            throw new HttpException(400, 'DESTINATARIO_REQUERIDO', 'Falta el ID del destinatario.');
        }

        $mensajes = $this->mensajes->conversacion($idUsuario, $idOtro);

        foreach ($mensajes as &$mensaje) {
            $mensaje['imagen']    = $this->normalizarImagen($mensaje['imagen'] ?? null);
            $mensaje['es_propio'] = (int) $mensaje['id_remitente'] === $idUsuario;
        }
        unset($mensaje);

        return Response::ok($mensajes);
    }

    public function enviarMensaje(): string
    {
        $idUsuario = $this->usuarioId();
        $body      = $this->input();

        $idDestinatario = (int) ($body['id_destinatario'] ?? $body['id_receptor'] ?? 0);
        $mensaje        = trim((string) ($body['mensaje'] ?? $body['contenido'] ?? ''));
        $idCurso        = (int) ($body['id_curso'] ?? 0);

        $archivo = $_FILES['imagen'] ?? $_FILES['adjunto'] ?? null;
        $imagenUrl = null;

        if ($archivo && ($archivo['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_NO_FILE) {
            $subida = Upload::imagen($archivo, 'mensajes');
            $imagenUrl = $subida['url'];
        }

        if ($idDestinatario <= 0 || ($mensaje === '' && $imagenUrl === null)) {
            throw new HttpException(400, 'DATOS_INCOMPLETOS', 'Debes indicar el destinatario y un mensaje o imagen.');
        }

        if ($idDestinatario === $idUsuario) {
            throw new HttpException(400, 'DESTINATARIO_INVALIDO', 'No puedes enviarte un mensaje a ti mismo.');
        }

        if ($idCurso <= 0) {
            $idCurso = $this->mensajes->cursoComun($idUsuario, $idDestinatario);

            if ($idCurso === null || $idCurso <= 0) {
                throw new HttpException(400, 'SIN_CURSO', 'No hay un curso en comun para asociar el mensaje.');
            }
        }

        if ($mensaje === '' && $imagenUrl !== null) {
            $mensaje = '[Imagen]';
        }

        $id = $this->mensajes->enviar($idUsuario, $idDestinatario, $idCurso, $mensaje, $imagenUrl);

        return Response::ok(
            ['mensaje_id' => $id, 'imagen' => $imagenUrl],
            'Mensaje enviado correctamente.'
        );
    }

    public function contactos(): string
    {
        $idUsuario = $this->usuarioId();

        return Response::ok([
            'contactos'  => $this->mensajes->contactos($idUsuario),
            'no_leidos'  => $this->mensajes->noLeidos($idUsuario),
        ]);
    }

    public function marcarLeido(): string
    {
        $idUsuario = $this->usuarioId();
        $body      = $this->input();
        $idOtro    = (int) ($body['id_destinatario'] ?? $body['id_remitente'] ?? 0);

        if ($idOtro <= 0) {
            throw new HttpException(400, 'DESTINATARIO_REQUERIDO', 'Falta el ID del contacto.');
        }

        $this->mensajes->marcarLeidos($idUsuario, $idOtro);

        return Response::ok([], 'Mensajes marcados como leidos.');
    }

    public function noLeidos(): string
    {
        $idUsuario = $this->usuarioId();

        return Response::ok(['no_leidos' => $this->mensajes->noLeidos($idUsuario)]);
    }
}
