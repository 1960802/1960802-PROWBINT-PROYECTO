<?php

namespace App\Controllers;

use App\Helpers\Response;
use App\Helpers\Upload;
use App\Helpers\Validador;
use App\Core\Config;
use App\Core\HttpException;
use App\Models\Usuario;
use App\Models\Curso;
use App\Models\Comentario;
use App\Models\Compra;

/**
 * Controlador del perfil del usuario autenticado.
 * Las dependencias se reciben por constructor (inyeccion de dependencias).
 */
final class PerfilController
{
    private Usuario $usuarios;
    private Curso $cursos;
    private Comentario $comentarios;
    private Compra $compras;

    public function __construct(Usuario $usuarios, Curso $cursos, Comentario $comentarios, Compra $compras)
    {
        $this->usuarios    = $usuarios;
        $this->cursos      = $cursos;
        $this->comentarios = $comentarios;
        $this->compras     = $compras;
    }

    private function usuarioId(): int
    {
        if (session_status() !== PHP_SESSION_ACTIVE) {
            session_start();
        }

        $id = (int) ($_SESSION['usuario_id'] ?? 0);

        if ($id === 0) {
            throw new HttpException(401, 'NO_AUTENTICADO', 'Se requiere autenticacion.');
        }

        return $id;
    }

    private function normalizarFoto(?array $usuario): array
    {
        if (!empty($usuario['foto_perfil'])) {
            $nombreArchivo = basename(trim($usuario['foto_perfil']));
            $usuario['foto_perfil'] = rtrim(Config::get('uploads.url'), '/') . '/perfiles/' . $nombreArchivo;
        }

        return $usuario;
    }

    public function ver(): string
    {
        $id = $this->usuarioId();
        $usuario = $this->usuarios->buscarPorId($id);

        if (!$usuario) {
            throw new HttpException(404, 'USUARIO_NO_ENCONTRADO', 'Usuario no encontrado.');
        }

        return Response::ok(['usuario' => $this->normalizarFoto($usuario)]);
    }

    public function actualizar(): string
    {
        $id = $this->usuarioId();
        $contentType = $_SERVER['CONTENT_TYPE'] ?? '';
        $input = $_POST;

        if (stripos($contentType, 'application/json') !== false) {
            $body = json_decode(file_get_contents('php://input'), true);
            if (is_array($body)) {
                $input = $body;
            }
        }

        $datos = [];

        foreach (['nombre', 'apellido', 'biografia', 'fecha_nacimiento'] as $campo) {
            if (array_key_exists($campo, $input)) {
                $datos[$campo] = trim((string) $input[$campo]);
            }
        }

        // ------------------------------------------------------------------
        // Correo electronico (validacion de formato y unicidad)
        // ------------------------------------------------------------------
        if (array_key_exists('email', $input) && trim((string) $input['email']) !== '') {
            $email = strtolower(trim((string) $input['email']));

            if (!Validador::email($email)) {
                throw new HttpException(422, 'EMAIL_INVALIDO', 'El correo electronico no tiene un formato valido.');
            }

            $existente = $this->usuarios->buscarPorEmail($email);

            if ($existente && (int) $existente['id'] !== $id) {
                throw new HttpException(409, 'EMAIL_EN_USO', 'Ese correo electronico ya esta registrado por otro usuario.');
            }

            $datos['email'] = $email;
        }

        // ------------------------------------------------------------------
        // Contrasena (opcional al editar; exige confirmacion y fortaleza)
        // ------------------------------------------------------------------
        $password = (string) ($input['password'] ?? '');

        if ($password !== '') {
            $confirmacion = (string) ($input['password_confirmacion'] ?? $input['confirmacion'] ?? '');

            if ($confirmacion === '' && isset($input['password2'])) {
                $confirmacion = (string) $input['password2'];
            }

            if ($password !== $confirmacion) {
                throw new HttpException(422, 'PASSWORD_NO_COINCIDE', 'La contrasena y su confirmacion no coinciden.');
            }

            $errores = Validador::passwordFuerte($password);

            if (!empty($errores)) {
                throw new HttpException(422, 'PASSWORD_DEBIL', implode(' ', $errores));
            }

            $datos['password_hash'] = password_hash($password, PASSWORD_DEFAULT);
        }

        // ------------------------------------------------------------------
        // Fotografia de perfil (solo por FormData)
        // ------------------------------------------------------------------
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

        $this->usuarios->actualizarPerfil($id, $datos);

        if (isset($datos['email'])) {
            $_SESSION['usuario_email'] = $datos['email'];
        }

        return Response::ok(['actualizado' => true], 'Perfil actualizado.');
    }

    /**
     * Cursos y diplomas terminados (solo cursos completados al 100%).
     */
    public function completados(): string
    {
        $id = $this->usuarioId();

        return Response::ok(['cursos' => $this->cursos->completados($id)]);
    }

    /**
     * Cursos a los que el usuario les dio "me gusta".
     */
    public function likes(): string
    {
        $id = $this->usuarioId();

        return Response::ok(['cursos' => $this->cursos->likesUsuario($id)]);
    }

    /**
     * Comentarios que ha dejado el usuario.
     */
    public function comentarios(): string
    {
        $id = $this->usuarioId();

        return Response::ok(['comentarios' => $this->comentarios->porUsuario($id)]);
    }

    /**
     * Resumen completo para pintar Perfil.html en una sola llamada.
     */
    public function resumen(): string
    {
        $id = $this->usuarioId();
        $usuario = $this->usuarios->buscarPorId($id);

        if (!$usuario) {
            throw new HttpException(404, 'USUARIO_NO_ENCONTRADO', 'Usuario no encontrado.');
        }

        return Response::ok([
            'usuario'      => $this->normalizarFoto($usuario),
            'completados'  => $this->cursos->completados($id),
            'likes'        => $this->cursos->likesUsuario($id),
            'comentarios'  => $this->comentarios->porUsuario($id),
            'compras'      => $this->compras->porUsuario($id),
        ]);
    }
}
