<?php

namespace App\Models;

use App\Core\Database;
use App\Core\HttpException;
use PDO;

/**
 * Modelo de comentarios / opiniones y calificaciones de cursos.
 *
 * Reglas de negocio:
 *  - Un comentario solo puede reportarse una vez.
 *  - Un comentario reportado se conserva para revision del administrador.
 *  - Cuando el administrador lo elimina se guarda la causa y una leyenda
 *    sustituta; el texto original deja de mostrarse en el portal.
 */
final class Comentario
{
    private PDO $db;

    public function __construct()
    {
        $this->db = Database::connection();
    }

    public function crear(int $idCurso, int $idUsuario, int $calificacion, string $comentario): int
    {
        $calificacion = max(1, min(5, $calificacion));
        $comentario   = trim($comentario);

        if ($comentario === '') {
            throw new HttpException(400, 'COMENTARIO_VACIO', 'El comentario no puede estar vacio.');
        }

        $stmt = $this->db->prepare(
            'INSERT INTO comentarios (id_curso, id_usuario, calificacion, comentario, fecha_creacion, eliminado)
             VALUES (?, ?, ?, ?, NOW(), 0)'
        );
        $stmt->execute([$idCurso, $idUsuario, $calificacion, $comentario]);

        return (int) $this->db->lastInsertId();
    }

    public function buscar(int $id): ?array
    {
        $stmt = $this->db->prepare('SELECT * FROM comentarios WHERE id = ? LIMIT 1');
        $stmt->execute([$id]);
        $fila = $stmt->fetch();

        return $fila === false ? null : $fila;
    }

    /**
     * Comentarios de un curso. Los eliminados se devuelven con la leyenda
     * sustituta en lugar del texto original.
     */
    public function porCurso(int $idCurso): array
    {
        $sql = "SELECT cm.id, cm.id_curso, cm.id_usuario, cm.calificacion,
                       cm.fecha_creacion, cm.eliminado, cm.reportado,
                       cm.causa_eliminacion, cm.leyenda_sustituta,
                       CASE WHEN cm.eliminado = 1
                            THEN COALESCE(cm.leyenda_sustituta,
                                          'Comentario eliminado por el administrador.')
                            ELSE cm.comentario END AS comentario,
                       CONCAT(u.nombre, ' ', u.apellido) AS autor,
                       u.foto_perfil AS foto_autor,
                       u.rol AS rol_autor
                  FROM comentarios cm
                  INNER JOIN usuarios u ON u.id = cm.id_usuario
                 WHERE cm.id_curso = ?
                 ORDER BY cm.eliminado ASC, cm.fecha_creacion DESC, cm.id DESC";
        $stmt = $this->db->prepare($sql);
        $stmt->execute([$idCurso]);

        return array_map([$this, 'formatear'], $stmt->fetchAll());
    }

    /**
     * Comentarios que ha dejado un usuario (para la pestana de su perfil).
     */
    public function porUsuario(int $idUsuario): array
    {
        $sql = "SELECT cm.id, cm.id_curso, cm.calificacion, cm.fecha_creacion,
                       cm.eliminado, cm.leyenda_sustituta,
                       CASE WHEN cm.eliminado = 1
                            THEN COALESCE(cm.leyenda_sustituta,
                                          'Comentario eliminado por el administrador.')
                            ELSE cm.comentario END AS comentario,
                       c.titulo AS curso,
                       CONCAT(u.nombre, ' ', u.apellido) AS maestro
                  FROM comentarios cm
                  INNER JOIN cursos c ON c.id = cm.id_curso
                  INNER JOIN usuarios u ON u.id = c.id_instructor
                 WHERE cm.id_usuario = ?
                 ORDER BY cm.fecha_creacion DESC, cm.id DESC";
        $stmt = $this->db->prepare($sql);
        $stmt->execute([$idUsuario]);

        return array_map([$this, 'formatear'], $stmt->fetchAll());
    }

    public function promedio(int $idCurso): float
    {
        $stmt = $this->db->prepare(
            'SELECT ROUND(AVG(calificacion), 2) FROM comentarios WHERE id_curso = ? AND eliminado = 0'
        );
        $stmt->execute([$idCurso]);
        $promedio = $stmt->fetchColumn();

        return $promedio === false || $promedio === null ? 0.0 : (float) $promedio;
    }

    /**
     * Marca un comentario como reportado por un usuario.
     */
    public function reportar(int $idComentario, int $idUsuario, string $motivo): void
    {
        $motivo = trim($motivo);

        if ($motivo === '') {
            throw new HttpException(400, 'MOTIVO_REQUERIDO', 'Debes indicar el motivo del reporte.');
        }

        $comentario = $this->buscar($idComentario);

        if ($comentario === null) {
            throw new HttpException(404, 'COMENTARIO_NO_ENCONTRADO', 'El comentario no existe.');
        }

        if ((int) $comentario['reportado'] === 1) {
            throw new HttpException(409, 'YA_REPORTADO', 'Ese comentario ya fue reportado.');
        }

        $stmt = $this->db->prepare(
            'UPDATE comentarios
                SET reportado = 1, motivo_reporte = ?, reportado_por = ?, fecha_reporte = NOW()
              WHERE id = ?'
        );
        $stmt->execute([$motivo, $idUsuario, $idComentario]);
    }

    /**
     * Comentarios reportados que el administrador debe moderar.
     */
    public function reportados(): array
    {
        $sql = "SELECT cm.id, cm.id_curso, cm.id_usuario, cm.calificacion,
                       cm.comentario, cm.fecha_creacion, cm.eliminado,
                       cm.motivo_reporte, cm.fecha_reporte,
                       cm.causa_eliminacion, cm.leyenda_sustituta,
                       CONCAT(autor.nombre, ' ', autor.apellido) AS autor,
                       CONCAT(repo.nombre, ' ', repo.apellido) AS reportado_por_nombre,
                       c.titulo AS curso
                  FROM comentarios cm
                  INNER JOIN usuarios autor ON autor.id = cm.id_usuario
                  INNER JOIN cursos c ON c.id = cm.id_curso
                  LEFT JOIN usuarios repo ON repo.id = cm.reportado_por
                 WHERE cm.reportado = 1
                 ORDER BY cm.eliminado ASC, cm.fecha_reporte DESC, cm.id DESC";
        $stmt = $this->db->query($sql);

        return array_map([$this, 'formatear'], $stmt->fetchAll());
    }

    /**
     * Eliminacion logica con causa obligatoria y leyenda sustituta.
     */
    public function eliminarConCausa(int $idComentario, int $idAdmin, string $causa, string $leyenda = ''): void
    {
        $causa   = trim($causa);
        $leyenda = trim($leyenda);

        if ($causa === '') {
            throw new HttpException(400, 'CAUSA_REQUERIDA', 'La causa de eliminacion es obligatoria.');
        }

        if ($leyenda === '') {
            $leyenda = 'Comentario eliminado por el administrador.';
        }

        $comentario = $this->buscar($idComentario);

        if ($comentario === null) {
            throw new HttpException(404, 'COMENTARIO_NO_ENCONTRADO', 'El comentario no existe.');
        }

        $stmt = $this->db->prepare(
            'UPDATE comentarios
                SET eliminado = 1, causa_eliminacion = ?, leyenda_sustituta = ?,
                    eliminado_por = ?, fecha_eliminacion = NOW()
              WHERE id = ?'
        );
        $stmt->execute([$causa, $leyenda, $idAdmin, $idComentario]);
    }

    private function formatear(array $fila): array
    {
        $fila['fecha_creacion_fmt'] = empty($fila['fecha_creacion'])
            ? ''
            : date('d/m/Y', strtotime((string) $fila['fecha_creacion']));

        if (!empty($fila['fecha_reporte'])) {
            $fila['fecha_reporte_fmt'] = date('d/m/Y', strtotime((string) $fila['fecha_reporte']));
        }

        return $fila;
    }
}
