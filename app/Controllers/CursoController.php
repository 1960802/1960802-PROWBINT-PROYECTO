<?php

namespace App\Controllers;

use App\Helpers\Response;
use App\Helpers\Upload;
use App\Core\HttpException;
use App\Models\Curso;

/**
 * Controlador de cursos, niveles, inscripciones, progreso y paneles.
 * Las dependencias se reciben por constructor (inyeccion de dependencias).
 */
final class CursoController
{
    private Curso $cursos;

    public function __construct(Curso $cursos)
    {
        $this->cursos = $cursos;
    }

    // ------------------------------------------------------------------
    // Sesion / permisos
    // ------------------------------------------------------------------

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

    private function usuarioId(): int
    {
        $id = $this->sesion()['id'];

        if ($id === 0) {
            throw new HttpException(401, 'NO_AUTENTICADO', 'Debes iniciar sesion para realizar esta accion.');
        }

        return $id;
    }

    private function exigirRol(array $roles): array
    {
        $sesion = $this->sesion();

        if ($sesion['id'] === 0) {
            throw new HttpException(401, 'NO_AUTENTICADO', 'Debes iniciar sesion.');
        }

        if (!in_array($sesion['rol'], $roles, true)) {
            throw new HttpException(403, 'SIN_PERMISOS', 'No tienes permisos para realizar esta accion.');
        }

        return $sesion;
    }

    private function input(): array
    {
        $input = $_POST;

        if (empty($input)) {
            $json = json_decode(file_get_contents('php://input'), true);
            if (is_array($json)) {
                $input = $json;
            }
        }

        if (isset($input['niveles']) && is_string($input['niveles'])) {
            $decoded = json_decode($input['niveles'], true);
            if (is_array($decoded)) {
                $input['niveles'] = $decoded;
            }
        }

        return $input;
    }

    private function subirImagen(string $campo, string $carpeta): ?string
    {
        $archivo = $_FILES[$campo] ?? null;

        if ($archivo && ($archivo['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_NO_FILE) {
            $subida = Upload::imagen($archivo, $carpeta);

            return $subida['url'];
        }

        return null;
    }

    private function asegurarPropietario(int $idCurso, int $idSesion, string $rol): void
    {
        if ($rol === 'administrador') {
            return;
        }

        if (!$this->cursos->perteneceInstructor($idCurso, $idSesion)) {
            throw new HttpException(403, 'SIN_PERMISOS', 'Solo el instructor propietario puede modificar este curso.');
        }
    }

    // ------------------------------------------------------------------
    // Catalogo
    // ------------------------------------------------------------------

    public function listar(): string
    {
        $filtros = [
            'q'            => $_GET['q'] ?? '',
            'categoria_id' => $_GET['categoria_id'] ?? '',
            'instructor_id' => $_GET['instructor_id'] ?? '',
            'precio_min'   => $_GET['precio_min'] ?? '',
            'precio_max'   => $_GET['precio_max'] ?? '',
            'fecha_desde'  => $_GET['fecha_desde'] ?? '',
            'fecha_hasta'  => $_GET['fecha_hasta'] ?? '',
        ];

        $sesion = $this->sesion();
        if (($sesion['rol'] === 'administrador') && !empty($_GET['incluir_inactivos'])) {
            $filtros['incluir_inactivos'] = true;
        }

        $limite = isset($_GET['limite']) ? (int) $_GET['limite'] : 50;
        $offset = isset($_GET['offset']) ? (int) $_GET['offset'] : 0;

        $cursos = $this->cursos->listar($filtros, $limite, $offset);

        return Response::ok([
            'cursos' => $cursos,
            'filtros' => $filtros,
            'limite' => $limite,
            'offset' => $offset,
        ]);
    }

    public function detalle(array $params = []): string
    {
        $idCurso = (int) ($params['id'] ?? $_GET['id'] ?? $_GET['id_curso'] ?? 0);

        if ($idCurso <= 0) {
            throw new HttpException(400, 'ID_INVALIDO', 'Falta el ID del curso.');
        }

        $curso = $this->cursos->detalle($idCurso);

        if ($curso === null) {
            throw new HttpException(404, 'CURSO_NO_ENCONTRADO', 'El curso no existe.');
        }

        $sesion = $this->sesion();
        $curso['es_favorito'] = $sesion['id'] > 0
            ? $this->cursos->esFavorito($sesion['id'], $idCurso)
            : false;
        $curso['inscrito'] = $sesion['id'] > 0
            ? $this->cursos->inscrito($sesion['id'], $idCurso)
            : false;

        return Response::ok(['curso' => $curso]);
    }

    public function crear(): string
    {
        $sesion = $this->exigirRol(['instructor', 'administrador']);
        $input  = $this->input();

        $idInstructor = $sesion['rol'] === 'administrador'
            ? (int) ($input['id_instructor'] ?? 0)
            : $sesion['id'];

        if ($idInstructor <= 0) {
            throw new HttpException(400, 'INSTRUCTOR_REQUERIDO', 'Debes indicar el instructor del curso.');
        }

        $titulo = trim((string) ($input['titulo'] ?? ''));
        $costo  = (float) ($input['costo_total'] ?? $input['costo'] ?? 0);
        $cat    = (int) ($input['id_categoria'] ?? $input['categoria_id'] ?? 0);

        if ($titulo === '' || $costo <= 0 || $cat <= 0) {
            throw new HttpException(400, 'DATOS_INCOMPLETOS', 'Titulo, categoria y costo son obligatorios.');
        }

        $imagen = $this->subirImagen('imagen', 'cursos');

        $id = $this->cursos->crear([
            'id_instructor' => $idInstructor,
            'id_categoria'  => $cat,
            'titulo'        => $titulo,
            'descripcion'   => (string) ($input['descripcion'] ?? ''),
            'costo_total'   => $costo,
            'num_niveles'   => (int) ($input['num_niveles'] ?? (isset($input['niveles']) ? count($input['niveles']) : 2)),
            'niveles'       => $input['niveles'] ?? [],
            'imagen'        => $imagen,
        ]);

        return Response::creado(['curso_id' => $id, 'curso' => $this->cursos->detalle($id)], 'Curso publicado correctamente.');
    }

    public function actualizar(): string
    {
        $sesion = $this->exigirRol(['instructor', 'administrador']);
        $input  = $this->input();
        $id     = (int) ($input['id_curso'] ?? $input['id'] ?? 0);

        if ($id <= 0) {
            throw new HttpException(400, 'ID_INVALIDO', 'Falta el ID del curso.');
        }

        $this->asegurarPropietario($id, $sesion['id'], $sesion['rol']);

        $datos = [];

        if (array_key_exists('titulo', $input)) {
            $datos['titulo'] = trim((string) $input['titulo']);
        }
        if (array_key_exists('descripcion', $input)) {
            $datos['descripcion'] = (string) $input['descripcion'];
        }
        if (array_key_exists('costo_total', $input) || array_key_exists('costo', $input)) {
            $datos['costo_total'] = (float) ($input['costo_total'] ?? $input['costo']);
        }
        if (array_key_exists('id_categoria', $input) || array_key_exists('categoria_id', $input)) {
            $datos['id_categoria'] = (int) ($input['id_categoria'] ?? $input['categoria_id']);
        }
        if (array_key_exists('num_niveles', $input)) {
            $datos['num_niveles'] = (int) $input['num_niveles'];
        }
        if (array_key_exists('activo', $input)) {
            $datos['activo'] = (int) $input['activo'] === 1 ? 1 : 0;
        }

        $imagen = $this->subirImagen('imagen', 'cursos');
        if ($imagen !== null) {
            $datos['imagen'] = $imagen;
        }

        if (empty($datos)) {
            throw new HttpException(400, 'SIN_CAMBIOS', 'No se recibio ningun campo para actualizar.');
        }

        $this->cursos->actualizar($id, $datos);

        // Actualizacion opcional de los niveles enviados.
        if (!empty($input['niveles']) && is_array($input['niveles'])) {
            $existentes = $this->cursos->niveles($id);

            foreach ($input['niveles'] as $indice => $nivel) {
                if (!is_array($nivel)) {
                    continue;
                }

                if (isset($nivel['id'])) {
                    $this->cursos->actualizarNivel((int) $nivel['id'], $id, $nivel);
                } elseif (isset($existentes[$indice]['id'])) {
                    $this->cursos->actualizarNivel((int) $existentes[$indice]['id'], $id, $nivel);
                }
            }
        }

        return Response::ok(['curso' => $this->cursos->detalle($id)], 'Curso actualizado correctamente.');
    }

    public function eliminar(): string
    {
        $sesion = $this->exigirRol(['instructor', 'administrador']);
        $input  = $this->input();
        $id     = (int) ($input['id_curso'] ?? $input['id'] ?? 0);

        if ($id <= 0) {
            throw new HttpException(400, 'ID_INVALIDO', 'Falta el ID del curso.');
        }

        $this->asegurarPropietario($id, $sesion['id'], $sesion['rol']);
        $this->cursos->eliminarLogico($id);

        return Response::ok(['id_curso' => $id], 'Curso dado de baja logica correctamente.');
    }

    // ------------------------------------------------------------------
    // Niveles / contenido
    // ------------------------------------------------------------------

    public function niveles(): string
    {
        $idCurso = (int) ($_GET['id_curso'] ?? $_GET['id'] ?? 0);

        if ($idCurso <= 0) {
            throw new HttpException(400, 'ID_INVALIDO', 'Falta el ID del curso.');
        }

        return Response::ok(['niveles' => $this->cursos->niveles($idCurso)]);
    }

    public function crearNivel(): string
    {
        $sesion = $this->exigirRol(['instructor', 'administrador']);
        $input  = $this->input();
        $idCurso = (int) ($input['id_curso'] ?? 0);

        if ($idCurso <= 0) {
            throw new HttpException(400, 'ID_INVALIDO', 'Falta el ID del curso.');
        }

        $this->asegurarPropietario($idCurso, $sesion['id'], $sesion['rol']);

        if (isset($input['titulo'])) {
            $input['titulo'] = trim((string) $input['titulo']);
        }

        if (empty($input['titulo'])) {
            throw new HttpException(400, 'TITULO_REQUERIDO', 'El titulo del nivel es obligatorio.');
        }

        $idNivel = $this->cursos->crearNivel($idCurso, $input);

        return Response::creado(['nivel_id' => $idNivel], 'Nivel agregado correctamente.');
    }

    public function actualizarNivel(): string
    {
        $sesion = $this->exigirRol(['instructor', 'administrador']);
        $input  = $this->input();
        $idNivel = (int) ($input['id_nivel'] ?? 0);
        $idCurso = (int) ($input['id_curso'] ?? 0);

        if ($idNivel <= 0 || $idCurso <= 0) {
            throw new HttpException(400, 'DATOS_INCOMPLETOS', 'Faltan el curso y el nivel.');
        }

        $this->asegurarPropietario($idCurso, $sesion['id'], $sesion['rol']);
        $this->cursos->actualizarNivel($idNivel, $idCurso, $input);

        return Response::ok([], 'Nivel actualizado correctamente.');
    }

    public function eliminarNivel(): string
    {
        $sesion = $this->exigirRol(['instructor', 'administrador']);
        $input  = $this->input();
        $idNivel = (int) ($input['id_nivel'] ?? 0);
        $idCurso = (int) ($input['id_curso'] ?? 0);

        if ($idNivel <= 0 || $idCurso <= 0) {
            throw new HttpException(400, 'DATOS_INCOMPLETOS', 'Faltan el curso y el nivel.');
        }

        $this->asegurarPropietario($idCurso, $sesion['id'], $sesion['rol']);
        $this->cursos->eliminarNivel($idNivel, $idCurso);

        return Response::ok([], 'Nivel eliminado correctamente.');
    }

    // ------------------------------------------------------------------
    // Inscripcion, progreso y certificados
    // ------------------------------------------------------------------

    public function inscribir(): string
    {
        $idUsuario = $this->usuarioId();
        $input     = $this->input();
        $idCurso   = (int) ($input['id_curso'] ?? 0);

        if ($idCurso <= 0) {
            throw new HttpException(400, 'ID_INVALIDO', 'Falta el ID del curso.');
        }

        $id = $this->cursos->inscribir($idUsuario, $idCurso);

        return Response::ok(['inscripcion_id' => $id], 'Te has inscrito al curso correctamente.');
    }

    public function guardarProgreso(): string
    {
        $idUsuario = $this->usuarioId();
        $input     = $this->input();
        $idCurso   = (int) ($input['id_curso'] ?? 0);
        $idNivel   = (int) ($input['id_nivel'] ?? 0);

        if ($idCurso <= 0 || $idNivel <= 0) {
            throw new HttpException(400, 'DATOS_INCOMPLETOS', 'Debes indicar id_curso e id_nivel.');
        }

        $progreso = $this->cursos->guardarProgreso($idUsuario, $idCurso, $idNivel);
        $certificado = $progreso >= 100 ? $this->cursos->certificado($idUsuario, $idCurso) : null;

        return Response::ok([
            'actualizado' => true,
            'progreso'    => $progreso,
            'certificado' => $certificado,
        ], $progreso >= 100
            ? 'Curso completado. Certificado generado automaticamente.'
            : 'Progreso guardado correctamente.');
    }

    public function obtenerKardex(): string
    {
        $idUsuario = $this->usuarioId();
        $kardex    = $this->cursos->kardexPorUsuario($idUsuario);

        return Response::ok(['kardex' => $kardex]);
    }

    public function certificado(): string
    {
        $idUsuario = $this->usuarioId();
        $idCurso   = (int) ($_GET['id_curso'] ?? $_GET['id'] ?? 0);

        if ($idCurso <= 0) {
            throw new HttpException(400, 'ID_INVALIDO', 'Falta el ID del curso.');
        }

        $certificado = $this->cursos->certificado($idUsuario, $idCurso);

        if ($certificado === null) {
            throw new HttpException(404, 'SIN_CERTIFICADO', 'Aun no tienes certificado para este curso.');
        }

        return Response::ok(['certificado' => $certificado]);
    }

    // ------------------------------------------------------------------
    // Me gusta
    // ------------------------------------------------------------------

    public function alternarLike(): string
    {
        $idUsuario = $this->usuarioId();
        $input     = $this->input();
        $idCurso   = (int) ($input['id_curso'] ?? 0);

        if ($idCurso <= 0) {
            throw new HttpException(400, 'ID_INVALIDO', 'Falta el ID del curso.');
        }

        if (!$this->cursos->activo($idCurso)) {
            throw new HttpException(404, 'CURSO_NO_ENCONTRADO', 'El curso no existe o esta dado de baja.');
        }

        $activo = $this->cursos->toggleLike($idUsuario, $idCurso);

        return Response::ok(
            ['favorito' => $activo],
            $activo ? 'Curso agregado a tus favoritos.' : 'Curso removido de tus favoritos.'
        );
    }

    public function favoritos(): string
    {
        $idUsuario = $this->usuarioId();

        return Response::ok(['cursos' => $this->cursos->likesUsuario($idUsuario)]);
    }

    // ------------------------------------------------------------------
    // Paneles del instructor
    // ------------------------------------------------------------------

    public function dashboardInstructor(): string
    {
        $sesion = $this->exigirRol(['instructor', 'administrador']);
        $idInstructor = $sesion['rol'] === 'administrador' && !empty($_GET['id_instructor'])
            ? (int) $_GET['id_instructor']
            : $sesion['id'];

        $cursos = $this->cursos->misCursosInstructor($idInstructor);

        $resumen = [
            'total_cursos'    => count($cursos),
            'total_alumnos'   => array_sum(array_map(fn ($c) => (int) $c['total_alumnos'], $cursos)),
            'total_ventas'    => array_sum(array_map(fn ($c) => (int) $c['total_ventas'], $cursos)),
            'ingresos'        => array_sum(array_map(fn ($c) => (float) $c['ingresos'], $cursos)),
        ];
        $resumen['ingresos_fmt'] = '$ ' . number_format($resumen['ingresos'], 2, '.', ',') . ' MXN';

        return Response::ok([
            'instructor_id' => $idInstructor,
            'cursos'        => $cursos,
            'resumen'       => $resumen,
        ]);
    }

    public function kardexInstructor(): string
    {
        $sesion = $this->exigirRol(['instructor', 'administrador']);
        $idInstructor = $sesion['rol'] === 'administrador' && !empty($_GET['id_instructor'])
            ? (int) $_GET['id_instructor']
            : $sesion['id'];

        $filas = $this->cursos->kardexInstructor($idInstructor);

        return Response::ok([
            'id_instructor' => $idInstructor,
            'alumnos'       => $filas,
            'total'         => count($filas),
        ]);
    }

    public function ventasInstructor(): string
    {
        $sesion = $this->exigirRol(['instructor', 'administrador']);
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
            'vista'          => $vista,
            'filas'          => $filas,
            'total_ingresos' => $total,
            'total_fmt'      => '$ ' . number_format($total, 2, '.', ',') . ' MXN',
        ]);
    }
}
