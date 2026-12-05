<?php

namespace App\Controllers;

use App\Helpers\Response;
use App\Core\HttpException;

final class CursoController
{
    private function getDb()
    {
        $host = 'localhost';
        $dbname = 'whiteart';
        $username = 'root';
        $password = '';
        
        $db = new \PDO("mysql:host=$host;dbname=$dbname;charset=utf8mb4", $username, $password, [
            \PDO::ATTR_ERRMODE => \PDO::ERRMODE_EXCEPTION,
            \PDO::ATTR_DEFAULT_FETCH_MODE => \PDO::FETCH_ASSOC,
        ]);
        return $db;
    }

    public function guardarProgreso(): string
    {
        if (session_status() !== PHP_SESSION_ACTIVE) {
            session_start();
        }

        // Respaldo automático al usuario ID 7 (Angel) si la sesión no está iniciada
        $idUsuario = (int) ($_SESSION['usuario_id'] ?? 7);

        $body = json_decode(file_get_contents('php://input'), true) ?? [];
        $idCurso = (int) ($body['id_curso'] ?? 0);
        $idNivel = (int) ($body['id_nivel'] ?? 0);

        if ($idCurso === 0 || $idNivel === 0) {
            return Response::json(['ok' => false, 'mensaje' => 'Datos incompletos'], 400);
        }

        $db = $this->getDb();

        $stmt = $db->prepare("INSERT IGNORE INTO progreso_niveles (id_usuario, id_nivel) VALUES (?, ?)");
        $stmt->execute([$idUsuario, $idNivel]);

        $stmtTotal = $db->prepare("SELECT COUNT(*) as total FROM niveles_curso WHERE id_curso = ?");
        $stmtTotal->execute([$idCurso]);
        $totalNiveles = $stmtTotal->fetch()['total'] ?? 1;
        if ($totalNiveles == 0) {
            $totalNiveles = 1;
        }

        $stmtCompletados = $db->prepare("
            SELECT COUNT(*) as completados 
            FROM progreso_niveles pn 
            JOIN niveles_curso nc ON pn.id_nivel = nc.id 
            WHERE pn.id_usuario = ? AND nc.id_curso = ?
        ");
        $stmtCompletados->execute([$idUsuario, $idCurso]);
        $completados = $stmtCompletados->fetch()['completados'] ?? 0;

        $porcentaje = min(100, round(($completados / $totalNiveles) * 100));
        $estado = ($porcentaje >= 100) ? 'Terminado' : 'Cursando';
        $calificacion = ($porcentaje >= 100) ? 10.0 : null;

        $stmtCheck = $db->prepare("SELECT id FROM inscripciones WHERE id_estudiante = ? AND id_curso = ?");
        $stmtCheck->execute([$idUsuario, $idCurso]);
        $existe = $stmtCheck->fetch();

        if ($existe) {
            $stmtUpd = $db->prepare("UPDATE inscripciones SET progreso = ?, estado = ?, calificacion = ? WHERE id = ?");
            $stmtUpd->execute([$porcentaje, $estado, $calificacion, $existe['id']]);
        } else {
            $stmtIns = $db->prepare("INSERT INTO inscripciones (id_estudiante, id_curso, progreso, estado, calificacion) VALUES (?, ?, ?, ?, ?)");
            $stmtIns->execute([$idUsuario, $idCurso, $porcentaje, $estado, $calificacion]);
        }

        return Response::ok(['actualizado' => true, 'progreso' => $porcentaje], 'Progreso guardado correctamente.');
    }

    public function obtenerKardex(): string
    {
        if (session_status() !== PHP_SESSION_ACTIVE) {
            session_start();
        }

        // Respaldo automático al usuario ID 7 (Angel) si la sesión no está iniciada
        $idUsuario = (int) ($_SESSION['usuario_id'] ?? 7);

        $db = $this->getDb();

        $stmt = $db->prepare("
            SELECT 
                c.id AS id_curso,
                c.titulo AS nombre_curso,
                c.descripcion,
                CONCAT(u.nombre, ' ', u.apellido) AS nombre_maestro,
                COALESCE(i.progreso, 0) AS progreso,
                COALESCE(i.estado, 'Inscrito') AS estado,
                i.calificacion
            FROM cursos c
            JOIN usuarios u ON c.id_instructor = u.id
            LEFT JOIN inscripciones i ON c.id = i.id_curso AND i.id_estudiante = ?
        ");
        $stmt->execute([$idUsuario]);
        $kardex = $stmt->fetchAll();

        return Response::ok(['kardex' => $kardex]);
    }
}