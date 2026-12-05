/**
 * WhiteArt - Cliente de la API propia.
 *
 * Consume el backend PHP mediante `fetch` + promesas, sin recargar la pagina.
 * La base automatica funciona tanto en XAMPP
 * (http://localhost/whiteart/PRIMER%20AVANCE/) como en el servidor de pruebas
 * (http://127.0.0.1:8099/) porque usa el archivo `api/index.php` relativo a la
 * pagina actual y la ruta por parametro `?route=`.
 */
const Api = (function () {
  const BASE = window.API_BASE_URL || 'api/index.php?route=';

  class ApiError extends Error {
    constructor(mensaje, status, codigo, detalles) {
      super(mensaje);
      this.name = 'ApiError';
      this.status = status || 0;
      this.codigo = codigo || 'ERROR';
      this.detalles = detalles || null;
    }
  }

  function buildUrl(route, query) {
    let url = BASE + String(route).replace(/^\/+/, '');
    if (query && Object.keys(query).length) {
      const qs = new URLSearchParams();
      Object.keys(query).forEach((k) => {
        const v = query[k];
        if (v !== undefined && v !== null && v !== '') {
          qs.append(k, v);
        }
      });
      const extra = qs.toString();
      if (extra) {
        url += (url.indexOf('?') === -1 ? '?' : '&') + extra;
      }
    }
    return url;
  }

  async function request(route, options) {
    const opts = options || {};
    const config = {
      method: opts.method || 'GET',
      credentials: 'include',
      headers: Object.assign({ Accept: 'application/json' }, opts.headers || {}),
    };

    if (opts.body !== undefined && opts.body !== null) {
      if (opts.body instanceof FormData) {
        config.body = opts.body;
      } else {
        config.headers['Content-Type'] = 'application/json';
        config.body = JSON.stringify(opts.body);
      }
    }

    let res;
    try {
      res = await fetch(buildUrl(route, opts.query), config);
    } catch (e) {
      throw new ApiError('No se pudo conectar con el servidor. Verifica que Apache y MySQL esten activos.', 0, 'RED');
    }

    const texto = await res.text();
    let data = {};
    try {
      data = texto ? JSON.parse(texto) : {};
    } catch (e) {
      throw new ApiError('La respuesta del servidor no es JSON valido.', res.status, 'RESPUESTA_INVALIDA', texto.slice(0, 400));
    }

    if (!res.ok || data.ok === false) {
      throw new ApiError(
        data.mensaje || 'Ocurrio un error al procesar la solicitud.',
        res.status,
        data.codigo || 'ERROR',
        data.detalles || data.traza || null
      );
    }

    return data;
  }

  const get = (route, query) => request(route, { method: 'GET', query });
  const post = (route, body) => request(route, { method: 'POST', body: body || {} });

  return {
    ApiError,
    request,
    get,
    post,

    // Autenticacion
    login: (email, password) => post('auth/login', { email, password }),
    registrar: (formData) => post('auth/registro', formData),
    google: (credential) => post('auth/google', { credential }),
    logout: () => post('auth/logout'),
    yo: () => get('auth/yo'),

    // Perfil
    perfil: () => get('perfil'),
    resumenPerfil: () => get('perfil/resumen'),
    actualizarPerfil: (datos) => post('perfil/actualizar', datos),
    perfilCompletados: () => get('perfil/completados'),
    perfilLikes: () => get('perfil/likes'),
    perfilComentarios: () => get('perfil/comentarios'),

    // Categorias
    categorias: () => get('categorias'),

    // Cursos
    cursos: (filtros) => get('cursos', filtros),
    cursoDetalle: (id) => get('cursos/detalle', { id }),
    niveles: (idCurso) => get('cursos/niveles', { id_curso: idCurso }),
    crearCurso: (datos) => post('cursos/crear', datos),
    actualizarCurso: (datos) => post('cursos/actualizar', datos),
    eliminarCurso: (idCurso) => post('cursos/eliminar', { id_curso: idCurso }),
    crearNivel: (datos) => post('cursos/niveles/crear', datos),
    actualizarNivel: (datos) => post('cursos/niveles/actualizar', datos),
    eliminarNivel: (idCurso, idNivel) => post('cursos/niveles/eliminar', { id_curso: idCurso, id_nivel: idNivel }),
    inscribir: (idCurso) => post('cursos/inscribir', { id_curso: idCurso }),
    completarNivel: (idCurso, idNivel) => post('cursos/completar', { id_curso: idCurso, id_nivel: idNivel }),
    kardex: () => get('cursos/kardex'),
    certificado: (idCurso) => get('cursos/certificado', { id_curso: idCurso }),
    like: (idCurso) => post('cursos/like', { id_curso: idCurso }),
    favoritos: () => get('cursos/favoritos'),

    // Panel del instructor
    instructorDashboard: () => get('instructor/dashboard'),
    instructorKardex: () => get('instructor/kardex'),
    instructorVentas: (vista, desde, hasta) => get('instructor/ventas', { vista, desde, hasta }),

    // Comentarios y calificaciones
    comentarios: (idCurso) => get('comentarios', { id_curso: idCurso }),
    misComentarios: () => get('comentarios/mios'),
    crearComentario: (idCurso, calificacion, comentario) => post('comentarios/crear', {
      id_curso: idCurso,
      calificacion,
      comentario,
    }),
    reportarComentario: (idComentario, motivo) => post('comentarios/reportar', {
      comentario_id: idComentario,
      motivo,
    }),

    // Pagos
    registrarPago: (datos) => post('pagos/registrar', datos),
    misCompras: () => get('pagos/mis'),
    paypalCrearOrden: (idCurso) => post('paypal/crear-orden', { id_curso: idCurso }),
    paypalCapturar: (orderID, idCurso) => post('paypal/capturar', { orderID, id_curso: idCurso }),

    // Mensajeria
    conversacion: (idOtro) => get('mensajes/conversacion', { id_destinatario: idOtro }),
    enviarMensaje: (datos) => post('mensajes/enviar', datos),
    contactos: () => get('mensajes/contactos'),
    marcarLeido: (idOtro) => post('mensajes/marcar-leido', { id_destinatario: idOtro }),
    noLeidos: () => get('mensajes/no-leidos'),

    // Reportes
    reporteKardex: (idEstudiante) => get('reportes/kardex', { id_estudiante: idEstudiante }),
    reporteVentas: (vista, desde, hasta) => get('reportes/ventas-instructor', { vista, desde, hasta }),
    reporteUsuarios: (tipo, q) => get('reportes/usuarios', { tipo, q }),

    // Administrador
    adminUsuarios: () => get('admin/usuarios'),
    adminBloquear: (usuarioId, activo) => post('admin/usuarios/bloquear', { usuario_id: usuarioId, activo }),
    adminCategorias: (incluirInactivas) => get('admin/categorias', { incluir_inactivas: incluirInactivas ? 1 : '' }),
    adminCrearCategoria: (nombre, descripcion) => post('admin/categorias', { nombre, descripcion }),
    adminEditarCategoria: (categoriaId, nombre, descripcion) => post('admin/categorias/actualizar', {
      categoria_id: categoriaId,
      nombre,
      descripcion,
    }),
    adminEliminarCategoria: (categoriaId) => post('admin/categorias/eliminar', { categoria_id: categoriaId }),
    adminComentariosReportados: () => get('admin/comentarios/reportados'),
    adminEliminarComentario: (comentarioId, causa, leyenda) => post('admin/comentarios/eliminar', {
      comentario_id: comentarioId,
      causa,
      leyenda,
    }),
    adminReporteUsuarios: (tipo, q) => get('admin/reporte-usuarios', { tipo, q }),

    // Publicaciones (funcionalidad existente)
    feed: (params) => get('publicaciones/feed', params),
    misPublicaciones: () => get('publicaciones/mis'),
    crearPublicacion: (formData) => post('publicaciones/crear', formData),
    buscarPublicaciones: (params) => get('publicaciones/buscar', params),
  };
})();

window.Api = Api;
