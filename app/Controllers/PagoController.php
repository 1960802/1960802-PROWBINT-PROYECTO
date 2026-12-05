<?php

namespace App\Controllers;

use App\Helpers\Response;
use App\Core\HttpException;
use App\Models\Compra;
use App\Models\Curso;

/**
 * Controlador de pagos simulados (transferencia / tarjeta) y consulta de compras.
 * PayPal se procesa en PayPalController; aqui se cubren las otras dos formas
 * de pago exigidas y se registra la compra en la misma tabla.
 */
final class PagoController
{
    private Compra $compras;
    private Curso $cursos;

    public function __construct(Compra $compras, Curso $cursos)
    {
        $this->compras = $compras;
        $this->cursos  = $cursos;
    }

    private function usuarioId(): int
    {
        if (session_status() !== PHP_SESSION_ACTIVE) {
            session_start();
        }

        $id = (int) ($_SESSION['usuario_id'] ?? 0);

        if ($id === 0) {
            throw new HttpException(401, 'NO_AUTENTICADO', 'Debes iniciar sesion para pagar un curso.');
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

    /**
     * Registra una compra con las formas de pago simuladas.
     */
    public function registrar(): string
    {
        $idUsuario = $this->usuarioId();
        $input     = $this->input();

        $idCurso   = (int) ($input['id_curso'] ?? 0);
        $metodo    = (string) ($input['metodo_pago'] ?? 'transferencia');
        $referencia = trim((string) ($input['referencia'] ?? ''));

        if ($idCurso <= 0) {
            throw new HttpException(400, 'ID_INVALIDO', 'Falta el ID del curso.');
        }

        if (!in_array($metodo, ['transferencia', 'tarjeta'], true)) {
            throw new HttpException(400, 'METODO_INVALIDO', 'Usa transferencia o tarjeta en este endpoint.');
        }

        $curso = $this->cursos->detalle($idCurso);

        if ($curso === null || (int) ($curso['activo'] ?? 0) !== 1) {
            throw new HttpException(404, 'CURSO_NO_ENCONTRADO', 'El curso no existe o esta dado de baja.');
        }

        if ($metodo === 'tarjeta' && $referencia === '') {
            throw new HttpException(400, 'REFERENCIA_REQUERIDA', 'Captura los datos de la tarjeta (referencia).');
        }

        if ($this->compras->existeCompra($idUsuario, $idCurso)) {
            $idInscripcion = $this->cursos->inscribir($idUsuario, $idCurso);

            return Response::ok([
                'compra'         => null,
                'inscripcion_id' => $idInscripcion,
                'ya_comprado'    => true,
            ], 'Ya cuentas con este curso; tu inscripcion sigue activa.');
        }

        $idCompra = $this->compras->registrar([
            'usuario_id'    => $idUsuario,
            'id_curso'      => $idCurso,
            'metodo_pago'   => $metodo,
            'referencia'    => $referencia !== '' ? $referencia : null,
            'monto'         => (float) $curso['costo_total'],
            'moneda'        => 'MXN',
            'estado'        => 'COMPLETED',
            'datos_respuesta' => [
                'modo'    => 'simulado',
                'metodo'  => $metodo,
                'mensaje' => 'Pago aprobado en modo demostracion.',
            ],
        ]);

        $idInscripcion = $this->cursos->inscribir($idUsuario, $idCurso);

        return Response::creado([
            'compra_id'      => $idCompra,
            'inscripcion_id' => $idInscripcion,
            'curso'          => $curso['titulo'],
            'monto_fmt'      => $curso['costo_total_fmt'],
        ], 'Pago registrado y curso desbloqueado. Inscripcion creada.');
    }

    public function misCompras(): string
    {
        $idUsuario = $this->usuarioId();

        return Response::ok(['compras' => $this->compras->porUsuario($idUsuario)]);
    }
}
