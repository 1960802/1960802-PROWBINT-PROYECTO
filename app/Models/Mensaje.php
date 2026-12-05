<?php

namespace App\Models;

use App\Core\Database;
use PDO;

/**
 * Modelo de mensajeria entre usuarios.
 * Toda la conexion a la base de datos pasa por App\Core\Database.
 */
final class Mensaje
{
    private PDO $db;

    public function __construct()
    {
        $this->db = Database::connection();
    }

    /**
     * Conversacion completa entre dos usuarios (en ambos sentidos).
     */
    public function conversacion(int $idUsuario, int $idOtro): array
    {
        $stmt = $this->db->prepare(
            'SELECT id, id_remitente, id_destinatario, id_curso, mensaje, fecha_envio
               FROM mensajes
              WHERE (id_remitente = ? AND id_destinatario = ?)
                 OR (id_remitente = ? AND id_destinatario = ?)
              ORDER BY fecha_envio ASC, id ASC'
        );
        $stmt->execute([$idUsuario, $idOtro, $idOtro, $idUsuario]);

        return $stmt->fetchAll();
    }

    /**
     * Primer curso impartido por un instructor (la tabla mensajes exige id_curso).
     */
    public function primerCursoDeInstructor(int $idInstructor): ?int
    {
        $stmt = $this->db->prepare(
            'SELECT id FROM cursos WHERE id_instructor = ? ORDER BY id ASC LIMIT 1'
        );
        $stmt->execute([$idInstructor]);

        $id = $stmt->fetchColumn();

        return $id === false ? null : (int) $id;
    }

    public function enviar(int $idRemitente, int $idDestinatario, int $idCurso, string $mensaje): int
    {
        $stmt = $this->db->prepare(
            'INSERT INTO mensajes (id_remitente, id_destinatario, id_curso, mensaje, fecha_envio)
             VALUES (?, ?, ?, ?, NOW())'
        );
        $stmt->execute([$idRemitente, $idDestinatario, $idCurso, $mensaje]);

        return (int) $this->db->lastInsertId();
    }
}
