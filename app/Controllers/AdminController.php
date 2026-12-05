<?php

namespace App\Controllers;

use App\Helpers\Response;
use App\Core\HttpException;
use App\Models\Usuario;
use App\Models\Categoria;
use App\Models\Comentario;

final class AdminController
{
    public function usuarios(): string
    {
        $usuarios = (new Usuario())->listar();
        return Response::ok(['usuarios' => $usuarios]);
    }

    public function bloquear(): string
    {
        $body = json_decode(file_get_contents('php://input'), true) ?? [];
        $id = isset($body['usuario_id']) ? (int) $body['usuario_id'] : 0;
        $activo = isset($body['activo']) ? (int) $body['activo'] : 0;

        if ($id === 0) {
            throw new HttpException(400, 'ID_INVALIDO', 'ID de usuario invalido.');
        }

        (new Usuario())->cambiarActivo($id, $activo);

        return Response::ok([], $activo === 1 ? 'Usuario activado.' : 'Usuario desactivado.');
    }

    public function crearCategoria(): string
    {
        $body = json_decode(file_get_contents('php://input'), true) ?? [];
        $nombre = trim($body['nombre'] ?? '');
        $desc = trim($body['descripcion'] ?? '');

        if ($nombre === '') {
            throw new HttpException(400, 'NOMBRE_REQUERIDO', 'El nombre de la categoria es obligatorio.');
        }

        $id = (new Categoria())->crear($nombre, $desc);

        return Response::creado(['categoria_id' => $id], 'Categoria creada.');
    }

    public function editarCategoria(): string
    {
        $body = json_decode(file_get_contents('php://input'), true) ?? [];
        $id = isset($body['categoria_id']) ? (int) $body['categoria_id'] : 0;
        $nombre = trim($body['nombre'] ?? '');
        $desc = trim($body['descripcion'] ?? '');

        if ($id === 0 || $nombre === '') {
            throw new HttpException(400, 'DATOS_INVALIDOS', 'ID y nombre de categoria son obligatorios.');
        }

        (new Categoria())->actualizar($id, $nombre, $desc);

        return Response::ok([], 'Categoria actualizada correctamente.');
    }

    public function eliminarCategoria(): string
    {
        $body = json_decode(file_get_contents('php://input'), true) ?? [];
        $id = isset($body['categoria_id']) ? (int) $body['categoria_id'] : 0;

        if ($id === 0) {
            throw new HttpException(400, 'ID_INVALIDO', 'ID de categoria invalido.');
        }

        (new Categoria())->eliminar($id);

        return Response::ok([], 'Categoria eliminada correctamente.');
    }

    public function eliminarComentario(): string
    {
        $body = json_decode(file_get_contents('php://input'), true) ?? [];
        $comentarioId = isset($body['comentario_id']) ? (int) $body['comentario_id'] : 0;
        $causa = trim($body['causa'] ?? '');

        if ($comentarioId === 0 || $causa === '') {
            throw new HttpException(400, 'DATOS_INVALIDOS', 'El ID del comentario y la causa de eliminacion son obligatorios.');
        }

        // Marca el comentario como eliminado guardando la fecha y la causa (para mostrar la leyenda sustituta)
        (new Comentario())->eliminarConCausa($comentarioId, $causa);

        return Response::ok([], 'Comentario eliminado y causa registrada.');
    }

    public function reporteUsuarios(): string
    {
        $tipo = $_GET['tipo'] ?? 'estudiante'; // Recibe 'instructor' o 'estudiante'

        if (!in_array($tipo, ['instructor', 'estudiante'])) {
            throw new HttpException(400, 'TIPO_INVALIDO', 'Tipo de usuario para reporte no valido.');
        }

        $reporte = (new Usuario())->obtenerReportePorTipo($tipo);

        return Response::ok(['tipo' => $tipo, 'reporte' => $reporte]);
    }
}