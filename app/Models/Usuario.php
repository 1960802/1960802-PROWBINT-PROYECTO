<?php

namespace App\Models;

use App\Core\Database;
use PDO;

final class Usuario
{
    private PDO $db;

    public function __construct()
    {
        $this->db = Database::connection();
    }

    public function crear(array $datos): int
    {
        $sql = "INSERT INTO usuarios (nombre, apellido, email, password_hash, rol, fecha_nacimiento, fecha_registro, activo, intentos_fallidos, bloqueado_hasta)
                VALUES (:nombre, :apellido, :email, :password_hash, :rol, :fecha_nacimiento, NOW(), 1, 0, NULL)";
        $stmt = $this->db->prepare($sql);
        $stmt->execute([
            ':nombre'           => $datos['nombre'],
            ':apellido'         => $datos['apellido'],
            ':email'            => strtolower(trim($datos['email'])),
            ':password_hash'    => $datos['password_hash'],
            ':rol'              => $datos['rol'],
            ':fecha_nacimiento' => $datos['fecha_nacimiento'] ?? null,
        ]);

        return (int) $this->db->lastInsertId();
    }

    public function buscarPorEmail(string $email): ?array
    {
        $sql  = "SELECT * FROM usuarios WHERE LOWER(email) = LOWER(:email) LIMIT 1";
        $stmt = $this->db->prepare($sql);
        $stmt->execute([':email' => trim($email)]);
        $res = $stmt->fetch();

        return $res === false ? null : $res;
    }

    public function buscarPorId(int $id): ?array
    {
        $sql  = "SELECT id, nombre, apellido, email, rol, foto_perfil, biografia,
                        fecha_nacimiento, activo, bloqueado_hasta, fecha_registro
                   FROM usuarios WHERE id = :id LIMIT 1";
        $stmt = $this->db->prepare($sql);
        $stmt->execute([':id' => $id]);
        $res = $stmt->fetch();

        return $res === false ? null : $res;
    }

    public function actualizarPerfil(int $id, array $datos): void
    {
        $campos = [];
        $params = [':id' => $id];

        foreach (['nombre', 'apellido', 'email', 'biografia', 'foto_perfil', 'fecha_nacimiento', 'password_hash'] as $campo) {
            if (array_key_exists($campo, $datos)) {
                $campos[] = "{$campo} = :{$campo}";
                $params[":{$campo}"] = $datos[$campo];
            }
        }

        if (empty($campos)) {
            return;
        }

        $sql  = "UPDATE usuarios SET " . implode(', ', $campos) . " WHERE id = :id";
        $stmt = $this->db->prepare($sql);
        $stmt->execute($params);
    }

    public function registrarIntentoFallido(int $id): void
    {
        $sql  = "UPDATE usuarios SET intentos_fallidos = intentos_fallidos + 1 WHERE id = :id";
        $stmt = $this->db->prepare($sql);
        $stmt->execute([':id' => $id]);
    }

    public function bloquearCuenta(int $id, int $minutos = 15): void
    {
        $sql  = "UPDATE usuarios SET bloqueado_hasta = DATE_ADD(NOW(), INTERVAL :minutos MINUTE), intentos_fallidos = 3 WHERE id = :id";
        $stmt = $this->db->prepare($sql);
        $stmt->execute([':id' => $id, ':minutos' => $minutos]);
    }

    public function resetearIntentos(int $id): void
    {
        $sql  = "UPDATE usuarios SET intentos_fallidos = 0, bloqueado_hasta = NULL WHERE id = :id";
        $stmt = $this->db->prepare($sql);
        $stmt->execute([':id' => $id]);
    }

    public function estaBloqueado(array $usuario): bool
    {
        if (empty($usuario['bloqueado_hasta'])) {
            return false;
        }

        $stmt = $this->db->prepare("SELECT NOW() >= :hasta AS vencido");
        $stmt->execute([':hasta' => $usuario['bloqueado_hasta']]);
        $res = $stmt->fetch();

        return $res && $res['vencido'] == 0;
    }

    public function listar(): array
    {
        $sql  = "SELECT id, nombre, apellido, email, rol, foto_perfil, activo,
                        intentos_fallidos, bloqueado_hasta, fecha_registro
                   FROM usuarios ORDER BY fecha_registro DESC";
        $stmt = $this->db->query($sql);

        return array_map([$this, 'formatear'], $stmt->fetchAll());
    }

    public function cambiarActivo(int $id, int $activo): void
    {
        $sql  = "UPDATE usuarios SET activo = :activo WHERE id = :id";
        $stmt = $this->db->prepare($sql);
        $stmt->execute([':activo' => $activo === 1 ? 1 : 0, ':id' => $id]);
    }

    /**
     * Reporte de usuarios para el administrador.
     *
     * estudiante: cursos inscritos, completados, gasto total y promedio.
     * instructor: cursos publicados, alumnos, ventas e ingresos.
     */
    public function obtenerReportePorTipo(string $tipo, string $busqueda = ''): array
    {
        $where  = "u.rol = :rol";
        $params = [':rol' => $tipo];

        if (trim($busqueda) !== '') {
            $where .= " AND (u.nombre LIKE :q_nombre OR u.apellido LIKE :q_apellido OR u.email LIKE :q_email)";
            $texto = '%' . trim($busqueda) . '%';
            $params[':q_nombre']   = $texto;
            $params[':q_apellido'] = $texto;
            $params[':q_email']    = $texto;
        }

        if ($tipo === 'estudiante') {
            $sql = "SELECT u.id, u.nombre, u.apellido, u.email, u.activo, u.fecha_registro,
                           (SELECT COUNT(*) FROM inscripciones i
                             WHERE i.id_estudiante = u.id) AS cursos_inscritos,
                           (SELECT COUNT(*) FROM inscripciones i
                             WHERE i.id_estudiante = u.id AND i.estado = 'completo') AS cursos_completados,
                           (SELECT COALESCE(SUM(co.monto), 0) FROM compras co
                             WHERE co.usuario_id = u.id AND co.estado = 'COMPLETED') AS gasto_total,
                           (SELECT ROUND(AVG(i.calificacion), 2) FROM inscripciones i
                             WHERE i.id_estudiante = u.id AND i.calificacion IS NOT NULL) AS promedio
                      FROM usuarios u
                     WHERE {$where}
                     ORDER BY u.nombre ASC, u.apellido ASC";
            $stmt = $this->db->prepare($sql);
            $stmt->execute($params);

            return array_map(function (array $f) {
                $f['gasto_total_fmt'] = '$ ' . number_format((float) $f['gasto_total'], 2, '.', ',') . ' MXN';
                $f['fecha_registro_fmt'] = $this->fecha($f['fecha_registro']);
                $f['estado'] = ((int) $f['activo'] === 1) ? 'Activo' : 'Bloqueado';

                return $f;
            }, $stmt->fetchAll());
        }

        $sql = "SELECT u.id, u.nombre, u.apellido, u.email, u.activo, u.fecha_registro,
                       (SELECT COUNT(*) FROM cursos c WHERE c.id_instructor = u.id) AS cursos_publicados,
                       (SELECT COUNT(*) FROM inscripciones i
                          INNER JOIN cursos c2 ON c2.id = i.id_curso
                         WHERE c2.id_instructor = u.id) AS total_alumnos,
                       (SELECT COUNT(*) FROM compras co
                          INNER JOIN cursos c3 ON c3.id = co.id_curso
                         WHERE c3.id_instructor = u.id AND co.estado = 'COMPLETED') AS total_ventas,
                       (SELECT COALESCE(SUM(co.monto), 0) FROM compras co
                          INNER JOIN cursos c4 ON c4.id = co.id_curso
                         WHERE c4.id_instructor = u.id AND co.estado = 'COMPLETED') AS ingresos
                  FROM usuarios u
                 WHERE {$where}
                 ORDER BY u.nombre ASC, u.apellido ASC";
        $stmt = $this->db->prepare($sql);
        $stmt->execute($params);

        return array_map(function (array $f) {
            $f['ingresos_fmt'] = '$ ' . number_format((float) $f['ingresos'], 2, '.', ',') . ' MXN';
            $f['fecha_registro_fmt'] = $this->fecha($f['fecha_registro']);
            $f['estado'] = ((int) $f['activo'] === 1) ? 'Activo' : 'Bloqueado';

            return $f;
        }, $stmt->fetchAll());
    }

    private function formatear(array $fila): array
    {
        $fila['fecha_registro_fmt'] = $this->fecha($fila['fecha_registro'] ?? null);
        $fila['estado'] = ((int) ($fila['activo'] ?? 0) === 1) ? 'Activo' : 'Bloqueado';

        return $fila;
    }

    private function fecha(?string $valor): string
    {
        if (empty($valor)) {
            return '';
        }

        $ts = strtotime($valor);

        return $ts ? date('d/m/Y', $ts) : '';
    }
}
