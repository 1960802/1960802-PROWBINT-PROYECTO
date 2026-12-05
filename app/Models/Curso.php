<?php

namespace App\Models;

use App\Core\Database;
use App\Core\HttpException;
use PDO;

/**
 * Modelo de cursos, niveles, inscripciones, progreso, diplomas y ventas.
 * Toda la conexion a la base de datos pasa por App\Core\Database.
 */
final class Curso
{
    private PDO $db;

    public function __construct()
    {
        $this->db = Database::connection();
    }

    // ------------------------------------------------------------------
    // Catalogo de cursos
    // ------------------------------------------------------------------

    /**
     * Lista cursos activos con instructor, categoria, promedio y conteos.
     * Filtros: q, categoria_id, instructor_id, precio_min, precio_max,
     * incluir_inactivos.
     */
    public function listar(array $filtros = [], int $limite = 50, int $offset = 0): array
    {
        $where  = [];
        $params = [];

        if (empty($filtros['incluir_inactivos'])) {
            $where[] = 'c.activo = 1';
        }

        if (!empty($filtros['q'])) {
            $where[] = "(c.titulo LIKE :q_titulo OR c.descripcion LIKE :q_descripcion
                         OR CONCAT(u.nombre, ' ', u.apellido) LIKE :q_maestro
                         OR cat.nombre LIKE :q_categoria)";
            $texto = '%' . trim((string) $filtros['q']) . '%';
            $params[':q_titulo']     = $texto;
            $params[':q_descripcion'] = $texto;
            $params[':q_maestro']    = $texto;
            $params[':q_categoria']  = $texto;
        }

        if (!empty($filtros['categoria_id'])) {
            $where[] = 'c.id_categoria = :categoria_id';
            $params[':categoria_id'] = (int) $filtros['categoria_id'];
        }

        if (!empty($filtros['instructor_id'])) {
            $where[] = 'c.id_instructor = :instructor_id';
            $params[':instructor_id'] = (int) $filtros['instructor_id'];
        }

        if (isset($filtros['precio_min']) && $filtros['precio_min'] !== '') {
            $where[] = 'c.costo_total >= :precio_min';
            $params[':precio_min'] = (float) $filtros['precio_min'];
        }

        if (isset($filtros['precio_max']) && $filtros['precio_max'] !== '') {
            $where[] = 'c.costo_total <= :precio_max';
            $params[':precio_max'] = (float) $filtros['precio_max'];
        }

        if (!empty($filtros['fecha_desde'])) {
            $where[] = 'c.fecha_creacion >= :fecha_desde';
            $params[':fecha_desde'] = trim((string) $filtros['fecha_desde']) . ' 00:00:00';
        }

        if (!empty($filtros['fecha_hasta'])) {
            $where[] = 'c.fecha_creacion <= :fecha_hasta';
            $params[':fecha_hasta'] = trim((string) $filtros['fecha_hasta']) . ' 23:59:59';
        }

        $sql = "SELECT c.id, c.id_instructor, c.id_categoria, c.titulo, c.descripcion,
                       c.costo_total, c.num_niveles, c.imagen, c.activo, c.fecha_creacion,
                       CONCAT(u.nombre, ' ', u.apellido) AS nombre_maestro,
                       u.foto_perfil AS foto_maestro,
                       cat.nombre AS categoria,
                       ROUND((SELECT AVG(cm.calificacion) FROM comentarios cm
                               WHERE cm.id_curso = c.id AND cm.eliminado = 0), 2) AS calificacion_promedio,
                       (SELECT COUNT(*) FROM comentarios cm
                         WHERE cm.id_curso = c.id AND cm.eliminado = 0) AS total_comentarios,
                       (SELECT COUNT(*) FROM me_gusta mg WHERE mg.id_curso = c.id) AS total_likes,
                       (SELECT COUNT(*) FROM inscripciones ins WHERE ins.id_curso = c.id) AS total_alumnos
                  FROM cursos c
                  INNER JOIN usuarios u ON u.id = c.id_instructor
                  LEFT JOIN categorias cat ON cat.id = c.id_categoria
                 WHERE " . (empty($where) ? '1 = 1' : implode(' AND ', $where)) . "
                 ORDER BY c.fecha_creacion DESC, c.id DESC
                 LIMIT :limite OFFSET :offset";

        $stmt = $this->db->prepare($sql);
        foreach ($params as $clave => $valor) {
            $stmt->bindValue($clave, $valor);
        }
        $stmt->bindValue(':limite', max(1, min(100, $limite)), PDO::PARAM_INT);
        $stmt->bindValue(':offset', max(0, $offset), PDO::PARAM_INT);
        $stmt->execute();

        return array_map(fn (array $c) => $this->formatear($c), $stmt->fetchAll());
    }

    public function detalle(int $idCurso): ?array
    {
        $sql = "SELECT c.*, CONCAT(u.nombre, ' ', u.apellido) AS nombre_maestro,
                       u.foto_perfil AS foto_maestro, u.email AS email_maestro,
                       cat.nombre AS categoria,
                       ROUND((SELECT AVG(cm.calificacion) FROM comentarios cm
                               WHERE cm.id_curso = c.id AND cm.eliminado = 0), 2) AS calificacion_promedio,
                       (SELECT COUNT(*) FROM comentarios cm
                         WHERE cm.id_curso = c.id AND cm.eliminado = 0) AS total_comentarios,
                       (SELECT COUNT(*) FROM me_gusta mg WHERE mg.id_curso = c.id) AS total_likes,
                       (SELECT COUNT(*) FROM inscripciones ins WHERE ins.id_curso = c.id) AS total_alumnos
                  FROM cursos c
                  INNER JOIN usuarios u ON u.id = c.id_instructor
                  LEFT JOIN categorias cat ON cat.id = c.id_categoria
                 WHERE c.id = ? LIMIT 1";
        $stmt = $this->db->prepare($sql);
        $stmt->execute([$idCurso]);
        $curso = $stmt->fetch();

        if ($curso === false) {
            return null;
        }

        $curso = $this->formatear($curso);
        $curso['niveles'] = $this->niveles($idCurso);

        return $curso;
    }

    public function propietario(int $idCurso): ?int
    {
        $stmt = $this->db->prepare('SELECT id_instructor FROM cursos WHERE id = ? LIMIT 1');
        $stmt->execute([$idCurso]);
        $id = $stmt->fetchColumn();

        return $id === false ? null : (int) $id;
    }

    public function perteneceInstructor(int $idCurso, int $idInstructor): bool
    {
        return $this->propietario($idCurso) === $idInstructor;
    }

    public function activo(int $idCurso): bool
    {
        $stmt = $this->db->prepare('SELECT activo FROM cursos WHERE id = ? LIMIT 1');
        $stmt->execute([$idCurso]);
        $activo = $stmt->fetchColumn();

        return $activo !== false && (int) $activo === 1;
    }

    // ------------------------------------------------------------------
    // CRUD de cursos y niveles
    // ------------------------------------------------------------------

    public function crear(array $datos): int
    {
        $numNiveles = max(1, min(20, (int) ($datos['num_niveles'] ?? 1)));
        $niveles    = is_array($datos['niveles'] ?? null) ? $datos['niveles'] : [];

        $this->db->beginTransaction();

        try {
            $sql = "INSERT INTO cursos
                        (id_instructor, id_categoria, titulo, descripcion, costo_total,
                         num_niveles, imagen, activo, fecha_creacion)
                    VALUES (?, ?, ?, ?, ?, ?, ?, 1, NOW())";
            $stmt = $this->db->prepare($sql);
            $stmt->execute([
                (int) $datos['id_instructor'],
                (int) $datos['id_categoria'],
                trim((string) $datos['titulo']),
                trim((string) ($datos['descripcion'] ?? '')),
                (float) $datos['costo_total'],
                $numNiveles,
                $datos['imagen'] ?? null,
            ]);

            $idCurso = (int) $this->db->lastInsertId();

            for ($i = 1; $i <= $numNiveles; $i++) {
                $nivel = is_array($niveles[$i - 1] ?? null) ? $niveles[$i - 1] : [];

                $this->insertarNivel($idCurso, $i, $nivel);
            }

            $this->db->commit();

            return $idCurso;
        } catch (\Throwable $e) {
            $this->db->rollBack();
            throw $e;
        }
    }

    public function actualizar(int $idCurso, array $datos): void
    {
        $campos = [];
        $params = [':id' => $idCurso];

        $mapa = [
            'id_categoria' => ':id_categoria',
            'titulo'       => ':titulo',
            'descripcion'  => ':descripcion',
            'costo_total'  => ':costo_total',
            'imagen'       => ':imagen',
            'activo'       => ':activo',
        ];

        foreach ($mapa as $clave => $marcador) {
            if (array_key_exists($clave, $datos)) {
                $campos[] = "{$clave} = {$marcador}";
                $params[$marcador] = $datos[$clave];
            }
        }

        if (array_key_exists('num_niveles', $datos)) {
            $numNiveles = max(1, min(20, (int) $datos['num_niveles']));
            $campos[] = 'num_niveles = :num_niveles';
            $params[':num_niveles'] = $numNiveles;
        }

        if (!empty($campos)) {
            $stmt = $this->db->prepare('UPDATE cursos SET ' . implode(', ', $campos) . ' WHERE id = :id');
            $stmt->execute($params);
        }

        // Si se aumentaron los niveles, se crean los que falten.
        $stmt = $this->db->prepare('SELECT COUNT(*) FROM niveles_curso WHERE id_curso = ?');
        $stmt->execute([$idCurso]);
        $existentes = (int) $stmt->fetchColumn();

        $stmt = $this->db->prepare('SELECT num_niveles FROM cursos WHERE id = ?');
        $stmt->execute([$idCurso]);
        $numNiveles = max(1, (int) $stmt->fetchColumn());

        for ($i = $existentes + 1; $i <= $numNiveles; $i++) {
            $this->insertarNivel($idCurso, $i, []);
        }
    }

    public function eliminarLogico(int $idCurso): void
    {
        $stmt = $this->db->prepare('UPDATE cursos SET activo = 0 WHERE id = ?');
        $stmt->execute([$idCurso]);
    }

    public function niveles(int $idCurso): array
    {
        $stmt = $this->db->prepare(
            'SELECT * FROM niveles_curso WHERE id_curso = ? ORDER BY numero_nivel ASC, id ASC'
        );
        $stmt->execute([$idCurso]);

        return $stmt->fetchAll();
    }

    public function crearNivel(int $idCurso, array $datos): int
    {
        $stmt = $this->db->prepare('SELECT COALESCE(MAX(numero_nivel), 0) + 1 FROM niveles_curso WHERE id_curso = ?');
        $stmt->execute([$idCurso]);
        $numero = (int) $stmt->fetchColumn();

        $this->insertarNivel($idCurso, $numero, $datos);
        $idNivel = (int) $this->db->lastInsertId();

        $stmt = $this->db->prepare('UPDATE cursos SET num_niveles = (SELECT COUNT(*) FROM niveles_curso WHERE id_curso = ?) WHERE id = ?');
        $stmt->execute([$idCurso, $idCurso]);

        return $idNivel;
    }

    public function actualizarNivel(int $idNivel, int $idCurso, array $datos): void
    {
        $campos = [];
        $params = [':id' => $idNivel, ':id_curso' => $idCurso];

        foreach (['numero_nivel', 'titulo', 'contenido_texto', 'archivo_pdf', 'link_externo', 'imagen', 'video_url'] as $campo) {
            if (array_key_exists($campo, $datos)) {
                $campos[] = "{$campo} = :{$campo}";
                $params[":{$campo}"] = $datos[$campo];
            }
        }

        if (empty($campos)) {
            return;
        }

        $stmt = $this->db->prepare(
            'UPDATE niveles_curso SET ' . implode(', ', $campos) . ' WHERE id = :id AND id_curso = :id_curso'
        );
        $stmt->execute($params);
    }

    public function eliminarNivel(int $idNivel, int $idCurso): void
    {
        $stmt = $this->db->prepare('DELETE FROM niveles_curso WHERE id = ? AND id_curso = ?');
        $stmt->execute([$idNivel, $idCurso]);

        $stmt = $this->db->prepare('UPDATE cursos SET num_niveles = (SELECT COUNT(*) FROM niveles_curso WHERE id_curso = ?) WHERE id = ?');
        $stmt->execute([$idCurso, $idCurso]);
    }

    private function insertarNivel(int $idCurso, int $numero, array $datos): void
    {
        $stmt = $this->db->prepare(
            'INSERT INTO niveles_curso
                (id_curso, numero_nivel, titulo, contenido_texto, archivo_pdf, link_externo, imagen, video_url)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
        );
        $stmt->execute([
            $idCurso,
            $numero,
            trim((string) ($datos['titulo'] ?? "Nivel {$numero}")),
            $datos['contenido_texto'] ?? null,
            $datos['archivo_pdf'] ?? null,
            $datos['link_externo'] ?? null,
            $datos['imagen'] ?? null,
            $datos['video_url'] ?? null,
        ]);
    }

    // ------------------------------------------------------------------
    // Inscripciones y avance
    // ------------------------------------------------------------------

    public function inscribir(int $idEstudiante, int $idCurso): int
    {
        $stmt = $this->db->prepare(
            "INSERT INTO inscripciones
                (id_estudiante, id_curso, estado, progreso, nivel_actual, ultimo_acceso)
             VALUES (?, ?, 'incompleto', 0, 1, NOW())
             ON DUPLICATE KEY UPDATE ultimo_acceso = NOW()"
        );
        $stmt->execute([$idEstudiante, $idCurso]);

        $stmt = $this->db->prepare('SELECT id FROM inscripciones WHERE id_estudiante = ? AND id_curso = ? LIMIT 1');
        $stmt->execute([$idEstudiante, $idCurso]);

        return (int) $stmt->fetchColumn();
    }

    public function inscrito(int $idEstudiante, int $idCurso): bool
    {
        $stmt = $this->db->prepare('SELECT 1 FROM inscripciones WHERE id_estudiante = ? AND id_curso = ? LIMIT 1');
        $stmt->execute([$idEstudiante, $idCurso]);

        return $stmt->fetchColumn() !== false;
    }

    /**
     * Registra un nivel completado y recalcula el progreso del curso.
     * Devuelve el porcentaje de avance (0-100).
     */
    public function guardarProgreso(int $idUsuario, int $idCurso, int $idNivel): int
    {
        $stmt = $this->db->prepare('SELECT id FROM niveles_curso WHERE id = ? AND id_curso = ?');
        $stmt->execute([$idNivel, $idCurso]);

        if ($stmt->fetchColumn() === false) {
            throw new HttpException(404, 'NIVEL_NO_ENCONTRADO', 'El nivel indicado no pertenece al curso.');
        }

        $idInscripcion = $this->inscribir($idUsuario, $idCurso);

        $stmt = $this->db->prepare(
            'SELECT id FROM progreso_niveles WHERE id_inscripcion = ? AND id_nivel = ? LIMIT 1'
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

        $stmt = $this->db->prepare('SELECT COUNT(*) FROM niveles_curso WHERE id_curso = ?');
        $stmt->execute([$idCurso]);
        $totalNiveles = max(1, (int) $stmt->fetchColumn());

        $stmt = $this->db->prepare(
            'SELECT COUNT(*)
               FROM progreso_niveles pn
               INNER JOIN niveles_curso nc ON pn.id_nivel = nc.id
              WHERE pn.id_inscripcion = ? AND nc.id_curso = ? AND pn.completado = 1'
        );
        $stmt->execute([$idInscripcion, $idCurso]);
        $completados = (int) $stmt->fetchColumn();

        $porcentaje   = (int) min(100, round(($completados / $totalNiveles) * 100));
        $estado       = $porcentaje >= 100 ? 'completo' : 'incompleto';
        $calificacion = $porcentaje >= 100 ? 10.0 : null;
        $nivelActual  = $porcentaje >= 100 ? $totalNiveles : min($totalNiveles, $completados + 1);

        $stmt = $this->db->prepare(
            'UPDATE inscripciones
                SET progreso = ?, estado = ?, calificacion = ?, nivel_actual = ?, ultimo_acceso = NOW()
              WHERE id = ?'
        );
        $stmt->execute([$porcentaje, $estado, $calificacion, $nivelActual, $idInscripcion]);

        if ($porcentaje >= 100) {
            $this->generarCertificado($idUsuario, $idCurso);
        }

        return $porcentaje;
    }

    public function generarCertificado(int $idEstudiante, int $idCurso): ?array
    {
        $stmt = $this->db->prepare(
            'SELECT MAX(fecha_completado) FROM progreso_niveles pn
             INNER JOIN inscripciones i ON i.id = pn.id_inscripcion
             WHERE i.id_estudiante = ? AND i.id_curso = ? AND pn.completado = 1'
        );
        $stmt->execute([$idEstudiante, $idCurso]);
        $fecha = $stmt->fetchColumn() ?: date('Y-m-d H:i:s');

        $codigo = 'WA-' . strtoupper(substr(bin2hex(random_bytes(4)), 0, 8))
                . '-' . $idEstudiante . '-' . $idCurso;

        $stmt = $this->db->prepare(
            'INSERT INTO certificados (id_estudiante, id_curso, fecha_terminacion, codigo_certificado)
             VALUES (?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE fecha_terminacion = VALUES(fecha_terminacion)'
        );
        $stmt->execute([$idEstudiante, $idCurso, $fecha, $codigo]);

        return $this->certificado($idEstudiante, $idCurso);
    }

    public function certificado(int $idEstudiante, int $idCurso): ?array
    {
        $sql = "SELECT cert.id, cert.id_estudiante, cert.id_curso, cert.fecha_terminacion,
                       cert.codigo_certificado,
                       c.titulo AS curso, c.descripcion AS curso_descripcion,
                       CONCAT(u.nombre, ' ', u.apellido) AS nombre_maestro,
                       CONCAT(e.nombre, ' ', e.apellido) AS nombre_estudiante,
                       i.calificacion
                  FROM certificados cert
                  INNER JOIN cursos c ON c.id = cert.id_curso
                  INNER JOIN usuarios u ON u.id = c.id_instructor
                  INNER JOIN usuarios e ON e.id = cert.id_estudiante
                  LEFT JOIN inscripciones i
                         ON i.id_estudiante = cert.id_estudiante AND i.id_curso = cert.id_curso
                 WHERE cert.id_estudiante = ? AND cert.id_curso = ?
                 LIMIT 1";
        $stmt = $this->db->prepare($sql);
        $stmt->execute([$idEstudiante, $idCurso]);
        $cert = $stmt->fetch();

        if ($cert === false) {
            return null;
        }

        $cert['fecha_terminacion_fmt'] = $this->fecha($cert['fecha_terminacion']);
        $cert['calificacion_fmt']      = $cert['calificacion'] !== null ? number_format((float) $cert['calificacion'], 1) : '10.0';

        return $cert;
    }

    public function kardexPorUsuario(int $idUsuario): array
    {
        $sql = "SELECT c.id AS id_curso,
                       c.titulo AS nombre_curso,
                       c.descripcion,
                       c.costo_total,
                       CONCAT(u.nombre, ' ', u.apellido) AS nombre_maestro,
                       COALESCE(i.progreso, 0) AS progreso,
                       CASE
                           WHEN i.id IS NULL THEN 'Sin inscribir'
                           WHEN i.estado = 'completo' THEN 'Terminado'
                           ELSE 'Cursando'
                       END AS estado,
                       i.calificacion,
                       i.fecha_inscripcion,
                       COALESCE(cert.fecha_terminacion,
                           (SELECT MAX(pn.fecha_completado)
                              FROM progreso_niveles pn
                             WHERE pn.id_inscripcion = i.id)) AS fecha_terminacion,
                       cert.codigo_certificado,
                       ROUND((SELECT AVG(cm.calificacion) FROM comentarios cm
                               WHERE cm.id_curso = c.id AND cm.eliminado = 0), 2) AS calificacion_promedio
                  FROM cursos c
                  INNER JOIN usuarios u ON c.id_instructor = u.id
                  LEFT JOIN inscripciones i
                         ON c.id = i.id_curso AND i.id_estudiante = ?
                  LEFT JOIN certificados cert
                         ON cert.id_estudiante = i.id_estudiante AND cert.id_curso = c.id
                 WHERE c.activo = 1
                 ORDER BY c.id";
        $stmt = $this->db->prepare($sql);
        $stmt->execute([$idUsuario]);

        $filas = $stmt->fetchAll();

        return array_map(function (array $f) {
            $f['costo_total_fmt']      = $this->moneda($f['costo_total'] ?? 0);
            $f['fecha_inscripcion_fmt'] = $this->fecha($f['fecha_inscripcion'] ?? null);
            $f['fecha_terminacion_fmt'] = $this->fecha($f['fecha_terminacion'] ?? null);

            return $f;
        }, $filas);
    }

    public function completados(int $idEstudiante): array
    {
        $sql = "SELECT c.id AS id_curso, c.titulo AS curso, c.descripcion, c.imagen,
                       c.costo_total,
                       CONCAT(u.nombre, ' ', u.apellido) AS nombre_maestro,
                       i.calificacion, i.fecha_inscripcion,
                       COALESCE(cert.fecha_terminacion,
                           (SELECT MAX(pn.fecha_completado)
                              FROM progreso_niveles pn
                             WHERE pn.id_inscripcion = i.id)) AS fecha_terminacion,
                       cert.codigo_certificado
                  FROM inscripciones i
                  INNER JOIN cursos c ON c.id = i.id_curso
                  INNER JOIN usuarios u ON u.id = c.id_instructor
                  LEFT JOIN certificados cert
                         ON cert.id_estudiante = i.id_estudiante AND cert.id_curso = i.id_curso
                 WHERE i.id_estudiante = ?
                   AND (i.estado = 'completo' OR cert.id IS NOT NULL)
                 ORDER BY fecha_terminacion DESC, c.id DESC";
        $stmt = $this->db->prepare($sql);
        $stmt->execute([$idEstudiante]);

        return array_map(function (array $f) {
            $f['costo_total_fmt']       = $this->moneda($f['costo_total']);
            $f['fecha_terminacion_fmt'] = $this->fecha($f['fecha_terminacion']);

            return $f;
        }, $stmt->fetchAll());
    }

    // ------------------------------------------------------------------
    // Me gusta
    // ------------------------------------------------------------------

    public function toggleLike(int $idUsuario, int $idCurso): bool
    {
        $stmt = $this->db->prepare('SELECT id FROM me_gusta WHERE id_usuario = ? AND id_curso = ? LIMIT 1');
        $stmt->execute([$idUsuario, $idCurso]);
        $id = $stmt->fetchColumn();

        if ($id !== false) {
            $stmt = $this->db->prepare('DELETE FROM me_gusta WHERE id = ?');
            $stmt->execute([$id]);

            return false;
        }

        $stmt = $this->db->prepare('INSERT INTO me_gusta (id_usuario, id_curso, fecha_creacion) VALUES (?, ?, NOW())');
        $stmt->execute([$idUsuario, $idCurso]);

        return true;
    }

    public function likesUsuario(int $idUsuario): array
    {
        $sql = "SELECT c.id, c.titulo, c.descripcion, c.imagen, c.costo_total, c.num_niveles,
                       CONCAT(u.nombre, ' ', u.apellido) AS nombre_maestro,
                       cat.nombre AS categoria, mg.fecha_creacion AS fecha_like,
                       (SELECT COUNT(*) FROM me_gusta mg2 WHERE mg2.id_curso = c.id) AS total_likes
                  FROM me_gusta mg
                  INNER JOIN cursos c ON c.id = mg.id_curso
                  INNER JOIN usuarios u ON u.id = c.id_instructor
                  LEFT JOIN categorias cat ON cat.id = c.id_categoria
                 WHERE mg.id_usuario = ?
                 ORDER BY mg.fecha_creacion DESC";
        $stmt = $this->db->prepare($sql);
        $stmt->execute([$idUsuario]);

        return array_map(function (array $f) {
            $f['costo_total_fmt'] = $this->moneda($f['costo_total']);
            $f['fecha_like_fmt']  = $this->fecha($f['fecha_like']);

            return $f;
        }, $stmt->fetchAll());
    }

    public function esFavorito(int $idUsuario, int $idCurso): bool
    {
        $stmt = $this->db->prepare('SELECT 1 FROM me_gusta WHERE id_usuario = ? AND id_curso = ? LIMIT 1');
        $stmt->execute([$idUsuario, $idCurso]);

        return $stmt->fetchColumn() !== false;
    }

    // ------------------------------------------------------------------
    // Panel y reportes del instructor
    // ------------------------------------------------------------------

    public function misCursosInstructor(int $idInstructor): array
    {
        $sql = "SELECT c.*, cat.nombre AS categoria,
                       CONCAT(u.nombre, ' ', u.apellido) AS nombre_maestro,
                       (SELECT COUNT(*) FROM inscripciones i WHERE i.id_curso = c.id) AS total_alumnos,
                       (SELECT COUNT(*) FROM compras co
                         WHERE co.id_curso = c.id AND co.estado = 'COMPLETED') AS total_ventas,
                       (SELECT COALESCE(SUM(co.monto), 0) FROM compras co
                         WHERE co.id_curso = c.id AND co.estado = 'COMPLETED') AS ingresos,
                       (SELECT COUNT(*) FROM comentarios cm
                         WHERE cm.id_curso = c.id AND cm.eliminado = 0) AS total_comentarios,
                       ROUND((SELECT AVG(cm.calificacion) FROM comentarios cm
                               WHERE cm.id_curso = c.id AND cm.eliminado = 0), 2) AS calificacion_promedio
                  FROM cursos c
                  INNER JOIN usuarios u ON u.id = c.id_instructor
                  LEFT JOIN categorias cat ON cat.id = c.id_categoria
                 WHERE c.id_instructor = ?
                 ORDER BY c.fecha_creacion DESC, c.id DESC";
        $stmt = $this->db->prepare($sql);
        $stmt->execute([$idInstructor]);

        return array_map(function (array $f) {
            $f['costo_total_fmt'] = $this->moneda($f['costo_total']);
            $f['ingresos_fmt']    = $this->moneda($f['ingresos']);
            $f['fecha_creacion_fmt'] = $this->fecha($f['fecha_creacion']);

            return $f;
        }, $stmt->fetchAll());
    }

    public function kardexInstructor(int $idInstructor): array
    {
        $sql = "SELECT c.id AS id_curso, c.titulo AS curso, c.num_niveles,
                       u.id AS id_estudiante,
                       CONCAT(u.nombre, ' ', u.apellido) AS alumno,
                       u.email,
                       i.id AS id_inscripcion, i.progreso, i.estado, i.calificacion,
                       i.fecha_inscripcion,
                       COALESCE(cert.fecha_terminacion,
                           (SELECT MAX(pn.fecha_completado)
                              FROM progreso_niveles pn
                             WHERE pn.id_inscripcion = i.id)) AS fecha_terminacion,
                       cert.codigo_certificado,
                       (SELECT COUNT(*) FROM niveles_curso nc WHERE nc.id_curso = c.id) AS total_niveles,
                       (SELECT COUNT(*) FROM progreso_niveles pn
                         WHERE pn.id_inscripcion = i.id AND pn.completado = 1) AS niveles_completados
                  FROM cursos c
                  INNER JOIN inscripciones i ON i.id_curso = c.id
                  INNER JOIN usuarios u ON u.id = i.id_estudiante
                  LEFT JOIN certificados cert
                         ON cert.id_estudiante = i.id_estudiante AND cert.id_curso = c.id
                 WHERE c.id_instructor = ?
                 ORDER BY c.id ASC, u.nombre ASC";
        $stmt = $this->db->prepare($sql);
        $stmt->execute([$idInstructor]);

        return array_map(function (array $f) {
            $f['fecha_inscripcion_fmt']  = $this->fecha($f['fecha_inscripcion']);
            $f['fecha_terminacion_fmt']  = $this->fecha($f['fecha_terminacion']);
            $f['calificacion_fmt']       = $f['calificacion'] !== null
                ? number_format((float) $f['calificacion'], 1)
                : ($f['progreso'] > 0 ? number_format(((int) $f['progreso']) / 10, 1) : '-');

            return $f;
        }, $stmt->fetchAll());
    }

    /**
     * Ventas del instructor en dos vistas: resumen por curso y detalle de compras.
     */
    public function ventasInstructor(int $idInstructor, string $vista = 'resumen', ?string $desde = null, ?string $hasta = null): array
    {
        $filtroFechas = '';
        $params       = [':id_instructor' => $idInstructor];

        if ($desde) {
            $filtroFechas .= ' AND co.fecha_creacion >= :desde';
            $params[':desde'] = $desde . ' 00:00:00';
        }

        if ($hasta) {
            $filtroFechas .= ' AND co.fecha_creacion <= :hasta';
            $params[':hasta'] = $hasta . ' 23:59:59';
        }

        if ($vista === 'detalle') {
            $sql = "SELECT co.id, co.fecha_creacion, co.metodo_pago, co.monto, co.moneda,
                           co.estado, co.referencia, co.paypal_order_id,
                           u.id AS id_estudiante,
                           CONCAT(u.nombre, ' ', u.apellido) AS alumno,
                           u.email,
                           c.id AS id_curso, c.titulo AS curso
                      FROM compras co
                      INNER JOIN cursos c ON c.id = co.id_curso
                      INNER JOIN usuarios u ON u.id = co.usuario_id
                     WHERE c.id_instructor = :id_instructor
                           {$filtroFechas}
                     ORDER BY co.fecha_creacion DESC, co.id DESC";
            $stmt = $this->db->prepare($sql);
            $stmt->execute($params);

            return array_map(function (array $f) {
                $f['monto_fmt']          = $this->moneda($f['monto']);
                $f['fecha_creacion_fmt'] = $this->fecha($f['fecha_creacion']);

                return $f;
            }, $stmt->fetchAll());
        }

        $sql = "SELECT c.id AS id_curso, c.titulo AS curso, c.costo_total,
                       COUNT(co.id) AS total_compras,
                       COUNT(DISTINCT co.usuario_id) AS total_alumnos,
                       COALESCE(SUM(co.monto), 0) AS total_ingresos
                  FROM cursos c
                  LEFT JOIN compras co
                         ON co.id_curso = c.id
                        AND co.estado = 'COMPLETED'
                        {$filtroFechas}
                 WHERE c.id_instructor = :id_instructor
                 GROUP BY c.id, c.titulo, c.costo_total
                 ORDER BY total_ingresos DESC, c.id ASC";
        $stmt = $this->db->prepare($sql);
        $stmt->execute($params);

        return array_map(function (array $f) {
            $f['costo_total_fmt']  = $this->moneda($f['costo_total']);
            $f['total_ingresos_fmt'] = $this->moneda($f['total_ingresos']);

            return $f;
        }, $stmt->fetchAll());
    }

    // ------------------------------------------------------------------
    // Utilidades de formato
    // ------------------------------------------------------------------

    private function formatear(array $curso): array
    {
        $curso['costo_total_fmt']    = $this->moneda($curso['costo_total'] ?? 0);
        $curso['fecha_creacion_fmt'] = $this->fecha($curso['fecha_creacion'] ?? null);

        return $curso;
    }

    private function moneda($valor): string
    {
        return '$ ' . number_format((float) $valor, 2, '.', ',') . ' MXN';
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
