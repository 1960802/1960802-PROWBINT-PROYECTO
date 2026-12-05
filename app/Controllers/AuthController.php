<?php

namespace App\Controllers;

use App\Helpers\Response;
use App\Helpers\Validador;
use App\Helpers\Upload;
use App\Core\HttpException;
use App\Models\Usuario;

final class AuthController
{
    public function registro(): string
    {
        if (session_status() !== PHP_SESSION_ACTIVE) {
            session_start();
        }

        // Capturar datos enviados por FormData ($_POST) o por JSON (raw body).
        $input = $_POST;

        if (empty($input)) {
            $json = json_decode(file_get_contents('php://input'), true);
            if (is_array($json)) {
                $input = $json;
            }
        }

        $nombre = trim($input['nombre'] ?? '');
        $apellido = trim($input['apellido'] ?? '');
        $email = trim($input['email'] ?? '');
        $password = $input['password'] ?? '';
        $password_confirmacion = $input['password_confirmacion'] ?? '';
        $fecha_nacimiento = $input['fecha_nacimiento'] ?? '';
        $usuario = trim($input['usuario'] ?? '');

        $datosValidar = [
            'nombre'                => $nombre,
            'apellido'              => $apellido,
            'email'                 => $email,
            'password'              => $password,
            'password_confirmacion' => $password_confirmacion
        ];

        $faltantes = Validador::requerido($datosValidar, ['nombre', 'apellido', 'email', 'password', 'password_confirmacion']);
        if (!empty($faltantes)) {
            throw new HttpException(400, 'CAMPOS_FALTANTES', 'Faltan campos obligatorios.', ['faltantes' => $faltantes]);
        }

        if (!Validador::email($email)) {
            throw new HttpException(400, 'EMAIL_INVALIDO', 'El correo electronico no es valido.');
        }

        $erroresPass = Validador::passwordFuerte($password);
        if (!empty($erroresPass)) {
            throw new HttpException(400, 'PASSWORD_DEBIL', 'La contrasena no cumple con los requisitos.', ['errores' => $erroresPass]);
        }

        if ($password !== $password_confirmacion) {
            throw new HttpException(400, 'PASSWORD_NO_COINCIDE', 'Las contrasenas no coinciden.');
        }

        $rol = 'estudiante';

        $usuarioModel = new Usuario();
        $existe = $usuarioModel->buscarPorEmail($email);

        if ($existe) {
            throw new HttpException(409, 'EMAIL_REGISTRADO', 'Ya existe una cuenta con ese correo electronico.');
        }

        // Procesar la foto de perfil si se adjuntó
        $fotoUrl = null;
        if (isset($_FILES['foto_perfil']) && ($_FILES['foto_perfil']['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_NO_FILE) {
            $subida = Upload::imagen($_FILES['foto_perfil'], 'perfiles');
            $fotoUrl = $subida['url'];
        }

        $passwordHash = password_hash($password, PASSWORD_DEFAULT);
        
        $id = $usuarioModel->crear([
            'nombre'           => $nombre,
            'apellido'         => $apellido,
            'fecha_nacimiento' => $fecha_nacimiento,
            'usuario'          => $usuario,
            'email'            => $email,
            'password_hash'    => $passwordHash,
            'rol'              => $rol,
            'foto_perfil'      => $fotoUrl
        ]);

        $_SESSION['usuario_id']     = $id;
        $_SESSION['usuario_rol']    = $rol;
        $_SESSION['usuario_nombre'] = $nombre . ' ' . $apellido;
        $_SESSION['usuario_email']  = $email;
        if ($fotoUrl) {
            $_SESSION['usuario_foto'] = $fotoUrl;
        }

        $usuario = $usuarioModel->buscarPorId($id);

        return Response::creado([
            'usuario' => $usuario,
        ], 'Registro exitoso como estudiante. Sesion iniciada.');
    }

    public function login(): string
    {
        if (session_status() !== PHP_SESSION_ACTIVE) {
            session_start();
        }

        $body = json_decode(file_get_contents('php://input'), true) ?? [];

        $faltantes = Validador::requerido($body, ['email', 'password']);
        if (!empty($faltantes)) {
            throw new HttpException(400, 'CAMPOS_FALTANTES', 'Ingresa correo y contrasena.', ['faltantes' => $faltantes]);
        }

        $usuarioModel = new Usuario();
        $usuario = $usuarioModel->buscarPorEmail($body['email']);

        if (!$usuario) {
            throw new HttpException(401, 'CREDENCIALES_INVALIDAS', 'Correo o contrasena incorrectos.');
        }

        if ($usuarioModel->estaBloqueado($usuario)) {
            throw new HttpException(423, 'CUENTA_BLOQUEADA', 'Cuenta bloqueada temporalmente por multiples intentos fallidos. Intenta mas tarde.');
        }

        if ((int) $usuario['activo'] !== 1) {
            throw new HttpException(403, 'CUENTA_INACTIVA', 'Tu cuenta ha sido desactivada. Contacta al administrador.');
        }

        if (!password_verify($body['password'], $usuario['password_hash'])) {
            $usuarioModel->registrarIntentoFallido((int) $usuario['id']);

            $actual = $usuarioModel->buscarPorId((int) $usuario['id']);
            $intentos = (int) ($actual['intentos_fallidos'] ?? $usuario['intentos_fallidos'] + 1);

            if ($intentos >= 3) {
                $usuarioModel->bloquearCuenta((int) $usuario['id'], 15);
                throw new HttpException(423, 'CUENTA_BLOQUEADA', 'Demasiados intentos fallidos. La cuenta fue bloqueada por 15 minutos.');
            }

            throw new HttpException(401, 'CREDENCIALES_INVALIDAS', "Correo o contrasena incorrectos. Intento {$intentos}/3.");
        }

        $usuarioModel->resetearIntentos((int) $usuario['id']);

        $_SESSION['usuario_id']     = (int) $usuario['id'];
        $_SESSION['usuario_rol']    = $usuario['rol'];
        $_SESSION['usuario_nombre'] = $usuario['nombre'] . ' ' . $usuario['apellido'];
        $_SESSION['usuario_email']  = $usuario['email'];
        if (!empty($usuario['foto_perfil'])) {
            $_SESSION['usuario_foto'] = $usuario['foto_perfil'];
        }

        return Response::ok([
            'usuario' => [
                'id'          => (int) $usuario['id'],
                'nombre'      => $usuario['nombre'],
                'apellido'    => $usuario['apellido'],
                'email'       => $usuario['email'],
                'rol'         => $usuario['rol'],
                'foto_perfil' => $usuario['foto_perfil'] ?? null,
            ],
        ], 'Inicio de sesion exitoso.');
    }

    public function logout(): string
    {
        if (session_status() !== PHP_SESSION_ACTIVE) {
            session_start();
        }

        $_SESSION = [];

        if (ini_get('session.use_cookies')) {
            $params = session_get_cookie_params();
            setcookie(session_name(), '', time() - 42000,
                $params['path'], $params['domain'],
                $params['secure'], $params['httponly']
            );
        }

        session_destroy();

        return Response::ok([], 'Sesion cerrada.');
    }

    public function yo(): string
    {
        if (session_status() !== PHP_SESSION_ACTIVE) {
            session_start();
        }

        if (empty($_SESSION['usuario_id'])) {
            throw new HttpException(401, 'NO_AUTENTICADO', 'No hay sesion activa.');
        }

        $usuario = (new Usuario())->buscarPorId((int) $_SESSION['usuario_id']);

        if (!$usuario) {
            throw new HttpException(401, 'NO_AUTENTICADO', 'Sesion invalida.');
        }

        return Response::ok(['usuario' => $usuario]);
    }

    public function google(): string
    {
        if (session_status() !== PHP_SESSION_ACTIVE) {
            session_start();
        }

        $body = json_decode(file_get_contents('php://input'), true) ?? [];
        $credential = $body['credential'] ?? '';

        if ($credential === '') {
            throw new HttpException(400, 'CREDENCIAL_FALTANTE', 'Falta el token de Google.');
        }

        $clientId = $_ENV['GOOGLE_CLIENT_ID'] ?? (getenv('GOOGLE_CLIENT_ID') ?: '');
        if ($clientId === 'TU_GOOGLE_CLIENT_ID_AQUI' || $clientId === '') {
            throw new HttpException(500, 'GOOGLE_NO_CONFIGURADO', 'Google Client ID no configurado en .env.');
        }

        $verifyUrl = 'https://oauth2.googleapis.com/tokeninfo?id_token=' . urlencode($credential);
        $ch = curl_init($verifyUrl);
        curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
        curl_setopt($ch, CURLOPT_TIMEOUT, 10);
        curl_setopt($ch, CURLOPT_SSL_VERIFYPEER, true);
        $response = curl_exec($ch);
        $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);

        if ($httpCode !== 200 || $response === false) {
            throw new HttpException(401, 'TOKEN_GOOGLE_INVALIDO', 'Token de Google inválido.');
        }

        $payload = json_decode($response, true);
        if (($payload['aud'] ?? '') !== $clientId) {
            throw new HttpException(401, 'TOKEN_GOOGLE_INVALIDO', 'Token de Google no válido para esta aplicación.');
        }

        if (($payload['email_verified'] ?? 'false') !== 'true') {
            throw new HttpException(401, 'EMAIL_NO_VERIFICADO', 'El correo de Google no está verificado.');
        }

        $email = $payload['email'] ?? '';
        $nombre = $payload['given_name'] ?? ($payload['name'] ?? 'Usuario');
        $apellido = $payload['family_name'] ?? '';

        if ($email === '') {
            throw new HttpException(400, 'EMAIL_FALTANTE', 'No se obtuvo el correo de Google.');
        }

        $usuarioModel = new Usuario();
        $usuario = $usuarioModel->buscarPorEmail($email);

        if (!$usuario) {
            $passwordHash = password_hash(bin2hex(random_bytes(16)), PASSWORD_DEFAULT);
            $id = $usuarioModel->crear([
                'nombre'        => trim($nombre),
                'apellido'      => trim($apellido) !== '' ? trim($apellido) : 'Google',
                'email'         => $email,
                'password_hash' => $passwordHash,
                'rol'           => 'estudiante',
            ]);
            $usuario = $usuarioModel->buscarPorId($id);
        }

        if ((int) ($usuario['activo'] ?? 1) !== 1) {
            throw new HttpException(403, 'CUENTA_INACTIVA', 'Tu cuenta ha sido desactivada. Contacta al administrador.');
        }

        $_SESSION['usuario_id']     = (int) $usuario['id'];
        $_SESSION['usuario_rol']    = $usuario['rol'];
        $_SESSION['usuario_nombre'] = $usuario['nombre'] . ' ' . $usuario['apellido'];
        $_SESSION['usuario_email']  = $usuario['email'];

        return Response::ok([
            'usuario' => [
                'id'          => (int) $usuario['id'],
                'nombre'      => $usuario['nombre'],
                'apellido'    => $usuario['apellido'],
                'email'       => $usuario['email'],
                'rol'         => $usuario['rol'],
                'foto_perfil' => $usuario['foto_perfil'] ?? null,
            ],
        ], 'Inicio de sesion con Google exitoso.');
    }
}