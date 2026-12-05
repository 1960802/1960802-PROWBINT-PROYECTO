<?php

namespace App\Controllers;

use App\Helpers\Response;
use App\Core\HttpException;
use App\Models\Compra;
use App\Models\Curso;
use App\Services\PayPalService;

/**
 * Controlador de pagos con PayPal Orders v2.
 * Al capturar la orden se registra la compra y se inscribe al estudiante.
 */
final class PayPalController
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
            throw new HttpException(401, 'NO_AUTENTICADO', 'Debes iniciar sesion para realizar un pago.');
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

    public function crearOrden(): string
    {
        $idUsuario = $this->usuarioId();
        $body      = $this->input();

        $idCurso = (int) ($body['id_curso'] ?? 0);
        $curso   = $idCurso > 0 ? $this->cursos->detalle($idCurso) : null;

        if ($curso === null) {
            throw new HttpException(400, 'CURSO_REQUERIDO', 'Debes indicar un curso valido para pagar.');
        }

        if ((int) ($curso['activo'] ?? 0) !== 1) {
            throw new HttpException(400, 'CURSO_INACTIVO', 'El curso no esta disponible para compra.');
        }

        // El monto SIEMPRE se toma del curso en la base de datos, no del cliente.
        $monto  = (float) $curso['costo_total'];
        $moneda = 'USD';

        $items = [[
            'name'        => mb_substr((string) $curso['titulo'], 0, 120),
            'unit_amount' => ['currency_code' => $moneda, 'value' => number_format($monto, 2, '.', '')],
            'quantity'    => '1',
        ]];

        $servicio = new PayPalService();
        $orden    = $servicio->crearOrden($items, $monto, $moneda);

        $orderId = (string) ($orden['id'] ?? '');

        if ($orderId === '') {
            throw new HttpException(502, 'PAYPAL_SIN_ORDEN', 'PayPal no devolvio el ID de la orden.');
        }

        // Se registra la intencion de compra. Se completara al capturar.
        if ($this->compras->buscarPorOrder($orderId) === null) {
            $this->compras->registrar([
                'usuario_id'      => $idUsuario,
                'id_curso'        => $idCurso,
                'paypal_order_id' => $orderId,
                'metodo_pago'     => 'paypal',
                'monto'           => $monto,
                'moneda'          => $moneda,
                'estado'          => 'CREATED',
                'datos_respuesta' => ['orden' => $orden],
            ]);
        }

        $orden['id_curso'] = $idCurso;

        return Response::ok($orden, 'Orden de PayPal creada.');
    }

    public function capturarOrden(): string
    {
        $idUsuario = $this->usuarioId();
        $body      = $this->input();

        $ordenId = trim((string) ($body['orderID'] ?? $body['orden_id'] ?? ''));

        if ($ordenId === '') {
            throw new HttpException(400, 'ORDER_ID_REQUERIDO', 'Falta el ID de la orden de PayPal.');
        }

        $servicio = new PayPalService();
        $captura  = $servicio->capturarOrden($ordenId);

        $compra = $this->compras->buscarPorOrder($ordenId);

        // Si la orden se creo por fuera de la API, se intenta recuperar el curso.
        $idCurso = (int) ($body['id_curso'] ?? 0);

        if ($compra === null && $idCurso > 0) {
            $curso = $this->cursos->detalle($idCurso);

            if ($curso !== null) {
                $this->compras->registrar([
                    'usuario_id'      => $idUsuario,
                    'id_curso'        => $idCurso,
                    'paypal_order_id' => $ordenId,
                    'metodo_pago'     => 'paypal',
                    'monto'           => (float) $curso['costo_total'],
                    'moneda'          => 'USD',
                    'estado'          => 'COMPLETED',
                    'datos_respuesta' => $captura,
                ]);
                $compra = $this->compras->buscarPorOrder($ordenId);
            }
        }

        if ($compra === null) {
            throw new HttpException(404, 'COMPRA_NO_ENCONTRADA', 'No se encontro la compra asociada a la orden.');
        }

        if ((int) $compra['usuario_id'] !== $idUsuario) {
            throw new HttpException(403, 'SIN_PERMISOS', 'Esta orden no pertenece a tu cuenta.');
        }

        $this->compras->marcarCompletada($ordenId, $captura);

        $idCurso = (int) $compra['id_curso'];
        $idInscripcion = $this->cursos->inscribir($idUsuario, $idCurso);

        return Response::ok([
            'captura'        => $captura,
            'compra_id'      => (int) $compra['id'],
            'id_curso'       => $idCurso,
            'inscripcion_id' => $idInscripcion,
        ], 'Pago procesado y curso desbloqueado.');
    }
}
