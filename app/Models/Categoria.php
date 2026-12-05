<?php

namespace App\Models;

use App\Core\Database;
use App\Core\HttpException;
use PDO;

final class Categoria
{
    private PDO $db;

    public function __construct()
    {
        $this->db = Database::connection();
    }

    public function todas(bool $incluirInactivas = false): array
    {
        $where = $incluirInactivas ? '1 = 1' : 'activo = 1';
        $sql   = "SELECT * FROM categorias WHERE {$where} ORDER BY nombre ASC";
        $stmt  = $this->db->query($sql);

        return array_map([$this, 'formatear'], $stmt->fetchAll());
    }

    public function buscar(int $id): ?array
    {
        $stmt = $this->db->prepare('SELECT * FROM categorias WHERE id = ? LIMIT 1');
        $stmt->execute([$id]);
        $fila = $stmt->fetch();

        return $fila === false ? null : $fila;
    }

    public function crear(string $nombre, string $descripcion = ''): int
    {
        $nombre = trim($nombre);

        if ($nombre === '') {
            throw new HttpException(400, 'NOMBRE_REQUERIDO', 'El nombre de la categoria es obligatorio.');
        }

        $sql  = "INSERT INTO categorias (nombre, descripcion, activo, fecha_creacion)
                 VALUES (:nombre, :descripcion, 1, NOW())";
        $stmt = $this->db->prepare($sql);
        $stmt->execute([
            ':nombre'      => $nombre,
            ':descripcion' => trim($descripcion),
        ]);

        return (int) $this->db->lastInsertId();
    }

    public function actualizar(int $id, string $nombre, string $descripcion = ''): void
    {
        $nombre = trim($nombre);

        if ($id <= 0 || $nombre === '') {
            throw new HttpException(400, 'DATOS_INVALIDOS', 'ID y nombre de categoria son obligatorios.');
        }

        $sql  = "UPDATE categorias SET nombre = :nombre, descripcion = :descripcion WHERE id = :id";
        $stmt = $this->db->prepare($sql);
        $stmt->execute([
            ':nombre'      => $nombre,
            ':descripcion' => trim($descripcion),
            ':id'          => $id,
        ]);
    }

    public function eliminar(int $id): void
    {
        if ($id <= 0) {
            throw new HttpException(400, 'ID_INVALIDO', 'ID de categoria invalido.');
        }

        // Baja logica: la categoria deja de ofrecerse pero conserva historial.
        $stmt = $this->db->prepare('UPDATE categorias SET activo = 0 WHERE id = ?');
        $stmt->execute([$id]);
    }

    private function formatear(array $fila): array
    {
        $fila['fecha_creacion_fmt'] = empty($fila['fecha_creacion'])
            ? ''
            : date('d/m/Y', strtotime((string) $fila['fecha_creacion']));

        return $fila;
    }
}
