<?php

namespace App\Models;

use App\Core\Database;
use App\Core\HttpException;
use PDO;

/**
 * Modelo de cursos, niveles, inscripciones y progreso.
 * Toda la conexion a la base de datos pasa por App\Core\Database.
 */
final class Curso
{
    private PDO $db;

    public function __construct()
    {
        $this->db = Database::connection();
    }

    /**
     * Registra un nivel completado y recalcula el progreso del curso.
     * Devuelve el porcentaje de avance (0-100).
     *
     * Esquema real:
     *  - inscripciones(id, id_estudiante, id_curso, ..., estado enum('completo','incompleto'), progreso, calificacion)
     *  - progreso_niveles(id, id_inscripcion, id_nivel, completado, fecha_completado)
     */
    public function guardarProgreso(int $idUsuario, int $idCurso, int $idNivel): int
    {
        // 1. Validar que el nivel pertenezca al curso indicado.
        $stmt = $this->db->prepare('SELECT id FROM niveles_curso WHERE id = ? AND id_curso = ?');
        $stmt->execute([$idNivel, $idCurso]);

        if ($stmt->fetchColumn() === false) {
            throw new HttpException(404, 'NIVEL_NO_ENCONTRADO', 'El nivel indicado no pertenece al curso.');
        }

        // 2. Obtener o crear la inscripcion del estudiante en el curso.
        $stmt = $this->db->prepare(
            'SELECT id FROM inscripciones WHERE id_estudiante = ? AND id_curso = ?'
        );
        $stmt->execute([$idUsuario, $idCurso]);
        $idInscripcion = $stmt->fetchColumn();

        if ($idInscripcion === false) {
            $stmt = $this->db->prepare(
                'INSERT INTO inscripciones (id_estudiante, id_curso, estado, progreso)
                 VALUES (?, ?, \'incompleto\', 0)'
            );
            $stmt->execute([$idUsuario, $idCurso]);
            $idInscripcion = (int) $this->db->lastInsertId();
        } else {
            $idInscripcion = (int) $idInscripcion;
        }

        // 3. Marcar el nivel como completado (insertar o actualizar).
        $stmt = $this->db->prepare(
            'SELECT id FROM progreso_niveles WHERE id_inscripcion = ? AND id_nivel = ?'
        );
        $stmt->execute([$idInscripcion, $idNivel]);
        $idProgreso = $stmt->fetchColumn();

        if ($idProgreso === false) {
            $stmt = $this->db->prepare(
                'INSERT INTO progreso_niveles (id_inscripcion, id_nivel, completado, fecha_completado)
                 VALUES (?, ?, 1, NOW())'
            );
            $stmt->execute([$idInscripcion, $idNivel]);
        } else {
            $stmt = $this->db->prepare(
                'UPDATE progreso_niveles SET completado = 1, fecha_completado = NOW() WHERE id = ?'
            );
            $stmt->execute([$idProgreso]);
        }

        // 4. Total de niveles del curso y niveles completados por esta inscripcion.
        $stmt = $this->db->prepare('SELECT COUNT(*) FROM niveles_curso WHERE id_curso = ?');
        $stmt->execute([$idCurso]);
        $totalNiveles = max(1, (int) $stmt->fetchColumn());

        $stmt = $this->db->prepare(
            'SELECT COUNT(*)
               FROM progreso_niveles pn
               JOIN niveles_curso nc ON pn.id_nivel = nc.id
              WHERE pn.id_inscripcion = ? AND nc.id_curso = ? AND pn.completado = 1'
        );
        $stmt->execute([$idInscripcion, $idCurso]);
        $completados = (int) $stmt->fetchColumn();

        $porcentaje   = (int) min(100, round(($completados / $totalNiveles) * 100));
        $estado       = $porcentaje >= 100 ? 'completo' : 'incompleto';
        $calificacion = $porcentaje >= 100 ? 10.0 : null;

        // 5. Recalcular nivel actual y guardar el estado de la inscripcion.
        $nivelActual = $porcentaje >= 100 ? $totalNiveles : min($totalNiveles, $completados + 1);

        $stmt = $this->db->prepare(
            'UPDATE inscripciones
                SET progreso = ?, estado = ?, calificacion = ?, nivel_actual = ?, ultimo_acceso = NOW()
              WHERE id = ?'
        );
        $stmt->execute([$porcentaje, $estado, $calificacion, $nivelActual, $idInscripcion]);

        return $porcentaje;
    }

    /**
     * Kardex academico del usuario: cursos, instructor, progreso, estado y calificacion.
     */
    public function kardexPorUsuario(int $idUsuario): array
    {
        $stmt = $this->db->prepare(
            "SELECT c.id AS id_curso,
                    c.titulo AS nombre_curso,
                    c.descripcion,
                    CONCAT(u.nombre, ' ', u.apellido) AS nombre_maestro,
                    COALESCE(i.progreso, 0) AS progreso,
                    CASE
                        WHEN i.id IS NULL THEN 'Sin inscribir'
                        WHEN i.estado = 'completo' THEN 'Terminado'
                        ELSE 'Cursando'
                    END AS estado,
                    i.calificacion
               FROM cursos c
               JOIN usuarios u ON c.id_instructor = u.id
               LEFT JOIN inscripciones i
                      ON c.id = i.id_curso AND i.id_estudiante = ?
              ORDER BY c.id"
        );
        $stmt->execute([$idUsuario]);

        return $stmt->fetchAll();
    }
}
