<?php

namespace App\Controllers;

use App\Helpers\Response;
use App\Helpers\Upload;
use App\Core\Config;
use App\Core\HttpException;
use App\Models\Usuario;

final class PerfilController
{
    public function ver(): string
    {
        if (session_status() !== PHP_SESSION_ACTIVE) {
            session_start();
        }

        $id = (int) ($_SESSION['usuario_id'] ?? 0);

        if ($id === 0) {
            throw new HttpException(401, 'NO_AUTENTICADO', 'Se requiere autenticacion.');
        }

        $usuario = (new Usuario())->buscarPorId($id);

        if (!$usuario) {
            throw new HttpException(404, 'USUARIO_NO_ENCONTRADO', 'Usuario no encontrado.');
        }

        // Forzar la ruta absoluta correcta incluyendo public/uploads
        if (!empty($usuario['foto_perfil'])) {
            $nombreArchivo = basename(trim($usuario['foto_perfil']));
            $usuario['foto_perfil'] = rtrim(Config::get('uploads.url'), '/') . '/perfiles/' . $nombreArchivo;
        }

        return Response::ok(['usuario' => $usuario]);
    }

    public function actualizar(): string
    {
        if (session_status() !== PHP_SESSION_ACTIVE) {
            session_start();
        }

        $id = (int) ($_SESSION['usuario_id'] ?? 0);

        if ($id === 0) {
            throw new HttpException(401, 'NO_AUTENTICADO', 'Se requiere autenticacion.');
        }

        $contentType = $_SERVER['CONTENT_TYPE'] ?? '';

        if (stripos($contentType, 'application/json') !== false) {
            $body = json_decode(file_get_contents('php://input'), true) ?? [];
            $datos = [];
            if (array_key_exists('nombre', $body)) $datos['nombre'] = trim($body['nombre']);
            if (array_key_exists('apellido', $body)) $datos['apellido'] = trim($body['apellido']);
            if (array_key_exists('biografia', $body)) $datos['biografia'] = trim($body['biografia']);
            if (array_key_exists('fecha_nacimiento', $body)) $datos['fecha_nacimiento'] = trim($body['fecha_nacimiento']);
            
            (new Usuario())->actualizarPerfil($id, $datos);
            return Response::ok(['actualizado' => true], 'Perfil actualizado.');
        }

        // FormData (recepción de datos y archivos por POST)
        $datos = [];
        if (isset($_POST['nombre'])) $datos['nombre'] = trim($_POST['nombre']);
        if (isset($_POST['apellido'])) $datos['apellido'] = trim($_POST['apellido']);
        if (isset($_POST['biografia'])) $datos['biografia'] = trim($_POST['biografia']);
        if (isset($_POST['fecha_nacimiento'])) $datos['fecha_nacimiento'] = trim($_POST['fecha_nacimiento']);

        // Comprobación de la foto de perfil
        $archivoFoto = $_FILES['foto_perfil'] ?? $_FILES['foto'] ?? null;

        if ($archivoFoto && ($archivoFoto['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_NO_FILE) {
            $subida = Upload::imagen($archivoFoto, 'perfiles');
            
            $urlFoto = $subida['url'] ?? '';
            if ($urlFoto) {
                $nombreArchivo = basename(trim($urlFoto));
                $urlFoto = rtrim(Config::get('uploads.url'), '/') . '/perfiles/' . $nombreArchivo;
            }
            
            $datos['foto_perfil'] = $urlFoto;
            $_SESSION['usuario_foto'] = $urlFoto;
        }

        (new Usuario())->actualizarPerfil($id, $datos);

        return Response::ok(['actualizado' => true], 'Perfil actualizado.');
    }
}