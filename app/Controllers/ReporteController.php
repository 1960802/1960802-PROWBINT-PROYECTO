<?php

namespace App\Controllers;

use App\Helpers\Response;
use App\Core\HttpException;
use App\Models\Curso;
use App\Models\Usuario;

/**
 * Reportes con filtros y formatos de moneda/fecha.
 *
 *  - Kardex del alumno.
 *  - Ventas del instructor en dos vistas (resumen y detalle).
 *  - Reporte de usuarios del administrador (estudiantes / instructores).
 */
final class ReporteController
{
    private Curso $cursos;
    private Usuario $usuarios;

    public function __construct(Curso $cursos, Usuario $usuarios)
    {
        $this->cursos   = $cursos;
        $this->usuarios = $usuarios;
    }

    private function sesion(): array
    {
        if (session_status() !== PHP_SESSION_ACTIVE) {
            session_start();
        }

        return [
            'id'  => (int) ($_SESSION['usuario_id'] ?? 0),
            'rol' => (string) ($_SESSION['usuario_rol'] ?? ''),
        ];
    }

    private function exigirLogin(): array
    {
        $sesion = $this->sesion();

        if ($sesion['id'] === 0) {
            throw new HttpException(401, 'NO_AUTENTICADO', 'Debes iniciar sesion.');
        }

        return $sesion;
    }

    private function exigirRol(array $roles): array
    {
        $sesion = $this->exigirLogin();

        if (!in_array($sesion['rol'], $roles, true)) {
            throw new HttpException(403, 'SIN_PERMISOS', 'No tienes permisos para este reporte.');
        }

        return $sesion;
    }

    public function kardex(): string
    {
        $sesion = $this->exigirLogin();

        $idEstudiante = $sesion['id'];

        if (!empty($_GET['id_estudiante'])
            && in_array($sesion['rol'], ['administrador', 'instructor'], true)) {
            $idEstudiante = (int) $_GET['id_estudiante'];
        }

        $kardex = $this->cursos->kardexPorUsuario($idEstudiante);

        $completados = 0;
        foreach ($kardex as $fila) {
            if (($fila['estado'] ?? '') === 'Terminado') {
                $completados++;
            }
        }

        $estudiante = $this->usuarios->buscarPorId($idEstudiante);

        return Response::ok([
            'estudiante' => $estudiante,
            'kardex'     => $kardex,
            'resumen'    => [
                'cursos_inscritos'  => count(array_filter($kardex, fn ($f) => ($f['estado'] ?? '') !== 'Sin inscribir')),
                'cursos_terminados' => $completados,
                'total_cursos'      => count($kardex),
            ],
        ]);
    }

    public function ventasInstructor(): string
    {
        $sesion = $this->exigirLogin();

        if (!in_array($sesion['rol'], ['instructor', 'administrador'], true)) {
            throw new HttpException(403, 'SIN_PERMISOS', 'Este reporte es exclusivo de instructores.');
        }

        $idInstructor = $sesion['rol'] === 'administrador' && !empty($_GET['id_instructor'])
            ? (int) $_GET['id_instructor']
            : $sesion['id'];

        $vista = ($_GET['vista'] ?? 'resumen') === 'detalle' ? 'detalle' : 'resumen';
        $desde = $_GET['desde'] ?? null;
        $hasta = $_GET['hasta'] ?? null;

        $filas = $this->cursos->ventasInstructor($idInstructor, $vista, $desde, $hasta);

        $total = 0.0;
        foreach ($filas as $fila) {
            $total += (float) ($fila['total_ingresos'] ?? $fila['monto'] ?? 0);
        }

        return Response::ok([
            'id_instructor'  => $idInstructor,
            'vista'          => $vista,
            'filtros'        => ['desde' => $desde, 'hasta' => $hasta],
            'filas'          => $filas,
            'total_ingresos' => $total,
            'total_fmt'      => '$ ' . number_format($total, 2, '.', ',') . ' MXN',
        ]);
    }

    public function usuarios(): string
    {
        $this->exigirRol(['administrador']);

        $tipo = (string) ($_GET['tipo'] ?? 'estudiante');

        if (!in_array($tipo, ['estudiante', 'instructor'], true)) {
            throw new HttpException(400, 'TIPO_INVALIDO', 'Tipo de usuario no valido.');
        }

        $busqueda = trim((string) ($_GET['q'] ?? ''));
        $reporte  = $this->usuarios->obtenerReportePorTipo($tipo, $busqueda);

        return Response::ok([
            'tipo'     => $tipo,
            'filtros'  => ['q' => $busqueda],
            'reporte'  => $reporte,
            'total'    => count($reporte),
        ]);
    }
}
