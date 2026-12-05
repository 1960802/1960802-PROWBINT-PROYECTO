<?php

namespace App\Models;

use App\Core\Database;
use PDO;

/**
 * Modelo de mensajeria privada entre usuarios.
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
     * Marca como leidos los mensajes que el otro usuario habia enviado.
     */
    public function conversacion(int $idUsuario, int $idOtro): array
    {
        $stmt = $this->db->prepare(
            'SELECT m.id, m.id_remitente, m.id_destinatario, m.id_curso,
                    m.mensaje, m.imagen, m.leido, m.fecha_envio,
                    CONCAT(u.nombre, \' \', u.apellido) AS remitente,
                    u.foto_perfil AS foto_remitente
               FROM mensajes m
               INNER JOIN usuarios u ON u.id = m.id_remitente
              WHERE (m.id_remitente = ? AND m.id_destinatario = ?)
                 OR (m.id_remitente = ? AND m.id_destinatario = ?)
              ORDER BY m.fecha_envio ASC, m.id ASC'
        );
        $stmt->execute([$idUsuario, $idOtro, $idOtro, $idUsuario]);

        $mensajes = $stmt->fetchAll();

        $this->marcarLeidos($idUsuario, $idOtro);

        return array_map(function (array $m) {
            $m['fecha_envio_fmt'] = empty($m['fecha_envio'])
                ? ''
                : date('d/m/Y H:i', strtotime((string) $m['fecha_envio']));
            $m['es_propio'] = false; // el controlador lo recalcula por sesion

            return $m;
        }, $mensajes);
    }

    /**
     * Contactos con los que el usuario ya ha intercambiado mensajes.
     */
    public function contactos(int $idUsuario): array
    {
        $sql = "SELECT u.id, CONCAT(u.nombre, ' ', u.apellido) AS nombre,
                       u.rol, u.foto_perfil,
                       (SELECT MAX(m2.fecha_envio)
                          FROM mensajes m2
                         WHERE (m2.id_remitente = u.id AND m2.id_destinatario = ?)
                            OR (m2.id_remitente = ? AND m2.id_destinatario = u.id)) AS ultima,
                       (SELECT m3.mensaje
                          FROM mensajes m3
                         WHERE (m3.id_remitente = u.id AND m3.id_destinatario = ?)
                            OR (m3.id_remitente = ? AND m3.id_destinatario = u.id)
                         ORDER BY m3.fecha_envio DESC, m3.id DESC LIMIT 1) AS ultimo_mensaje,
                       (SELECT COUNT(*)
                          FROM mensajes m4
                         WHERE m4.id_remitente = u.id AND m4.id_destinatario = ?
                           AND m4.leido = 0) AS no_leidos
                  FROM usuarios u
                 WHERE u.id IN (
                       SELECT id_destinatario FROM mensajes WHERE id_remitente = ?
                       UNION
                       SELECT id_remitente FROM mensajes WHERE id_destinatario = ?
                 )
                 ORDER BY ultima DESC, u.nombre ASC";
        $stmt = $this->db->prepare($sql);
        $stmt->execute([
            $idUsuario, $idUsuario, $idUsuario, $idUsuario,
            $idUsuario, $idUsuario, $idUsuario,
        ]);

        return array_map(function (array $c) {
            $c['ultima_fmt'] = empty($c['ultima'])
                ? ''
                : date('d/m/Y H:i', strtotime((string) $c['ultima']));

            return $c;
        }, $stmt->fetchAll());
    }

    public function marcarLeidos(int $idUsuario, int $idOtro): void
    {
        $stmt = $this->db->prepare(
            'UPDATE mensajes SET leido = 1
              WHERE id_destinatario = ? AND id_remitente = ? AND leido = 0'
        );
        $stmt->execute([$idUsuario, $idOtro]);
    }

    public function noLeidos(int $idUsuario): int
    {
        $stmt = $this->db->prepare(
            'SELECT COUNT(*) FROM mensajes WHERE id_destinatario = ? AND leido = 0'
        );
        $stmt->execute([$idUsuario]);

        return (int) $stmt->fetchColumn();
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

    /**
     * Curso compartido entre dos usuarios (para asociar el mensaje).
     */
    public function cursoComun(int $idA, int $idB): ?int
    {
        $sql = 'SELECT c.id
                  FROM cursos c
                 WHERE c.id_instructor = ?
                   AND c.id IN (SELECT id_curso FROM inscripciones WHERE id_estudiante = ?)
                 ORDER BY c.id ASC LIMIT 1';
        $stmt = $this->db->prepare($sql);
        $stmt->execute([$idA, $idB]);
        $id = $stmt->fetchColumn();

        if ($id !== false) {
            return (int) $id;
        }

        $stmt->execute([$idB, $idA]);
        $id = $stmt->fetchColumn();

        if ($id !== false) {
            return (int) $id;
        }

        return $this->primerCursoDeInstructor($idA)
            ?? $this->primerCursoDeInstructor($idB);
    }

    public function enviar(int $idRemitente, int $idDestinatario, int $idCurso, string $mensaje, ?string $imagen = null): int
    {
        $stmt = $this->db->prepare(
            'INSERT INTO mensajes (id_remitente, id_destinatario, id_curso, mensaje, imagen, leido, fecha_envio)
             VALUES (?, ?, ?, ?, ?, 0, NOW())'
        );
        $stmt->execute([$idRemitente, $idDestinatario, $idCurso, $mensaje, $imagen]);

        return (int) $this->db->lastInsertId();
    }
}
