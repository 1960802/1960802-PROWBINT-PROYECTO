<?php

namespace App\Models;

use App\Core\Database;
use App\Core\HttpException;
use PDO;

/**
 * Modelo de compras de cursos.
 *
 * La tabla `compras` guarda tanto pagos reales de PayPal como pagos
 * simulados (transferencia / tarjeta). El `paypal_order_id` es obligatorio
 * y unico, por lo que para los metodos simulados se genera una referencia
 * local con prefijo SIM-.
 */
final class Compra
{
    private PDO $db;

    public function __construct()
    {
        $this->db = Database::connection();
    }

    public function registrar(array $datos): int
    {
        $idUsuario = (int) ($datos['usuario_id'] ?? 0);
        $idCurso   = (int) ($datos['id_curso'] ?? 0);
        $metodo    = (string) ($datos['metodo_pago'] ?? 'paypal');
        $monto     = (float) ($datos['monto'] ?? 0);
        $moneda    = (string) ($datos['moneda'] ?? 'USD');

        if ($idUsuario <= 0 || $idCurso <= 0) {
            throw new HttpException(400, 'DATOS_INCOMPLETOS', 'La compra requiere usuario y curso.');
        }

        if ($monto <= 0) {
            throw new HttpException(400, 'MONTO_INVALIDO', 'El monto de la compra debe ser mayor a cero.');
        }

        if (!in_array($metodo, ['paypal', 'transferencia', 'tarjeta'], true)) {
            throw new HttpException(400, 'METODO_INVALIDO', 'Metodo de pago no valido.');
        }

        $orderId = trim((string) ($datos['paypal_order_id'] ?? ''));

        if ($orderId === '') {
            $orderId = 'SIM-' . strtoupper(bin2hex(random_bytes(6)))
                     . '-' . $idUsuario . '-' . $idCurso;
        }

        $estado = (string) ($datos['estado'] ?? 'COMPLETED');

        if (!in_array($estado, ['CREATED', 'COMPLETED', 'CANCELED', 'FAILED'], true)) {
            $estado = 'COMPLETED';
        }

        $respuesta = isset($datos['datos_respuesta'])
            ? json_encode($datos['datos_respuesta'], JSON_UNESCAPED_UNICODE)
            : null;

        $stmt = $this->db->prepare(
            'INSERT INTO compras
                (usuario_id, id_curso, paypal_order_id, metodo_pago, referencia,
                 monto, moneda, estado, datos_respuesta, fecha_creacion)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())'
        );
        $stmt->execute([
            $idUsuario,
            $idCurso,
            $orderId,
            $metodo,
            $datos['referencia'] ?? null,
            $monto,
            $moneda,
            $estado,
            $respuesta,
        ]);

        return (int) $this->db->lastInsertId();
    }

    public function buscarPorOrder(string $orderId): ?array
    {
        $stmt = $this->db->prepare('SELECT * FROM compras WHERE paypal_order_id = ? LIMIT 1');
        $stmt->execute([$orderId]);
        $fila = $stmt->fetch();

        return $fila === false ? null : $fila;
    }

    public function marcarCompletada(string $orderId, ?array $respuesta = null): void
    {
        $stmt = $this->db->prepare(
            'UPDATE compras
                SET estado = \'COMPLETED\', datos_respuesta = ?, fecha_actualizacion = NOW()
              WHERE paypal_order_id = ?'
        );
        $stmt->execute([
            $respuesta === null ? null : json_encode($respuesta, JSON_UNESCAPED_UNICODE),
            $orderId,
        ]);
    }

    public function existeCompra(int $idUsuario, int $idCurso): bool
    {
        $stmt = $this->db->prepare(
            "SELECT 1 FROM compras
              WHERE usuario_id = ? AND id_curso = ? AND estado = 'COMPLETED'
              LIMIT 1"
        );
        $stmt->execute([$idUsuario, $idCurso]);

        return $stmt->fetchColumn() !== false;
    }

    public function porUsuario(int $idUsuario): array
    {
        $sql = "SELECT co.id, co.id_curso, co.paypal_order_id, co.metodo_pago,
                       co.referencia, co.monto, co.moneda, co.estado,
                       co.fecha_creacion,
                       c.titulo AS curso,
                       CONCAT(u.nombre, ' ', u.apellido) AS nombre_maestro
                  FROM compras co
                  INNER JOIN cursos c ON c.id = co.id_curso
                  INNER JOIN usuarios u ON u.id = c.id_instructor
                 WHERE co.usuario_id = ?
                 ORDER BY co.fecha_creacion DESC, co.id DESC";
        $stmt = $this->db->prepare($sql);
        $stmt->execute([$idUsuario]);

        return array_map([$this, 'formatear'], $stmt->fetchAll());
    }

    private function formatear(array $fila): array
    {
        $fila['monto_fmt'] = '$ ' . number_format((float) $fila['monto'], 2, '.', ',')
                           . ' ' . ($fila['moneda'] ?? 'MXN');
        $fila['fecha_creacion_fmt'] = empty($fila['fecha_creacion'])
            ? ''
            : date('d/m/Y', strtotime((string) $fila['fecha_creacion']));

        return $fila;
    }
}
