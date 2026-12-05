/* =====================================================================
 * WhiteArt - Portal (frontend del segundo avance)
 *
 * Un solo archivo para todas las paginas:
 *  - Guardia de sesion y de rol contra la API.
 *  - Avisos de exito / error y dialogos de confirmacion.
 *  - Render dinamico del contenido de <main> con datos reales.
 *  - Acciones (CRUD de cursos, niveles, categorias, pagos, mensajes...).
 *
 * Depende de api-client.js (objeto global Api).
 * ===================================================================== */
(function () {
  'use strict';

  var S = {
    page: '',
    user: null,
    curso: null,
    cursoId: 0,
    cats: [],
    cursos: [],
    contactos: [],
    activo: null,
    vista: 'resumen',
    nivelActual: 0
  };

  var CURSO_DETALLE = {
    1: 'detalleCursoValeria.html',
    2: 'detalleCurso.html',
    3: 'detalleCursoXimena.html',
    4: 'detalleCursoDamian.html',
    5: 'detalleCursoSofia.html'
  };

  var REPRO = {
    1: ['reproducirCursoIlustracion1.html', 'reproducirCursoIlustracion2.html'],
    2: ['reproducirCurso.html', 'reproducirCurso3D.html'],
    3: ['reproducirCursoFoto1.html', 'reproducirCursoFoto2.html'],
    4: ['reproducirCursoPoesia1.html', 'reproducirCursoPoesia2.html'],
    5: ['reproducirCursoPintura1.html', 'reproducirCursoPintura2.html']
  };

  var DEFAULT_CURSO = {
    'detallecurso.html': 2,
    'detallecursoximena.html': 3,
    'detallecursodamian.html': 4,
    'detallecursosofia.html': 5,
    'detallecursovaleria.html': 1,
    'detallecursoinstructor.html': 0
  };

  // ==================================================================
  // Utilidades
  // ==================================================================

  function q(sel, root) { return (root || document).querySelector(sel); }
  function qa(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function esc(v) {
    if (v === null || v === undefined) return '';
    return String(v)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function val(v, alt) {
    return (v === null || v === undefined || v === '') ? (alt === undefined ? '-' : alt) : v;
  }

  function money(v) {
    if (v === null || v === undefined || v === '') return '-';
    if (typeof v === 'string' && /MXN|USD|\$/.test(v)) return v;
    var n = Number(v);
    if (isNaN(n)) return esc(v);
    return '$ ' + n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + ' MXN';
  }

  function fecha(v) {
    if (!v) return '-';
    var s = String(v);
    var m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return m[3] + '/' + m[2] + '/' + m[1];
    return s;
  }

  function fechaHora(v) {
    if (!v) return '-';
    var s = String(v);
    var m = s.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/);
    if (m) return m[3] + '/' + m[2] + '/' + m[1] + ' ' + m[4] + ':' + m[5];
    return fecha(v);
  }

  function avatar(v) {
    if (!v) return 'anne.jpg';
    var s = String(v);
    var m = s.match(/(public\/uploads\/.*)$/);
    if (m) return m[1];
    if (/^(https?:)?\/\//.test(s) || s.charAt(0) === '/') return s;
    if (s.indexOf('/') !== -1) return s;
    return 'public/uploads/perfiles/' + s;
  }

  function courseImage(c) {
    return c && c.imagen ? c.imagen : 'WhiteArt.png';
  }

  function stars(avg) {
    var n = Math.round(Number(avg) || 0);
    if (n < 0) n = 0;
    if (n > 5) n = 5;
    var out = '';
    for (var i = 1; i <= 5; i++) out += i <= n ? '★' : '☆';
    return out;
  }

  function queryParam(name) {
    var p = new URLSearchParams(window.location.search);
    return p.get(name);
  }

  function detalleHref(id) {
    var page = CURSO_DETALLE[Number(id)] || 'detalleCurso.html';
    return page + '?id=' + encodeURIComponent(id);
  }

  function reproHref(idCurso, numero) {
    var arr = REPRO[Number(idCurso)] || REPRO[2];
    var page = arr[Math.max(0, Math.min(arr.length - 1, Number(numero) - 1))];
    return page + '?id=' + encodeURIComponent(idCurso) + '&nivel=' + encodeURIComponent(numero);
  }

  function rolHome(rol) {
    if (rol === 'administrador') return 'administrador.html';
    if (rol === 'instructor') return 'DashboardInstructor.html';
    return 'Dashboard.html';
  }

  // ------------------------------------------------------------------
  // Avisos (exito / error / info)
  // ------------------------------------------------------------------

  function mostrarToast(mensaje, tipo) {
    tipo = tipo || 'success';
    var host = document.getElementById('wa-toasts');
    if (!host) {
      host = document.createElement('div');
      host.id = 'wa-toasts';
      host.className = 'wa-toasts';
      document.body.appendChild(host);
    }
    var el = document.createElement('div');
    el.className = 'wa-toast wa-toast-' + tipo;
    var icon = tipo === 'error' ? 'fa-exclamation-circle' : (tipo === 'info' ? 'fa-info-circle' : 'fa-check-circle');
    el.innerHTML = '<i class="fas ' + icon + ' mr-2"></i><span>' + esc(mensaje) + '</span>';
    host.appendChild(el);
    setTimeout(function () { el.classList.add('wa-toast-show'); }, 10);
    setTimeout(function () {
      el.classList.remove('wa-toast-show');
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 350);
    }, 4200);
  }

  window.mostrarToast = mostrarToast;

  function apiError(e) {
    var msg = (e && e.message) ? e.message : 'Ocurrio un error inesperado.';
    mostrarToast(msg, 'error');
    if (e && e.detalles) console.warn('[WhiteArt]', e.codigo, e.detalles);
    return msg;
  }

  // ------------------------------------------------------------------
  // Modal generico (confirmaciones y formularios)
  // ------------------------------------------------------------------

  function waModal(opts) {
    return new Promise(function (resolve) {
      var ov = document.createElement('div');
      ov.className = 'wa-modal-overlay';
      ov.innerHTML =
        '<div class="wa-modal" role="dialog" aria-modal="true">' +
          '<div class="wa-modal-head"><h5>' + esc(opts.title || 'Confirmar') + '</h5>' +
            '<button type="button" class="wa-x" data-cancel>&times;</button></div>' +
          '<div class="wa-modal-body">' + (opts.bodyHtml || '') + '</div>' +
          '<div class="wa-modal-actions">' +
            '<button type="button" class="btn btn-light border" data-cancel>' + esc(opts.cancelLabel || 'Cancelar') + '</button>' +
            '<button type="button" class="btn ' + (opts.danger ? 'btn-danger' : 'btn-primary') + '" data-ok>' + esc(opts.okLabel || 'Aceptar') + '</button>' +
          '</div>' +
        '</div>';
      document.body.appendChild(ov);
      setTimeout(function () { ov.classList.add('wa-modal-show'); }, 10);

      function close(result) {
        ov.classList.remove('wa-modal-show');
        setTimeout(function () { if (ov.parentNode) ov.parentNode.removeChild(ov); }, 180);
        resolve(result);
      }

      qa('[data-cancel]', ov).forEach(function (b) {
        b.addEventListener('click', function () { close(null); });
      });

      var ok = q('[data-ok]', ov);
      if (ok) {
        ok.addEventListener('click', function () {
          var data = {};
          qa('input[name], textarea[name], select[name]', ov).forEach(function (input) {
            data[input.name] = input.value;
          });
          close(opts.collect ? data : true);
        });
      }

      var first = q('input, textarea, select', ov);
      if (first) setTimeout(function () { first.focus(); }, 80);
    });
  }

  function confirmar(mensaje, okLabel, danger) {
    return waModal({
      title: 'Confirmar accion',
      bodyHtml: '<p class="mb-0">' + esc(mensaje) + '</p>',
      okLabel: okLabel || 'Si, continuar',
      danger: danger !== false
    }).then(function (r) { return r === true; });
  }

  // ==================================================================
  // Estilos y shell (sidebar, sesion)
  // ==================================================================

  function injectStyles() {
    if (document.getElementById('wa-portal-styles')) return;
    var st = document.createElement('style');
    st.id = 'wa-portal-styles';
    st.textContent = [
      '.wa-wrap{max-width:1120px;margin:0 auto;}',
      '.wa-title{color:#2563eb;font-weight:700;}',
      '.wa-card{background:#fff;border:0;border-radius:14px;box-shadow:0 3px 14px rgba(0,0,0,.07);}',
      '.wa-card-pad{padding:1.1rem 1.25rem;}',
      '.wa-muted{color:#6b7280;}',
      '.wa-stat{border-radius:14px;padding:1rem 1.15rem;color:#fff;min-height:92px;display:flex;flex-direction:column;justify-content:center;}',
      '.wa-stat b{font-size:1.55rem;line-height:1.1;}',
      '.wa-stat small{opacity:.92;font-weight:600;text-transform:uppercase;letter-spacing:.03em;font-size:.72rem;}',
      '.wa-stat .fa{position:absolute;right:16px;top:16px;font-size:1.5rem;opacity:.35;}',
      '.wa-stat{position:relative;overflow:hidden;}',
      '.wa-pill{border-radius:999px;}',
      '.wa-course{display:flex;flex-direction:column;height:100%;overflow:hidden;}',
      '.wa-course img{width:100%;height:165px;object-fit:cover;background:#eef2ff;}',
      '.wa-course-body{padding:.9rem 1rem;display:flex;flex-direction:column;flex:1;}',
      '.wa-course-body h6{font-weight:700;color:#1f2937;min-height:2.6em;}',
      '.wa-price{color:#0f766e;font-weight:700;}',
      '.wa-star{color:#f59e0b;letter-spacing:1px;}',
      '.wa-progress{height:9px;border-radius:999px;background:#e5e7eb;overflow:hidden;}',
      '.wa-progress > span{display:block;height:100%;background:linear-gradient(90deg,#2563eb,#22c55e);}',
      '.wa-table th{font-size:.76rem;text-transform:uppercase;letter-spacing:.03em;color:#6b7280;border-top:0;}',
      '.wa-table td{vertical-align:middle;font-size:.88rem;}',
      '.wa-tabs{display:flex;gap:.4rem;flex-wrap:wrap;}',
      '.wa-tab{border:1px solid #d1d5db;background:#fff;border-radius:999px;padding:.4rem .95rem;font-weight:600;font-size:.85rem;color:#374151;cursor:pointer;}',
      '.wa-tab.active{background:#2563eb;border-color:#2563eb;color:#fff;}',
      '.wa-toasts{position:fixed;top:18px;right:18px;z-index:3000;display:flex;flex-direction:column;gap:.55rem;max-width:340px;}',
      '.wa-toast{background:#fff;border-left:5px solid #22c55e;box-shadow:0 8px 26px rgba(0,0,0,.16);border-radius:9px;padding:.7rem .9rem;font-size:.88rem;color:#1f2937;opacity:0;transform:translateX(24px);transition:.3s;}',
      '.wa-toast-show{opacity:1;transform:translateX(0);}',
      '.wa-toast-error{border-left-color:#ef4444;}',
      '.wa-toast-info{border-left-color:#3b82f6;}',
      '.wa-modal-overlay{position:fixed;inset:0;background:rgba(17,24,39,.55);display:flex;align-items:center;justify-content:center;z-index:3100;opacity:0;transition:.18s;padding:16px;}',
      '.wa-modal-show{opacity:1;}',
      '.wa-modal{background:#fff;border-radius:14px;max-width:480px;width:100%;box-shadow:0 24px 60px rgba(0,0,0,.3);overflow:hidden;}',
      '.wa-modal-head{display:flex;justify-content:space-between;align-items:center;padding:.9rem 1.1rem;border-bottom:1px solid #eef0f3;}',
      '.wa-modal-head h5{margin:0;font-size:1.05rem;font-weight:700;color:#1f2937;}',
      '.wa-x{border:0;background:none;font-size:1.5rem;line-height:1;color:#9ca3af;cursor:pointer;}',
      '.wa-modal-body{padding:1rem 1.1rem;}',
      '.wa-modal-actions{display:flex;justify-content:flex-end;gap:.5rem;padding:.8rem 1.1rem;border-top:1px solid #eef0f3;background:#f9fafb;}',
      '.wa-chat{display:grid;grid-template-columns:280px 1fr;gap:1rem;min-height:520px;}',
      '@media (max-width:768px){.wa-chat{grid-template-columns:1fr;}.wa-chat-list{max-height:220px;overflow:auto;}}',
      '.wa-chat-list{background:#fff;border-radius:14px;box-shadow:0 3px 14px rgba(0,0,0,.07);overflow:auto;max-height:560px;}',
      '.wa-contact{display:flex;gap:.65rem;align-items:center;padding:.75rem .85rem;border-bottom:1px solid #f1f5f9;cursor:pointer;}',
      '.wa-contact:hover,.wa-contact.active{background:#eff6ff;}',
      '.wa-contact img{width:42px;height:42px;border-radius:50%;object-fit:cover;}',
      '.wa-chat-panel{background:#fff;border-radius:14px;box-shadow:0 3px 14px rgba(0,0,0,.07);display:flex;flex-direction:column;min-height:560px;}',
      '.wa-chat-head{display:flex;align-items:center;gap:.7rem;padding:.8rem 1rem;border-bottom:1px solid #eef0f3;}',
      '.wa-chat-body{flex:1;overflow:auto;padding:1rem;background:#f8fafc;max-height:430px;}',
      '.wa-msg{max-width:74%;margin-bottom:.55rem;padding:.55rem .75rem;border-radius:13px;font-size:.9rem;line-height:1.35;background:#fff;border:1px solid #e5e7eb;}',
      '.wa-msg.mine{margin-left:auto;background:#2563eb;color:#fff;border-color:#2563eb;}',
      '.wa-msg small{display:block;opacity:.75;font-size:.68rem;margin-top:.25rem;}',
      '.wa-msg img{max-width:220px;border-radius:9px;margin-top:.35rem;display:block;}',
      '.wa-chat-form{display:flex;gap:.5rem;padding:.75rem;border-top:1px solid #eef0f3;}',
      '.wa-empty{text-align:center;color:#9ca3af;padding:2rem 1rem;font-size:.9rem;}',
      '.wa-level{border:1px solid #e5e7eb;border-radius:12px;padding:.8rem 1rem;margin-bottom:.7rem;background:#fff;}',
      '.wa-level h6{margin:0;font-weight:700;color:#1f2937;}',
      '.wa-badge{display:inline-block;border-radius:999px;padding:.16rem .6rem;font-size:.72rem;font-weight:700;}',
      '.wa-badge-ok{background:#dcfce7;color:#166534;}',
      '.wa-badge-warn{background:#fef3c7;color:#92400e;}',
      '.wa-badge-off{background:#e5e7eb;color:#374151;}'
    ].join('\n');
    document.head.appendChild(st);
  }

  function bindShell() {
    var sidebar = document.getElementById('sidebar-container');
    var overlay = document.getElementById('sidebar-overlay');
    if (sidebar && overlay) {
      var abrir = function () { sidebar.classList.add('active-mobile'); overlay.classList.add('active'); };
      var cerrar = function () { sidebar.classList.remove('active-mobile'); overlay.classList.remove('active'); };
      var t = document.getElementById('btnToggleSidebar');
      var c = document.getElementById('btnCloseSidebar');
      if (t) t.addEventListener('click', abrir);
      if (c) c.addEventListener('click', cerrar);
      overlay.addEventListener('click', cerrar);
    }

    qa('a[data-toggle="modal"][data-target="#modalCerrarSesion"], [data-wa-logout]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        e.preventDefault();
        confirmar('¿Deseas cerrar tu sesion en WhiteArt?', 'Cerrar sesion', false).then(function (ok) {
          if (!ok) return;
          Api.logout().finally(function () { window.location.replace('index.html'); });
        });
      });
    });
  }

  function guardFor(page) {
    var admin = ['administrador.html', 'reportesusuarios.html'];
    var inst = ['dashboardinstructor.html', 'perfilinstructor.html', 'kardexinstructor.html',
      'ventas.html', 'crearcurso.html', 'editarcurso.html', 'detallecursoinstructor.html',
      'mensajesinstructor.html', 'reproducircursoinstructor.html'];
    if (admin.indexOf(page) !== -1) return ['administrador'];
    if (inst.indexOf(page) !== -1) return ['instructor', 'administrador'];
    return null;
  }

  // ==================================================================
  // Componentes de render
  // ==================================================================

  function shell(title, subtitle, body, toolbar) {
    var m = document.querySelector('main');
    if (!m) return;
    m.innerHTML =
      '<div class="container-fluid wa-wrap">' +
        '<div class="d-flex justify-content-between align-items-start flex-wrap mb-3">' +
          '<div class="pr-3">' +
            '<h3 class="wa-title mb-1">' + title + '</h3>' +
            (subtitle ? '<p class="wa-muted small mb-0">' + subtitle + '</p>' : '') +
          '</div>' +
          '<div class="wa-toolbar d-flex flex-wrap align-items-center">' + (toolbar || '') + '</div>' +
        '</div>' +
        '<div id="wa-content">' + (body || '') + '</div>' +
      '</div>';
  }

  function loading() {
    shell('Cargando...', 'Obteniendo datos del servidor', '<div class="wa-card wa-card-pad text-center text-muted"><i class="fas fa-spinner fa-spin mr-2"></i>Un momento...</div>');
  }

  function stat(label, value, color, icon) {
    return '<div class="col-6 col-md-3 mb-3"><div class="wa-stat" style="background:' + color + '">' +
      '<i class="fas ' + icon + '"></i><small>' + esc(label) + '</small><b>' + value + '</b></div></div>';
  }

  function table(headers, rows) {
    var th = headers.map(function (h) { return '<th>' + h + '</th>'; }).join('');
    var body = rows.length
      ? rows.map(function (r) { return '<tr>' + r.map(function (c) { return '<td>' + c + '</td>'; }).join('') + '</tr>'; }).join('')
      : '<tr><td colspan="' + headers.length + '" class="text-center text-muted py-4">Sin registros para mostrar.</td></tr>';
    return '<div class="table-responsive"><table class="table table-hover wa-table mb-0"><thead><tr>' + th + '</tr></thead><tbody>' + body + '</tbody></table></div>';
  }

  function badge(texto, tipo) {
    var cls = tipo === 'ok' ? 'wa-badge-ok' : (tipo === 'warn' ? 'wa-badge-warn' : 'wa-badge-off');
    return '<span class="wa-badge ' + cls + '">' + esc(texto) + '</span>';
  }

  function errorPanel(e) {
    shell('No se pudo cargar la pagina', '', '<div class="wa-card wa-card-pad">' +
      '<p class="mb-2 font-weight-bold text-danger"><i class="fas fa-exclamation-triangle mr-2"></i>' + esc(e.message || 'Error desconocido') + '</p>' +
      '<button class="btn btn-sm btn-primary" onclick="location.reload()">Reintentar</button></div>');
  }

  // ==================================================================
  // Modulos por pagina
  // ==================================================================

  // ---------- Dashboard del estudiante ----------
  async function initDashboard() {
    var res = await Promise.all([Api.categorias(), Api.cursos({ limite: 100 })]);
    S.cats = (res[0].data.categorias) || [];
    S.cursos = (res[1].data.cursos) || [];

    var catOpts = '<option value="">Todas las categorias</option>' + S.cats.map(function (c) {
      return '<option value="' + c.id + '">' + esc(c.nombre) + '</option>';
    }).join('');

    var body =
      '<div class="wa-card wa-card-pad mb-4">' +
        '<form id="waFiltroCursos" class="form-row align-items-end">' +
          '<div class="col-12 col-md-4 mb-2"><label class="small font-weight-bold mb-1">Buscar</label>' +
            '<input name="q" class="form-control" placeholder="Curso, maestro o categoria"></div>' +
          '<div class="col-6 col-md-3 mb-2"><label class="small font-weight-bold mb-1">Categoria</label>' +
            '<select name="categoria_id" class="form-control">' + catOpts + '</select></div>' +
          '<div class="col-3 col-md-2 mb-2"><label class="small font-weight-bold mb-1">Precio min</label>' +
            '<input name="precio_min" type="number" min="0" step="0.01" class="form-control"></div>' +
          '<div class="col-3 col-md-2 mb-2"><label class="small font-weight-bold mb-1">Precio max</label>' +
            '<input name="precio_max" type="number" min="0" step="0.01" class="form-control"></div>' +
          '<div class="col-12 col-md-1 mb-2"><button class="btn btn-primary btn-block" type="submit"><i class="fas fa-search"></i></button></div>' +
        '</form>' +
      '</div>' +
      '<div class="d-flex justify-content-between align-items-center mb-2">' +
        '<h5 class="font-weight-bold mb-0 text-dark">Cursos disponibles</h5>' +
        '<span class="wa-muted small" id="waCount"></span>' +
      '</div>' +
      '<div class="row" id="waGrid"></div>';

    shell('Hola, ' + esc(S.user.nombre), 'Explora los cursos y continua aprendiendo.', body,
      '<a href="busqueda.html" class="btn btn-outline-primary wa-pill mr-2"><i class="fas fa-sliders-h mr-1"></i>Busqueda avanzada</a>' +
      '<a href="kardex.html" class="btn btn-success wa-pill"><i class="fas fa-graduation-cap mr-1"></i>Mi kardex</a>');

    renderCourseGrid(S.cursos);

    q('#waFiltroCursos').addEventListener('submit', function (e) {
      e.preventDefault();
      var f = new FormData(e.target);
      var filtros = {};
      f.forEach(function (v, k) { if (v !== '') filtros[k] = v; });
      filtros.limite = 100;
      Api.cursos(filtros).then(function (r) {
        S.cursos = r.data.cursos || [];
        renderCourseGrid(S.cursos);
      }).catch(apiError);
    });
  }

  // ---------- Dashboard del instructor (respeta el diseno original) ----------
  var CATEGORIAS_VISIBLES = { 'Animacion': 'Animación', 'Fotografia': 'Fotografía', 'Poesia': 'Poesía' };
  var BADGES_CATEGORIA = ['badge-primary', 'badge-info', 'badge-secondary', 'badge-dark', 'badge-success', 'badge-warning'];

  function categoriaVisible(nombre) {
    return CATEGORIAS_VISIBLES[nombre] || nombre || 'General';
  }

  function tarjetaCursoInstructor(c, indice) {
    var avg = Number(c.calificacion_promedio) || 0;
    var badge = BADGES_CATEGORIA[indice % BADGES_CATEGORIA.length];
    var foto = S.user && S.user.foto_perfil ? avatar(S.user.foto_perfil) : 'WhiteArt.png';
    var nombreMaestro = S.user ? (S.user.nombre + ' ' + (S.user.apellido || '')).trim() : 'Instructor';

    return '<div class="d-flex align-items-center justify-content-between flex-wrap flex-sm-nowrap">' +
      '<div class="d-flex align-items-center mb-2 mb-sm-0">' +
        '<img src="' + esc(foto) + '" class="course-teacher-img mr-3" alt="' + esc(nombreMaestro) + '">' +
        '<div>' +
          '<span class="badge ' + badge + ' px-2 py-1 mb-1 font-weight-bold" style="font-size: 0.65rem;">' + esc(String(categoriaVisible(c.categoria)).toUpperCase()) + '</span>' +
          '<h5 class="mb-0 font-weight-bold" style="color: #2563eb; font-size: 1rem;">' + esc(c.titulo) + '</h5>' +
          '<small class="text-muted font-weight-bold">' + esc(String(c.descripcion || c.costo_total_fmt || '').slice(0, 90)) + '</small>' +
        '</div>' +
      '</div>' +
      '<div class="d-flex align-items-center justify-content-between w-100 w-sm-auto mt-2 mt-sm-0">' +
        '<div class="badge badge-warning px-2 py-1 mr-3 text-dark font-weight-bold" style="font-size: 0.8rem;">' +
          '<i class="fa fa-star text-warning mr-1"></i> ' + (avg ? avg.toFixed(1) : 'Nuevo') +
        '</div>' +
        '<div class="d-flex align-items-center">' +
          '<a href="detalleCursoInstructor.html?id=' + c.id + '" class="btn btn-sm btn-primary rounded-pill px-4 mr-2" style="min-height: auto; font-size: 0.8rem;">Info</a>' +
          '<button class="btn-favorito-img" onclick="toggleFavorito(this)" title="Marcar como favorito">' +
            '<img src="favorito.png" alt="Favorito">' +
          '</button>' +
        '</div>' +
      '</div>' +
    '</div>';
  }

  async function initDashboardInstructor() {
    var r = await Api.instructorDashboard();
    var d = r.data;
    var cursos = d.cursos || [];
    var resumen = d.resumen || {};
    S.cursos = cursos;

    // Panel derecho: datos del instructor que inicio sesion.
    var panel = document.querySelector('main .col-12.col-lg-4');
    if (panel && S.user) {
      var fotoPanel = panel.querySelector('img.avatar-circle');
      if (fotoPanel && S.user.foto_perfil) fotoPanel.src = avatar(S.user.foto_perfil);

      var nombrePanel = panel.querySelector('a.font-weight-bold');
      if (nombrePanel) nombrePanel.textContent = (S.user.nombre + ' ' + (S.user.apellido || '')).trim();

      var numeros = panel.querySelectorAll('strong');
      if (numeros[0]) numeros[0].textContent = val(resumen.total_cursos, cursos.length);
      if (numeros[1]) numeros[1].textContent = val(resumen.total_alumnos, 0);
    }

    // Tarjetas: se conservan las clases y el acomodo originales.
    var cont = document.getElementById('contenedorCursos');
    if (!cont) return;
    var vacio = document.getElementById('sinCursosCategoria');

    Array.prototype.slice.call(cont.querySelectorAll('.course-item')).forEach(function (el) { el.remove(); });

    cursos.forEach(function (c, i) {
      var card = document.createElement('div');
      card.className = 'card border-0 shadow-sm p-3 mb-3 course-card-horizontal course-item';
      card.setAttribute('data-categoria', categoriaVisible(c.categoria));
      card.innerHTML = tarjetaCursoInstructor(c, i);
      cont.insertBefore(card, vacio);
    });

    // Completar la barra de temas si hay categorias nuevas (creadas por el admin).
    var barra = document.querySelector('.categories-bar');
    if (barra) {
      var existentes = Array.prototype.map.call(
        barra.querySelectorAll('button.btn-categoria'),
        function (b) { return b.textContent.trim(); }
      );
      var vistos = [];
      cursos.forEach(function (c) {
        var nombre = categoriaVisible(c.categoria);
        if (existentes.indexOf(nombre) !== -1 || vistos.indexOf(nombre) !== -1) return;
        vistos.push(nombre);
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'btn btn-categoria btn-light border mr-2';
        b.textContent = nombre;
        b.setAttribute('onclick', "filtrarCategoria('" + nombre.replace(/'/g, "\\'") + "', this)");
        barra.appendChild(b);
      });
    }

    if (!cursos.length && vacio) vacio.classList.remove('d-none');
  }
  initDashboardInstructor.preservaDiseno = true;

  function renderCourseGrid(cursos) {
    var grid = q('#waGrid');
    var count = q('#waCount');
    if (count) count.textContent = cursos.length + ' curso(s)';
    if (!grid) return;
    if (!cursos.length) {
      grid.innerHTML = '<div class="col-12"><div class="wa-card wa-card-pad wa-empty">No se encontraron cursos con esos filtros.</div></div>';
      return;
    }
    grid.innerHTML = cursos.map(function (c) {
      var avg = Number(c.calificacion_promedio) || 0;
      return '<div class="col-12 col-sm-6 col-lg-4 mb-4">' +
        '<div class="wa-card wa-course">' +
          '<img src="' + esc(courseImage(c)) + '" alt="' + esc(c.titulo) + '" onerror="this.src=\'WhiteArt.png\'">' +
          '<div class="wa-course-body">' +
            '<div class="d-flex justify-content-between align-items-start mb-1">' +
              '<span class="badge badge-light border">' + esc(val(c.categoria, 'General')) + '</span>' +
              '<span class="wa-star" title="' + avg + ' de 5">' + stars(avg) + '</span>' +
            '</div>' +
            '<h6>' + esc(c.titulo) + '</h6>' +
            '<p class="small text-muted mb-2" style="flex:1">' + esc(String(c.descripcion || '').slice(0, 92)) + (String(c.descripcion || '').length > 92 ? '...' : '') + '</p>' +
            '<div class="small text-muted mb-2"><i class="fas fa-user-tie mr-1"></i>' + esc(c.nombre_maestro) + '</div>' +
            '<div class="d-flex justify-content-between align-items-center mb-2">' +
              '<span class="wa-price">' + esc(c.costo_total_fmt || money(c.costo_total)) + '</span>' +
              '<span class="small text-muted"><i class="fas fa-heart text-danger mr-1"></i>' + val(c.total_likes, 0) + '</span>' +
            '</div>' +
            '<div class="d-flex">' +
              '<a href="' + detalleHref(c.id) + '" class="btn btn-sm btn-primary flex-fill mr-1"><i class="fas fa-eye mr-1"></i>Ver curso</a>' +
              '<button class="btn btn-sm btn-outline-danger" title="Me gusta" onclick="WA.toggleLike(' + c.id + ',this)"><i class="far fa-heart"></i></button>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';
    }).join('');
  }

  // ---------- Busqueda avanzada ----------
  async function initBusqueda() {
    var res = await Promise.all([Api.categorias(), Api.cursos({ limite: 100 })]);
    S.cats = (res[0].data.categorias) || [];
    S.cursos = (res[1].data.cursos) || [];

    var catOpts = '<option value="">Todas</option>' + S.cats.map(function (c) {
      return '<option value="' + c.id + '">' + esc(c.nombre) + '</option>';
    }).join('');

    var body =
      '<div class="wa-card wa-card-pad mb-4">' +
        '<form id="waBusqueda" class="form-row align-items-end">' +
          '<div class="col-12 col-md-4 mb-2"><label class="small font-weight-bold mb-1">Palabra clave o maestro</label>' +
            '<input name="q" class="form-control" placeholder="Ej. Animacion, Valeria, Mateo..."></div>' +
          '<div class="col-6 col-md-3 mb-2"><label class="small font-weight-bold mb-1">Categoria</label>' +
            '<select name="categoria_id" class="form-control">' + catOpts + '</select></div>' +
          '<div class="col-3 col-md-2 mb-2"><label class="small font-weight-bold mb-1">Desde ($)</label>' +
            '<input name="precio_min" type="number" min="0" class="form-control"></div>' +
          '<div class="col-3 col-md-2 mb-2"><label class="small font-weight-bold mb-1">Hasta ($)</label>' +
            '<input name="precio_max" type="number" min="0" class="form-control"></div>' +
          '<div class="col-6 col-md-3 mb-2"><label class="small font-weight-bold mb-1">Publicado desde</label>' +
            '<input name="fecha_desde" type="date" class="form-control"></div>' +
          '<div class="col-6 col-md-3 mb-2"><label class="small font-weight-bold mb-1">Publicado hasta</label>' +
            '<input name="fecha_hasta" type="date" class="form-control"></div>' +
          '<div class="col-12 col-md-3 mb-2"><button class="btn btn-primary btn-block" type="submit"><i class="fas fa-search mr-1"></i>Buscar</button></div>' +
        '</form>' +
      '</div>' +
      '<div class="wa-card wa-card-pad"><div class="d-flex justify-content-between mb-2"><h5 class="font-weight-bold mb-0 text-dark">Resultados</h5><span class="wa-muted small" id="waCount"></span></div>' +
      '<div id="waResultados"></div></div>';

    shell('Busqueda avanzada de cursos', 'Filtra por texto, categoria, precio y fecha de publicacion.', body);
    renderSearchResults(S.cursos);

    q('#waBusqueda').addEventListener('submit', function (e) {
      e.preventDefault();
      var f = new FormData(e.target);
      var filtros = {};
      f.forEach(function (v, k) { if (v !== '') filtros[k] = v; });
      filtros.limite = 100;
      Api.cursos(filtros).then(function (r) {
        renderSearchResults(r.data.cursos || []);
      }).catch(apiError);
    });
  }

  function renderSearchResults(cursos) {
    var host = q('#waResultados');
    var count = q('#waCount');
    if (count) count.textContent = cursos.length + ' resultado(s)';
    if (!host) return;
    host.innerHTML = table(
      ['Curso', 'Maestro', 'Categoria', 'Precio', 'Calificacion', 'Publicado', ''],
      cursos.map(function (c) {
        return [
          '<strong>' + esc(c.titulo) + '</strong><div class="small text-muted">' + esc(String(c.descripcion || '').slice(0, 60)) + '</div>',
          esc(c.nombre_maestro),
          esc(val(c.categoria, 'General')),
          esc(c.costo_total_fmt || money(c.costo_total)),
          '<span class="wa-star">' + stars(c.calificacion_promedio) + '</span> <small class="text-muted">' + val(c.calificacion_promedio, '0') + '</small>',
          esc(c.fecha_creacion_fmt || fecha(c.fecha_creacion)),
          '<a class="btn btn-sm btn-primary" href="' + detalleHref(c.id) + '">Ver</a>'
        ];
      })
    );
  }

  // ---------- Detalle del curso ----------
  async function initDetalle() {
    var id = Number(queryParam('id')) || DEFAULT_CURSO[S.page.toLowerCase()] || 2;
    S.cursoId = id;
    var res = await Promise.all([Api.cursoDetalle(id), Api.comentarios(id)]);
    var c = res[0].data.curso;
    var comentarios = res[1].data.comentarios || [];
    S.curso = c;

    var niveles = c.niveles || [];
    var avg = Number(c.calificacion_promedio) || 0;
    var esDueno = S.user && (S.user.rol === 'administrador' || Number(S.user.id) === Number(c.id_instructor));

    var nivelesHtml = niveles.length ? niveles.map(function (n) {
      return '<div class="wa-level d-flex justify-content-between align-items-center flex-wrap">' +
        '<div><h6>Nivel ' + esc(n.numero_nivel) + ': ' + esc(n.titulo) + '</h6>' +
        '<small class="text-muted">' + esc(String(n.contenido_texto || '').slice(0, 110)) + '</small></div>' +
        '<a class="btn btn-sm btn-outline-primary wa-pill mt-2 mt-sm-0" href="' + reproHref(c.id, n.numero_nivel) + '"><i class="fas fa-play mr-1"></i>Entrar</a>' +
      '</div>';
    }).join('') : '<p class="text-muted mb-0">Este curso aun no tiene niveles publicados.</p>';

    var comentariosHtml = comentarios.length ? comentarios.map(function (cm) {
      var eliminado = Number(cm.eliminado) === 1;
      return '<div class="border-bottom py-2">' +
        '<div class="d-flex justify-content-between">' +
          '<strong>' + esc(cm.autor) + '</strong>' +
          '<span class="wa-star">' + stars(cm.calificacion) + '</span>' +
        '</div>' +
        '<div class="small text-muted mb-1">' + esc(cm.fecha_creacion_fmt || fecha(cm.fecha_creacion)) + ' · ' + esc(cm.rol_autor || '') + (eliminado ? ' · ' + badge('Moderado', 'warn') : '') + '</div>' +
        '<p class="mb-1' + (eliminado ? ' font-italic text-muted' : '') + '">' + esc(cm.comentario) + '</p>' +
        (!eliminado ? '<button class="btn btn-link btn-sm text-danger p-0" onclick="WA.reportar(' + cm.id + ')"><i class="fas fa-flag mr-1"></i>Reportar</button>' : '') +
      '</div>';
    }).join('') : '<p class="text-muted mb-0">Todavia no hay opiniones. Se el primero en calificar.</p>';

    var body =
      '<div class="wa-card mb-4" style="overflow:hidden">' +
        '<div class="row no-gutters">' +
          '<div class="col-12 col-md-5"><img src="' + esc(courseImage(c)) + '" style="width:100%;height:100%;min-height:240px;object-fit:cover" onerror="this.src=\'WhiteArt.png\'"></div>' +
          '<div class="col-12 col-md-7 p-4">' +
            '<div class="d-flex justify-content-between align-items-start">' +
              '<span class="badge badge-primary">' + esc(val(c.categoria, 'General')) + '</span>' +
              '<span class="wa-star" title="' + avg + ' de 5">' + stars(avg) + ' <small class="text-muted">(' + val(c.total_comentarios, 0) + ')</small></span>' +
            '</div>' +
            '<h3 class="font-weight-bold mt-2 mb-1">' + esc(c.titulo) + '</h3>' +
            '<p class="text-muted mb-2"><i class="fas fa-user-tie mr-1"></i>' + esc(c.nombre_maestro) + ' · <i class="fas fa-users ml-2 mr-1"></i>' + val(c.total_alumnos, 0) + ' alumnos · <i class="fas fa-heart ml-2 mr-1 text-danger"></i>' + val(c.total_likes, 0) + '</p>' +
            '<p class="mb-3">' + esc(c.descripcion) + '</p>' +
            '<div class="d-flex align-items-center flex-wrap mb-3"><span class="wa-price h4 mb-0 mr-3">' + esc(c.costo_total_fmt || money(c.costo_total)) + '</span>' +
              (c.inscrito ? badge('Ya inscrito', 'ok') : '') + '</div>' +
            '<div class="d-flex flex-wrap">' +
              '<a href="pago.html?id_curso=' + c.id + '" class="btn btn-success mr-2 mb-2"><i class="fas fa-shopping-cart mr-1"></i>Comprar curso</a>' +
              '<button class="btn btn-outline-danger mr-2 mb-2" onclick="WA.toggleLike(' + c.id + ',this)"><i class="' + (c.es_favorito ? 'fas' : 'far') + ' fa-heart mr-1"></i>' + (c.es_favorito ? 'En favoritos' : 'Me gusta') + '</button>' +
              '<a href="' + reproHref(c.id, 1) + '" class="btn btn-primary mb-2"><i class="fas fa-play mr-1"></i>Ver contenido</a>' +
              (esDueno ? '<a href="editarCurso.html?id=' + c.id + '" class="btn btn-outline-primary ml-2 mb-2"><i class="fas fa-edit mr-1"></i>Editar curso</a>' : '') +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="row">' +
        '<div class="col-12 col-lg-7 mb-4"><div class="wa-card wa-card-pad"><h5 class="font-weight-bold mb-3"><i class="fas fa-layer-group text-primary mr-2"></i>Contenido del curso</h5>' + nivelesHtml + '</div></div>' +
        '<div class="col-12 col-lg-5 mb-4"><div class="wa-card wa-card-pad">' +
          '<h5 class="font-weight-bold mb-3"><i class="fas fa-star text-warning mr-2"></i>Opiniones y calificaciones</h5>' +
          '<div id="waComentarios">' + comentariosHtml + '</div>' +
          '<hr><h6 class="font-weight-bold">Deja tu comentario</h6>' +
          '<form id="waFormComentario">' +
            '<div class="form-group mb-2"><label class="small font-weight-bold">Calificacion</label>' +
              '<select name="calificacion" class="form-control" required><option value="5">5 estrellas</option><option value="4">4 estrellas</option><option value="3">3 estrellas</option><option value="2">2 estrellas</option><option value="1">1 estrella</option></select></div>' +
            '<div class="form-group mb-2"><textarea name="comentario" class="form-control" rows="3" placeholder="Comparte tu opinion..." required></textarea></div>' +
            '<button class="btn btn-primary btn-block" type="submit"><i class="fas fa-paper-plane mr-1"></i>Publicar comentario</button>' +
          '</form>' +
        '</div></div>' +
      '</div>';

    shell(esc(c.titulo), 'Informacion completa, contenido y opiniones del curso.', body);

    q('#waFormComentario').addEventListener('submit', function (e) {
      e.preventDefault();
      var f = new FormData(e.target);
      Api.crearComentario(c.id, Number(f.get('calificacion')), String(f.get('comentario'))).then(function () {
        mostrarToast('Comentario publicado correctamente.');
        e.target.reset();
        initDetalle();
      }).catch(apiError);
    });
  }

  // ---------- Perfil del estudiante ----------
  async function initPerfil() {
    var r = await Api.resumenPerfil();
    var d = r.data;
    var u = d.usuario || {};
    var completados = d.completados || [];
    var likes = d.likes || [];
    var misComentarios = d.comentarios || [];
    var compras = d.compras || [];

    var body =
      '<div class="wa-card wa-card-pad mb-4 text-center">' +
        '<img src="' + esc(avatar(u.foto_perfil)) + '" class="rounded-circle mb-3" style="width:120px;height:120px;object-fit:cover;border:4px solid #fff;box-shadow:0 6px 18px rgba(0,0,0,.12)" onerror="this.src=\'anne.jpg\'">' +
        '<h3 class="font-weight-bold mb-1">' + esc(u.nombre + ' ' + u.apellido) + '</h3>' +
        '<p class="text-muted mb-2">' + esc(val(u.rol, 'estudiante')) + ' · ' + esc(val(u.email)) + '</p>' +
        '<p class="mb-3">' + esc(val(u.biografia, 'Sin biografia registrada.')) + '</p>' +
        '<a href="EditarPerfil.html" class="btn btn-primary wa-pill"><i class="fas fa-user-edit mr-1"></i>Editar perfil</a>' +
      '</div>' +
      '<div class="row">' +
        '<div class="col-12 col-lg-6 mb-4"><div class="wa-card wa-card-pad h-100">' +
          '<h5 class="font-weight-bold mb-3"><i class="fas fa-graduation-cap text-success mr-2"></i>Cursos completados y diplomas</h5>' +
          (completados.length ? completados.map(function (c) {
            return '<div class="border-bottom py-2 d-flex justify-content-between align-items-center">' +
              '<div><strong>' + esc(c.curso) + '</strong><div class="small text-muted">' + esc(c.nombre_maestro) + ' · ' + esc(c.fecha_terminacion_fmt || fecha(c.fecha_terminacion)) + '</div>' +
              '<div class="small text-muted">Codigo: ' + esc(val(c.codigo_certificado)) + '</div></div>' +
              '<button class="btn btn-sm btn-success wa-pill" onclick="WA.diploma(' + c.id_curso + ')"><i class="fas fa-award mr-1"></i>Diploma</button>' +
            '</div>';
          }).join('') : '<p class="text-muted mb-0">Aun no has completado cursos al 100%.</p>') +
        '</div></div>' +
        '<div class="col-12 col-lg-6 mb-4"><div class="wa-card wa-card-pad h-100">' +
          '<h5 class="font-weight-bold mb-3"><i class="fas fa-heart text-danger mr-2"></i>Cursos que me gustan</h5>' +
          (likes.length ? likes.map(function (c) {
            return '<div class="border-bottom py-2 d-flex justify-content-between align-items-center">' +
              '<div><strong>' + esc(c.titulo) + '</strong><div class="small text-muted">' + esc(c.nombre_maestro) + ' · ' + esc(c.costo_total_fmt || money(c.costo_total)) + '</div></div>' +
              '<a class="btn btn-sm btn-outline-primary wa-pill" href="' + detalleHref(c.id) + '">Ver</a></div>';
          }).join('') : '<p class="text-muted mb-0">Todavia no has marcado cursos como favoritos.</p>') +
        '</div></div>' +
      '</div>' +
      '<div class="row">' +
        '<div class="col-12 col-lg-7 mb-4"><div class="wa-card wa-card-pad">' +
          '<h5 class="font-weight-bold mb-3"><i class="fas fa-comments text-primary mr-2"></i>Comentarios que he dejado</h5>' +
          (misComentarios.length ? misComentarios.map(function (cm) {
            return '<div class="border-bottom py-2"><div class="d-flex justify-content-between"><strong>' + esc(cm.curso) + '</strong><span class="wa-star">' + stars(cm.calificacion) + '</span></div>' +
              '<div class="small text-muted">' + esc(cm.maestro) + ' · ' + esc(cm.fecha_creacion_fmt || fecha(cm.fecha_creacion)) + '</div>' +
              '<p class="mb-0' + (Number(cm.eliminado) === 1 ? ' font-italic text-muted' : '') + '">' + esc(cm.comentario) + '</p></div>';
          }).join('') : '<p class="text-muted mb-0">No has dejado comentarios.</p>') +
        '</div></div>' +
        '<div class="col-12 col-lg-5 mb-4"><div class="wa-card wa-card-pad">' +
          '<h5 class="font-weight-bold mb-3"><i class="fas fa-receipt text-success mr-2"></i>Mis compras</h5>' +
          (compras.length ? compras.map(function (co) {
            return '<div class="border-bottom py-2"><strong>' + esc(co.curso) + '</strong>' +
              '<div class="small text-muted">' + esc(co.fecha_creacion_fmt || fecha(co.fecha_creacion)) + ' · ' + esc(co.metodo_pago) + ' · ' + esc(co.estado) + '</div>' +
              '<div class="small">' + esc(co.monto_fmt || money(co.monto)) + '</div></div>';
          }).join('') : '<p class="text-muted mb-0">Aun no has realizado compras.</p>') +
        '</div></div>' +
      '</div>';

    shell('Mi perfil', 'Datos personales, diplomas, favoritos y actividad.', body,
      '<a href="kardex.html" class="btn btn-outline-primary wa-pill mr-2">Kardex</a>' +
      '<a href="mensajes.html" class="btn btn-outline-primary wa-pill">Mensajes</a>');
  }

  // ---------- Editar perfil ----------
  async function initEditarPerfil() {
    var r = await Api.perfil();
    var u = r.data.usuario || {};

    var body =
      '<div class="wa-card wa-card-pad">' +
        '<form id="waFormPerfil" enctype="multipart/form-data">' +
          '<div class="row">' +
            '<div class="col-12 col-md-6 form-group"><label class="small font-weight-bold">Nombre</label><input name="nombre" class="form-control" value="' + esc(u.nombre) + '" required></div>' +
            '<div class="col-12 col-md-6 form-group"><label class="small font-weight-bold">Apellido</label><input name="apellido" class="form-control" value="' + esc(u.apellido) + '" required></div>' +
            '<div class="col-12 col-md-6 form-group"><label class="small font-weight-bold">Correo electronico</label><input name="email" type="email" class="form-control" value="' + esc(u.email) + '" required></div>' +
            '<div class="col-12 col-md-6 form-group"><label class="small font-weight-bold">Fecha de nacimiento</label><input name="fecha_nacimiento" type="date" class="form-control" value="' + esc(u.fecha_nacimiento || '') + '"></div>' +
            '<div class="col-12 form-group"><label class="small font-weight-bold">Biografia</label><textarea name="biografia" class="form-control" rows="3">' + esc(u.biografia || '') + '</textarea></div>' +
            '<div class="col-12 form-group"><label class="small font-weight-bold">Foto de perfil (opcional)</label><input name="foto_perfil" type="file" accept="image/*" class="form-control-file"></div>' +
          '</div>' +
          '<hr><h6 class="font-weight-bold">Cambiar contrasena (opcional)</h6>' +
          '<div class="row">' +
            '<div class="col-12 col-md-6 form-group"><label class="small font-weight-bold">Nueva contrasena</label><input name="password" type="password" class="form-control" minlength="8" placeholder="Dejar vacio para conservar"></div>' +
            '<div class="col-12 col-md-6 form-group"><label class="small font-weight-bold">Confirmar contrasena</label><input name="password_confirmacion" type="password" class="form-control" minlength="8"></div>' +
          '</div>' +
          '<div class="d-flex">' +
            '<button type="submit" class="btn btn-primary mr-2"><i class="fas fa-save mr-1"></i>Guardar cambios</button>' +
            '<a href="Perfil.html" class="btn btn-light border">Cancelar</a>' +
          '</div>' +
        '</form>' +
      '</div>';

    shell('Editar perfil', 'Actualiza tus datos, tu foto o tu contrasena.', body);

    q('#waFormPerfil').addEventListener('submit', function (e) {
      e.preventDefault();
      var fd = new FormData(e.target);
      if (!fd.get('password')) {
        fd.delete('password');
        fd.delete('password_confirmacion');
      }
      if (!fd.get('foto_perfil') || !fd.get('foto_perfil').name) fd.delete('foto_perfil');
      var btn = q('button[type="submit"]', e.target);
      btn.disabled = true;
      Api.actualizarPerfil(fd).then(function () {
        mostrarToast('Perfil actualizado correctamente.');
        setTimeout(function () { window.location.href = 'Perfil.html'; }, 900);
      }).catch(function (err) { apiError(err); btn.disabled = false; });
    });
  }

  // ---------- Perfil del instructor ----------
  async function initPerfilInstructor() {
    var r = await Api.instructorDashboard();
    var d = r.data;
    var cursos = d.cursos || [];
    var resumen = d.resumen || {};

    var body =
      '<div class="wa-card wa-card-pad mb-4">' +
        '<div class="d-flex align-items-center flex-wrap">' +
          '<img src="' + esc(avatar(S.user.foto_perfil)) + '" class="rounded-circle mr-3 mb-2" style="width:90px;height:90px;object-fit:cover" onerror="this.src=\'anne.jpg\'">' +
          '<div class="flex-grow-1">' +
            '<h4 class="font-weight-bold mb-1">' + esc(S.user.nombre + ' ' + S.user.apellido) + '</h4>' +
            '<p class="text-muted mb-1">' + esc(val(S.user.email)) + ' · Instructor</p>' +
            '<p class="mb-0">' + esc(val(S.user.biografia, 'Sin biografia registrada.')) + '</p>' +
          '</div>' +
          '<a href="EditarPerfil.html" class="btn btn-outline-primary wa-pill mt-2"><i class="fas fa-user-edit mr-1"></i>Editar perfil</a>' +
        '</div>' +
      '</div>' +
      '<div class="row">' +
        stat('Cursos publicados', val(resumen.total_cursos, 0), '#2563eb', 'fa-book-open') +
        stat('Alumnos', val(resumen.total_alumnos, 0), '#0f766e', 'fa-users') +
        stat('Ventas', val(resumen.total_ventas, 0), '#7c3aed', 'fa-shopping-cart') +
        stat('Ingresos', esc(resumen.ingresos_fmt || money(resumen.ingresos)), '#d97706', 'fa-coins') +
      '</div>' +
      '<div class="wa-card wa-card-pad">' +
        '<div class="d-flex justify-content-between align-items-center mb-3 flex-wrap">' +
          '<h5 class="font-weight-bold mb-0"><i class="fas fa-chalkboard-teacher text-primary mr-2"></i>Mis cursos publicados</h5>' +
          '<div><a href="kardexInstructor.html" class="btn btn-sm btn-outline-primary wa-pill mr-2">Kardex alumnos</a>' +
          '<a href="ventas.html" class="btn btn-sm btn-outline-primary wa-pill mr-2">Ventas</a>' +
          '<a href="crearCurso.html" class="btn btn-sm btn-primary wa-pill"><i class="fas fa-plus mr-1"></i>Nuevo curso</a></div>' +
        '</div>' +
        (cursos.length ? cursos.map(function (c) {
          return '<div class="wa-level d-flex justify-content-between align-items-center flex-wrap">' +
            '<div class="d-flex align-items-center">' +
              '<img src="' + esc(courseImage(c)) + '" style="width:64px;height:48px;object-fit:cover;border-radius:8px" class="mr-3" onerror="this.src=\'WhiteArt.png\'">' +
              '<div><strong>' + esc(c.titulo) + '</strong><div class="small text-muted">' + esc(val(c.categoria, 'General')) + ' · ' + esc(c.costo_total_fmt || money(c.costo_total)) + ' · ' + val(c.total_alumnos, 0) + ' alumnos</div></div>' +
            '</div>' +
            '<div class="mt-2 mt-sm-0">' +
              '<a href="detalleCursoInstructor.html?id=' + c.id + '" class="btn btn-sm btn-light border mr-1">Ver</a>' +
              '<a href="editarCurso.html?id=' + c.id + '" class="btn btn-sm btn-outline-primary mr-1"><i class="fas fa-edit"></i></a>' +
              '<button class="btn btn-sm btn-outline-danger" onclick="WA.borrarCurso(' + c.id + ')"><i class="fas fa-trash"></i></button>' +
            '</div>' +
          '</div>';
        }).join('') : '<p class="text-muted mb-0">Todavia no has publicado cursos.</p>') +
      '</div>';

    shell('Perfil de instructor', 'Datos del instructor conectado y cursos publicados.', body);
  }

  // ---------- Detalle del curso (vista instructor) ----------
  async function initDetalleInstructor() {
    var id = Number(queryParam('id')) || 2;
    S.cursoId = id;
    var res = await Promise.all([Api.cursoDetalle(id), Api.instructorKardex()]);
    var c = res[0].data.curso;
    var alumnos = (res[1].data.alumnos || []).filter(function (a) { return Number(a.id_curso) === Number(id); });
    S.curso = c;

    var niveles = c.niveles || [];
    var body =
      '<div class="wa-card wa-card-pad mb-4 d-flex justify-content-between flex-wrap align-items-center">' +
        '<div><h4 class="font-weight-bold mb-1">' + esc(c.titulo) + '</h4>' +
        '<p class="text-muted mb-1">' + esc(val(c.categoria, 'General')) + ' · ' + esc(c.costo_total_fmt || money(c.costo_total)) + ' · ' + val(c.total_alumnos, 0) + ' alumnos</p>' +
        '<p class="mb-0">' + esc(c.descripcion) + '</p></div>' +
        '<div class="mt-2"><a href="editarCurso.html?id=' + c.id + '" class="btn btn-primary"><i class="fas fa-edit mr-1"></i>Editar curso</a></div>' +
      '</div>' +
      '<div class="row">' +
        '<div class="col-12 col-lg-6 mb-4"><div class="wa-card wa-card-pad"><h5 class="font-weight-bold mb-3">Niveles y contenido</h5>' +
          (niveles.length ? niveles.map(function (n) {
            return '<div class="wa-level"><h6>Nivel ' + esc(n.numero_nivel) + ': ' + esc(n.titulo) + '</h6>' +
              '<p class="small text-muted mb-1">' + esc(val(n.contenido_texto, 'Sin contenido de texto.')) + '</p>' +
              '<a class="small" href="' + reproHref(c.id, n.numero_nivel) + '">Abrir leccion</a></div>';
          }).join('') : '<p class="text-muted mb-0">Sin niveles.</p>') +
        '</div></div>' +
        '<div class="col-12 col-lg-6 mb-4"><div class="wa-card wa-card-pad"><h5 class="font-weight-bold mb-3">Alumnos inscritos</h5>' +
          (alumnos.length ? table(['Alumno', 'Progreso', 'Estado'], alumnos.map(function (a) {
            return [esc(a.alumno), '<div class="wa-progress"><span style="width:' + Number(a.progreso || 0) + '%"></span></div><small>' + Number(a.progreso || 0) + '%</small>', esc(a.estado)];
          })) : '<p class="text-muted mb-0">Aun no hay alumnos inscritos.</p>') +
        '</div></div>' +
      '</div>';

    shell('Curso (vista instructor)', 'Contenido y alumnos del curso seleccionado.', body,
      '<a href="perfilInstructor.html" class="btn btn-light border wa-pill">Volver al perfil</a>');
  }

  // ---------- Kardex del estudiante ----------
  async function initKardex() {
    var r = await Api.reporteKardex();
    var d = r.data;
    var est = d.estudiante || {};
    var kardex = d.kardex || [];
    var resumen = d.resumen || {};

    var body =
      '<div class="wa-card wa-card-pad mb-4 d-flex align-items-center flex-wrap">' +
        '<img src="' + esc(avatar(est.foto_perfil)) + '" class="rounded-circle mr-3 mb-2" style="width:70px;height:70px;object-fit:cover" onerror="this.src=\'anne.jpg\'">' +
        '<div class="flex-grow-1"><h4 class="font-weight-bold mb-0">' + esc(est.nombre + ' ' + est.apellido) + '</h4>' +
        '<span class="text-muted small">' + esc(val(est.rol, 'estudiante')) + ' · ' + esc(val(est.email)) + '</span></div>' +
        '<div class="text-right"><span class="wa-badge wa-badge-ok" style="font-size:.85rem">' + val(resumen.cursos_terminados, 0) + ' / ' + val(resumen.total_cursos, 0) + ' cursos terminados</span></div>' +
      '</div>' +
      '<div class="wa-card"><div class="wa-card-pad pb-0"><h5 class="font-weight-bold mb-3"><i class="fas fa-list-alt text-primary mr-2"></i>Historial academico</h5></div>' +
      table(
        ['Curso', 'Maestro', 'Progreso', 'Estado', 'Calificacion', 'Terminado', 'Diploma'],
        kardex.map(function (k) {
          var prog = Number(k.progreso || 0);
          var terminado = k.estado === 'Terminado';
          return [
            '<strong>' + esc(k.nombre_curso) + '</strong><div class="small text-muted">' + esc(k.costo_total_fmt || money(k.costo_total)) + '</div>',
            esc(k.nombre_maestro),
            '<div class="wa-progress" style="min-width:90px"><span style="width:' + prog + '%"></span></div><small>' + prog + '%</small>',
            terminado ? badge('Terminado', 'ok') : (k.estado === 'Cursando' ? badge('Cursando', 'warn') : badge('Sin inscribir', 'off')),
            k.calificacion !== null && k.calificacion !== undefined ? esc(k.calificacion) : '<span class="text-muted">-</span>',
            esc(k.fecha_terminacion_fmt || fecha(k.fecha_terminacion)),
            k.codigo_certificado ? '<button class="btn btn-sm btn-success wa-pill" onclick="WA.diploma(' + k.id_curso + ')"><i class="fas fa-award mr-1"></i>Ver</button>' : '<span class="text-muted small">-</span>'
          ];
        })
      ) + '</div>';

    shell('Kardex academico', 'Solo se muestran cursos terminados en tu perfil y diplomas.', body,
      '<button class="btn btn-outline-primary wa-pill" onclick="window.print()"><i class="fas fa-print mr-1"></i>Imprimir</button>');
  }

  // ---------- Kardex del instructor ----------
  async function initKardexInstructor() {
    var r = await Api.instructorKardex();
    var d = r.data;
    var alumnos = d.alumnos || [];

    var body =
      '<div class="wa-card wa-card-pad mb-3 d-flex justify-content-between align-items-center flex-wrap">' +
        '<h5 class="font-weight-bold mb-0"><i class="fas fa-user-graduate text-primary mr-2"></i>Alumnos en mis cursos</h5>' +
        '<input id="waFiltroKardex" class="form-control mt-2 mt-sm-0" style="max-width:280px" placeholder="Filtrar por alumno o curso">' +
      '</div>' +
      '<div class="wa-card" id="waTablaKardex">' + tablaKardexInstructor(alumnos) + '</div>';

    shell('Kardex de alumnos', 'Estudiantes inscritos en tus cursos, calificaciones y diplomas.', body,
      '<a href="ventas.html" class="btn btn-outline-primary wa-pill">Ventas</a>');

    q('#waFiltroKardex').addEventListener('input', function (e) {
      var t = e.target.value.toLowerCase();
      var filtrados = alumnos.filter(function (a) {
        return (a.alumno + ' ' + a.curso + ' ' + a.email).toLowerCase().indexOf(t) !== -1;
      });
      q('#waTablaKardex').innerHTML = tablaKardexInstructor(filtrados);
    });
  }

  function tablaKardexInstructor(alumnos) {
    return table(
      ['Alumno', 'Curso', 'Niveles', 'Progreso', 'Estado', 'Calificacion', 'Terminado', 'Diploma'],
      alumnos.map(function (a) {
        var prog = Number(a.progreso || 0);
        return [
          '<strong>' + esc(a.alumno) + '</strong><div class="small text-muted">' + esc(a.email) + '</div>',
          esc(a.curso),
          val(a.niveles_completados, 0) + ' / ' + val(a.total_niveles, a.num_niveles),
          '<div class="wa-progress" style="min-width:80px"><span style="width:' + prog + '%"></span></div><small>' + prog + '%</small>',
          a.estado === 'completo' ? badge('Completo', 'ok') : badge('En curso', 'warn'),
          esc(val(a.calificacion_fmt, a.calificacion)),
          esc(a.fecha_terminacion_fmt || fecha(a.fecha_terminacion)),
          a.codigo_certificado ? '<span class="small text-success">' + esc(a.codigo_certificado) + '</span>' : '<span class="text-muted small">Pendiente</span>'
        ];
      })
    );
  }

  // ---------- Ventas del instructor ----------
  async function initVentas() {
    var body =
      '<div class="wa-card wa-card-pad mb-3">' +
        '<div class="d-flex justify-content-between align-items-end flex-wrap">' +
          '<div class="wa-tabs mb-2" id="waVistaTabs">' +
            '<button class="wa-tab active" data-vista="resumen">Resumen por curso</button>' +
            '<button class="wa-tab" data-vista="detalle">Detalle de compras</button>' +
          '</div>' +
          '<form id="waFechas" class="form-inline">' +
            '<label class="small mr-1">Desde</label><input name="desde" type="date" class="form-control form-control-sm mr-2">' +
            '<label class="small mr-1">Hasta</label><input name="hasta" type="date" class="form-control form-control-sm mr-2">' +
            '<button class="btn btn-sm btn-primary" type="submit">Filtrar</button>' +
          '</form>' +
        '</div>' +
      '</div>' +
      '<div class="wa-card"><div class="wa-card-pad pb-0 d-flex justify-content-between"><h5 class="font-weight-bold mb-3"><i class="fas fa-chart-line text-success mr-2"></i>Reporte de ventas</h5><span id="waTotal" class="font-weight-bold text-success"></span></div><div id="waVentas"></div></div>';

    shell('Ventas de mis cursos', 'Dos vistas del reporte: resumen por curso y detalle de compras.', body);
    cargarVentas();

    qa('#waVistaTabs .wa-tab').forEach(function (b) {
      b.addEventListener('click', function () {
        qa('#waVistaTabs .wa-tab').forEach(function (x) { x.classList.remove('active'); });
        b.classList.add('active');
        S.vista = b.getAttribute('data-vista');
        cargarVentas();
      });
    });

    q('#waFechas').addEventListener('submit', function (e) {
      e.preventDefault();
      cargarVentas();
    });
  }

  function cargarVentas() {
    var f = new FormData(q('#waFechas'));
    var desde = f.get('desde') || '';
    var hasta = f.get('hasta') || '';
    Api.instructorVentas(S.vista, desde, hasta).then(function (r) {
      var d = r.data;
      var filas = d.filas || [];
      q('#waTotal').textContent = 'Total: ' + (d.total_fmt || money(d.total_ingresos));
      if (S.vista === 'detalle') {
        q('#waVentas').innerHTML = table(
          ['Fecha', 'Alumno', 'Curso', 'Metodo', 'Monto', 'Estado', 'Referencia'],
          filas.map(function (x) {
            return [esc(x.fecha_creacion_fmt || fecha(x.fecha_creacion)), esc(x.alumno) + '<div class="small text-muted">' + esc(x.email) + '</div>', esc(x.curso), esc(x.metodo_pago), esc(x.monto_fmt || money(x.monto)), esc(x.estado), esc(val(x.referencia || x.paypal_order_id))];
          })
        );
      } else {
        q('#waVentas').innerHTML = table(
          ['Curso', 'Precio', 'Compras', 'Alumnos', 'Ingresos'],
          filas.map(function (x) {
            return ['<strong>' + esc(x.curso) + '</strong>', esc(x.costo_total_fmt || money(x.costo_total)), val(x.total_compras, 0), val(x.total_alumnos, 0), '<span class="font-weight-bold text-success">' + esc(x.total_ingresos_fmt || money(x.total_ingresos)) + '</span>'];
          })
        );
      }
    }).catch(apiError);
  }

  // ---------- Administrador ----------
  async function initAdmin() {
    var body =
      '<div class="wa-tabs mb-3" id="waAdminTabs">' +
        '<button class="wa-tab active" data-tab="moderacion">Moderacion de comentarios</button>' +
        '<button class="wa-tab" data-tab="categorias">Categorias</button>' +
        '<button class="wa-tab" data-tab="usuarios">Usuarios</button>' +
      '</div><div id="waAdminBody"></div>';

    shell('Panel de administrador', 'Moderacion, categorias y control de usuarios.', body,
      '<a href="reportesUsuarios.html" class="btn btn-outline-primary wa-pill"><i class="fas fa-users mr-1"></i>Reporte de usuarios</a>');

    qa('#waAdminTabs .wa-tab').forEach(function (b) {
      b.addEventListener('click', function () {
        qa('#waAdminTabs .wa-tab').forEach(function (x) { x.classList.remove('active'); });
        b.classList.add('active');
        cargarAdminTab(b.getAttribute('data-tab'));
      });
    });
    cargarAdminTab('moderacion');
  }

  function cargarAdminTab(tab) {
    var host = q('#waAdminBody');
    host.innerHTML = '<div class="wa-card wa-card-pad text-muted"><i class="fas fa-spinner fa-spin mr-2"></i>Cargando...</div>';
    if (tab === 'moderacion') {
      Api.adminComentariosReportados().then(function (r) {
        var cs = r.data.comentarios || [];
        host.innerHTML = '<div class="wa-card"><div class="wa-card-pad pb-0"><h5 class="font-weight-bold mb-1">Comentarios reportados</h5>' +
          '<p class="text-muted small">Elimina con causa obligatoria y define la leyenda sustituta que vera la comunidad.</p></div>' +
          table(['Comentario', 'Autor', 'Curso', 'Motivo', 'Reportado', 'Estado', 'Accion'], cs.map(function (c) {
            return [
              '<div style="max-width:260px">' + esc(c.comentario) + '</div>',
              esc(c.autor),
              esc(c.curso),
              esc(val(c.motivo_reporte)),
              esc(c.fecha_reporte_fmt || fecha(c.fecha_reporte)),
              Number(c.eliminado) === 1 ? badge('Eliminado', 'off') : badge('Pendiente', 'warn'),
              Number(c.eliminado) === 1
                ? '<span class="small text-muted">' + esc(val(c.causa_eliminacion)) + '</span>'
                : '<button class="btn btn-sm btn-danger" onclick="WA.eliminarComentario(' + c.id + ')"><i class="fas fa-trash mr-1"></i>Eliminar</button>'
            ];
          })) + '</div>';
      }).catch(function (e) { host.innerHTML = '<div class="wa-card wa-card-pad text-danger">' + esc(e.message) + '</div>'; });
    } else if (tab === 'categorias') {
      Promise.all([Api.adminCategorias(true), Api.categorias()]).then(function () {
        return Api.adminCategorias(true);
      }).then(function (r) {
        var cats = r.data.categorias || [];
        host.innerHTML =
          '<div class="row"><div class="col-12 col-lg-5 mb-4"><div class="wa-card wa-card-pad">' +
            '<h5 class="font-weight-bold mb-3">Nueva categoria</h5>' +
            '<form id="waFormCategoria"><div class="form-group"><label class="small font-weight-bold">Nombre</label><input name="nombre" class="form-control" required></div>' +
            '<div class="form-group"><label class="small font-weight-bold">Descripcion</label><textarea name="descripcion" class="form-control" rows="2"></textarea></div>' +
            '<button class="btn btn-primary btn-block" type="submit"><i class="fas fa-plus mr-1"></i>Crear categoria</button></form>' +
          '</div></div><div class="col-12 col-lg-7 mb-4"><div class="wa-card">' +
            '<div class="wa-card-pad pb-0"><h5 class="font-weight-bold mb-3">Categorias registradas</h5></div>' +
            table(['Categoria', 'Descripcion', 'Estado', 'Acciones'], cats.map(function (c) {
              return [
                '<strong>' + esc(c.nombre) + '</strong>',
                esc(val(c.descripcion)),
                Number(c.activo) === 1 ? badge('Activa', 'ok') : badge('Inactiva', 'off'),
                '<button class="btn btn-sm btn-light border mr-1" onclick="WA.editarCategoria(' + c.id + ',\'' + esc(c.nombre).replace(/'/g, "\\'") + '\',\'' + esc(c.descripcion || '').replace(/'/g, "\\'") + '\')"><i class="fas fa-edit"></i></button>' +
                (Number(c.activo) === 1 ? '<button class="btn btn-sm btn-outline-danger" onclick="WA.eliminarCategoria(' + c.id + ')"><i class="fas fa-trash"></i></button>' : '')
              ];
            })) + '</div></div></div>';

        q('#waFormCategoria').addEventListener('submit', function (e) {
          e.preventDefault();
          var f = new FormData(e.target);
          Api.adminCrearCategoria(f.get('nombre'), f.get('descripcion')).then(function () {
            mostrarToast('Categoria creada correctamente.');
            cargarAdminTab('categorias');
          }).catch(apiError);
        });
      }).catch(function (e) { host.innerHTML = '<div class="wa-card wa-card-pad text-danger">' + esc(e.message) + '</div>'; });
    } else {
      Api.adminUsuarios().then(function (r) {
        var us = r.data.usuarios || [];
        host.innerHTML = '<div class="wa-card"><div class="wa-card-pad pb-0"><h5 class="font-weight-bold mb-1">Usuarios de la plataforma</h5>' +
          '<p class="text-muted small">Bloquea o desbloquea estudiantes e instructores. Los administradores no pueden bloquearse a si mismos.</p></div>' +
          table(['Usuario', 'Correo', 'Rol', 'Registro', 'Estado', 'Accion'], us.map(function (u) {
            var activo = Number(u.activo) === 1;
            return [
              '<strong>' + esc(u.nombre + ' ' + u.apellido) + '</strong>',
              esc(u.email),
              esc(u.rol),
              esc(u.fecha_registro_fmt || fecha(u.fecha_registro)),
              activo ? badge('Activo', 'ok') : badge('Bloqueado', 'off'),
              u.rol === 'administrador' ? '<span class="small text-muted">-</span>' :
                '<button class="btn btn-sm ' + (activo ? 'btn-outline-danger' : 'btn-outline-success') + '" onclick="WA.cambiarBloqueo(' + u.id + ',' + (activo ? 0 : 1) + ')">' +
                (activo ? '<i class="fas fa-ban mr-1"></i>Bloquear' : '<i class="fas fa-check mr-1"></i>Desbloquear') + '</button>'
            ];
          })) + '</div>';
      }).catch(function (e) { host.innerHTML = '<div class="wa-card wa-card-pad text-danger">' + esc(e.message) + '</div>'; });
    }
  }

  // ---------- Reporte de usuarios (admin) ----------
  async function initReporteUsuarios() {
    var body =
      '<div class="wa-card wa-card-pad mb-3">' +
        '<form id="waFormReporte" class="form-row align-items-end">' +
          '<div class="col-12 col-md-3 mb-2"><label class="small font-weight-bold mb-1">Tipo de usuario</label>' +
            '<select name="tipo" class="form-control"><option value="estudiante">Estudiantes</option><option value="instructor">Instructores</option></select></div>' +
          '<div class="col-12 col-md-6 mb-2"><label class="small font-weight-bold mb-1">Buscar</label>' +
            '<input name="q" class="form-control" placeholder="Nombre, apellido o correo"></div>' +
          '<div class="col-12 col-md-3 mb-2"><button class="btn btn-primary btn-block" type="submit"><i class="fas fa-filter mr-1"></i>Generar reporte</button></div>' +
        '</form>' +
      '</div>' +
      '<div class="wa-card" id="waReporte"></div>';

    shell('Reporte de usuarios', 'Estudiantes e instructores con filtros, moneda y fechas formateadas.', body);
    cargarReporteUsuarios();

    q('#waFormReporte').addEventListener('submit', function (e) {
      e.preventDefault();
      cargarReporteUsuarios();
    });
  }

  function cargarReporteUsuarios() {
    var f = new FormData(q('#waFormReporte'));
    var tipo = f.get('tipo');
    var qx = f.get('q') || '';
    Api.reporteUsuarios(tipo, qx).then(function (r) {
      var filas = r.data.reporte || [];
      var host = q('#waReporte');
      if (tipo === 'estudiante') {
        host.innerHTML = '<div class="wa-card-pad pb-0"><h5 class="font-weight-bold mb-3">Estudiantes (' + filas.length + ')</h5></div>' + table(
          ['Estudiante', 'Correo', 'Inscritos', 'Completados', 'Gasto total', 'Promedio', 'Registro', 'Estado'],
          filas.map(function (u) {
            return [
              '<strong>' + esc(u.nombre + ' ' + u.apellido) + '</strong>',
              esc(u.email),
              val(u.cursos_inscritos, 0),
              val(u.cursos_completados, 0),
              '<span class="font-weight-bold text-success">' + esc(u.gasto_total_fmt || money(u.gasto_total)) + '</span>',
              u.promedio !== null && u.promedio !== undefined ? esc(u.promedio) + ' / 5' : '<span class="text-muted">-</span>',
              esc(u.fecha_registro_fmt || fecha(u.fecha_registro)),
              Number(u.activo) === 1 ? badge('Activo', 'ok') : badge('Bloqueado', 'off')
            ];
          })
        );
      } else {
        host.innerHTML = '<div class="wa-card-pad pb-0"><h5 class="font-weight-bold mb-3">Instructores (' + filas.length + ')</h5></div>' + table(
          ['Instructor', 'Correo', 'Cursos', 'Alumnos', 'Ventas', 'Ingresos', 'Promedio', 'Estado'],
          filas.map(function (u) {
            return [
              '<strong>' + esc(u.nombre + ' ' + u.apellido) + '</strong>',
              esc(u.email),
              val(u.cursos_publicados, 0),
              val(u.total_alumnos, 0),
              val(u.total_ventas, 0),
              '<span class="font-weight-bold text-success">' + esc(u.ingresos_fmt || money(u.ingresos)) + '</span>',
              u.promedio !== null && u.promedio !== undefined ? esc(u.promedio) + ' / 5' : '<span class="text-muted">-</span>',
              Number(u.activo) === 1 ? badge('Activo', 'ok') : badge('Bloqueado', 'off')
            ];
          })
        );
      }
    }).catch(function (e) { q('#waReporte').innerHTML = '<div class="wa-card-pad text-danger">' + esc(e.message) + '</div>'; });
  }

  // ---------- Mensajeria ----------
  async function initMensajes() {
    var res = await Api.contactos();
    S.contactos = res.data.contactos || [];

    var extra = [];
    try {
      if (S.user.rol === 'estudiante') {
        var cr = await Api.cursos({ limite: 100 });
        (cr.data.cursos || []).forEach(function (c) {
          if (!S.user || Number(c.id_instructor) === Number(S.user.id)) return;
          if (!extra.some(function (x) { return Number(x.id) === Number(c.id_instructor); })) {
            extra.push({ id: Number(c.id_instructor), nombre: c.nombre_maestro, rol: 'instructor', foto_perfil: c.foto_maestro, no_leidos: 0 });
          }
        });
      } else if (S.user.rol === 'instructor') {
        var kr = await Api.instructorKardex();
        (kr.data.alumnos || []).forEach(function (a) {
          if (!extra.some(function (x) { return Number(x.id) === Number(a.id_estudiante); })) {
            extra.push({ id: Number(a.id_estudiante), nombre: a.alumno, rol: 'estudiante', foto_perfil: null, no_leidos: 0 });
          }
        });
      }
    } catch (e) { /* sin contactos adicionales */ }

    S.contactos = S.contactos.concat(extra.filter(function (x) {
      return !S.contactos.some(function (c) { return Number(c.id) === Number(x.id); });
    }));

    var body =
      '<div class="wa-chat">' +
        '<div class="wa-chat-list" id="waListaContactos"></div>' +
        '<div class="wa-chat-panel">' +
          '<div class="wa-chat-head" id="waChatHead"><div class="text-muted small">Selecciona una conversacion</div></div>' +
          '<div class="wa-chat-body" id="waChatBody"><div class="wa-empty"><i class="fas fa-comments fa-2x mb-2"></i><br>Elige un contacto para comenzar.</div></div>' +
          '<form id="waChatForm" class="wa-chat-form d-none">' +
            '<input type="file" name="imagen" accept="image/*" class="d-none" id="waImagenChat">' +
            '<button type="button" class="btn btn-light border" id="waBtnImagen" title="Adjuntar imagen"><i class="fas fa-image"></i></button>' +
            '<input name="mensaje" class="form-control" id="waMensajeTexto" placeholder="Escribe un mensaje..." autocomplete="off">' +
            '<button class="btn btn-primary" type="submit"><i class="fas fa-paper-plane"></i></button>' +
          '</form>' +
        '</div>' +
      '</div>';

    shell('Mensajes privados', 'Conversaciones de texto e imagenes con alumnos e instructores.', body);
    renderContactos();

    q('#waBtnImagen').addEventListener('click', function () { q('#waImagenChat').click(); });
    q('#waChatForm').addEventListener('submit', function (e) {
      e.preventDefault();
      if (!S.activo) return;
      var txt = q('#waMensajeTexto').value.trim();
      var file = q('#waImagenChat').files[0];
      if (!txt && !file) { mostrarToast('Escribe un mensaje o adjunta una imagen.', 'info'); return; }
      var fd = new FormData();
      fd.append('id_destinatario', S.activo.id);
      fd.append('mensaje', txt);
      if (file) fd.append('imagen', file);
      var btn = q('#waChatForm button[type="submit"]');
      btn.disabled = true;
      Api.enviarMensaje(fd).then(function () {
        q('#waMensajeTexto').value = '';
        q('#waImagenChat').value = '';
        abrirConversacion(S.activo);
      }).catch(apiError).finally(function () { btn.disabled = false; });
    });
  }

  function renderContactos() {
    var host = q('#waListaContactos');
    if (!S.contactos.length) {
      host.innerHTML = '<div class="wa-empty">No hay contactos disponibles.</div>';
      return;
    }
    host.innerHTML = S.contactos.map(function (c) {
      return '<div class="wa-contact' + (S.activo && Number(S.activo.id) === Number(c.id) ? ' active' : '') + '" onclick="WA.abrirChat(' + c.id + ')">' +
        '<img src="' + esc(avatar(c.foto_perfil)) + '" onerror="this.src=\'anne.jpg\'">' +
        '<div class="flex-grow-1" style="min-width:0"><strong class="d-block text-truncate">' + esc(c.nombre) + '</strong>' +
        '<small class="text-muted d-block text-truncate">' + esc(val(c.ultimo_mensaje, c.rol || 'Nuevo contacto')) + '</small></div>' +
        (Number(c.no_leidos) > 0 ? '<span class="badge badge-danger">' + c.no_leidos + '</span>' : '') +
      '</div>';
    }).join('');
  }

  async function abrirConversacion(contacto) {
    S.activo = contacto;
    renderContactos();
    q('#waChatHead').innerHTML = '<img src="' + esc(avatar(contacto.foto_perfil)) + '" style="width:40px;height:40px;border-radius:50%;object-fit:cover" onerror="this.src=\'anne.jpg\'">' +
      '<div><strong>' + esc(contacto.nombre) + '</strong><div class="small text-muted">' + esc(contacto.rol || '') + '</div></div>';
    q('#waChatBody').innerHTML = '<div class="wa-empty"><i class="fas fa-spinner fa-spin"></i></div>';
    q('#waChatForm').classList.remove('d-none');
    try {
      var r = await Api.conversacion(contacto.id);
      var msgs = Array.isArray(r.data) ? r.data : (r.data.mensajes || []);
      q('#waChatBody').innerHTML = msgs.length ? msgs.map(function (m) {
        var texto = m.mensaje || '';
        var imgSrc = m.imagen || '';

        // Compatibilidad con mensajes antiguos que guardaron el <img> o el
        // data URI completo dentro del campo de texto.
        var etiqueta = texto.match(/^\s*<img\b[^>]*?src\s*=\s*["']?([^"'\s>]+)/i);
        if (etiqueta) {
          imgSrc = etiqueta[1];
          texto = '';
        } else if (/^data:image\//i.test(texto.trim())) {
          imgSrc = texto.trim();
          texto = '';
        }

        return '<div class="wa-msg' + (m.es_propio ? ' mine' : '') + '">' +
          (texto ? esc(texto) : '') +
          (imgSrc ? '<img src="' + esc(imgSrc) + '" alt="imagen adjunta">' : '') +
          '<small>' + esc(m.fecha_envio ? fechaHora(m.fecha_envio) : '') + '</small></div>';
      }).join('') : '<div class="wa-empty">Aun no hay mensajes. Inicia la conversacion.</div>';
      var body = q('#waChatBody');
      body.scrollTop = body.scrollHeight;
      Api.marcarLeido(contacto.id).catch(function () {});
    } catch (e) {
      q('#waChatBody').innerHTML = '<div class="wa-empty text-danger">' + esc(e.message) + '</div>';
    }
  }

  // ---------- Pago ----------
  async function initPago() {
    var idCurso = Number(queryParam('id_curso') || queryParam('id')) || 2;
    S.cursoId = idCurso;
    var token = queryParam('token') || queryParam('orderID');

    // Regreso desde PayPal: capturar la orden.
    if (token) {
      var pendiente = sessionStorage.getItem('wa_paypal_curso');
      var cursoCaptura = Number(pendiente) || idCurso;
      shell('Confirmando pago', 'Estamos capturando tu orden de PayPal...', '<div class="wa-card wa-card-pad text-center"><i class="fas fa-spinner fa-spin fa-2x mb-3 text-primary"></i><p>No cierres esta ventana.</p></div>');
      try {
        await Api.paypalCapturar(token, cursoCaptura);
        sessionStorage.removeItem('wa_paypal_curso');
        mostrarToast('Pago con PayPal aprobado. Curso desbloqueado.');
        setTimeout(function () { window.location.href = 'kardex.html'; }, 1200);
      } catch (e) {
        apiError(e);
        setTimeout(function () { window.location.href = 'pago.html?id_curso=' + cursoCaptura; }, 1600);
      }
      return;
    }

    var r = await Api.cursoDetalle(idCurso);
    var c = r.data.curso;
    S.curso = c;

    var body =
      '<div class="row">' +
        '<div class="col-12 col-lg-5 mb-4"><div class="wa-card">' +
          '<img src="' + esc(courseImage(c)) + '" style="width:100%;height:190px;object-fit:cover" onerror="this.src=\'WhiteArt.png\'">' +
          '<div class="wa-card-pad"><h5 class="font-weight-bold mb-1">' + esc(c.titulo) + '</h5>' +
          '<p class="text-muted small mb-2">' + esc(c.nombre_maestro) + ' · ' + esc(val(c.categoria, 'General')) + '</p>' +
          '<p class="mb-2">' + esc(String(c.descripcion || '').slice(0, 160)) + '</p>' +
          '<div class="d-flex justify-content-between"><span class="text-muted">Total a pagar</span><span class="wa-price h5 mb-0">' + esc(c.costo_total_fmt || money(c.costo_total)) + '</span></div></div>' +
        '</div></div>' +
        '<div class="col-12 col-lg-7 mb-4"><div class="wa-card wa-card-pad">' +
          '<h5 class="font-weight-bold mb-3"><i class="fas fa-credit-card text-primary mr-2"></i>Forma de pago</h5>' +
          '<div class="wa-tabs mb-3" id="waPagoTabs">' +
            '<button class="wa-tab active" data-metodo="paypal">PayPal</button>' +
            '<button class="wa-tab" data-metodo="tarjeta">Tarjeta</button>' +
            '<button class="wa-tab" data-metodo="transferencia">Transferencia</button>' +
          '</div>' +
          '<div id="waPagoPanel"></div>' +
        '</div></div>' +
      '</div>';

    shell('Pago del curso', 'Elige PayPal (Orders v2) o un pago simulado con tarjeta o transferencia.', body,
      '<a href="' + detalleHref(c.id) + '" class="btn btn-light border wa-pill">Volver al curso</a>');

    qa('#waPagoTabs .wa-tab').forEach(function (b) {
      b.addEventListener('click', function () {
        qa('#waPagoTabs .wa-tab').forEach(function (x) { x.classList.remove('active'); });
        b.classList.add('active');
        renderPagoPanel(b.getAttribute('data-metodo'));
      });
    });
    renderPagoPanel('paypal');
  }

  function renderPagoPanel(metodo) {
    var panel = q('#waPagoPanel');
    if (metodo === 'paypal') {
      panel.innerHTML = '<div class="alert alert-info small mb-3"><i class="fas fa-info-circle mr-1"></i>Seras redirigido a PayPal para aprobar el pago con tus credenciales sandbox o reales. Al volver, la orden se captura automaticamente en el servidor.</div>' +
        '<button class="btn btn-primary btn-block py-2" id="waBtnPayPal"><i class="fab fa-paypal mr-2"></i>Pagar con PayPal</button>';
      q('#waBtnPayPal').addEventListener('click', pagarPayPal);
    } else if (metodo === 'tarjeta') {
      panel.innerHTML =
        '<div class="alert alert-warning small mb-3"><i class="fas fa-flask mr-1"></i>Pago de demostracion: no se cobra dinero real. Los datos se validan en el navegador.</div>' +
        '<form id="waFormTarjeta">' +
          '<div class="form-group"><label class="small font-weight-bold">Numero de tarjeta</label><input name="numero" class="form-control" inputmode="numeric" maxlength="19" placeholder="4111 1111 1111 1111" required></div>' +
          '<div class="form-row"><div class="col-7 form-group"><label class="small font-weight-bold">Titular</label><input name="titular" class="form-control" required></div>' +
          '<div class="col-5 form-group"><label class="small font-weight-bold">Vencimiento</label><input name="vence" class="form-control" placeholder="MM/AA" maxlength="5" required></div></div>' +
          '<div class="form-row"><div class="col-6 form-group"><label class="small font-weight-bold">CVV</label><input name="cvv" class="form-control" inputmode="numeric" maxlength="4" required></div>' +
          '<div class="col-6 form-group d-flex align-items-end"><button class="btn btn-success btn-block" type="submit">Pagar ahora</button></div></div>' +
        '</form>';
      q('#waFormTarjeta').addEventListener('submit', function (e) {
        e.preventDefault();
        var f = new FormData(e.target);
        var num = String(f.get('numero')).replace(/\s/g, '');
        var cvv = String(f.get('cvv'));
        if (!/^\d{13,19}$/.test(num)) { mostrarToast('El numero de tarjeta no es valido.', 'error'); return; }
        if (!/^\d{3,4}$/.test(cvv)) { mostrarToast('El CVV no es valido.', 'error'); return; }
        if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(String(f.get('vence')))) { mostrarToast('Usa el formato MM/AA para el vencimiento.', 'error'); return; }
        var referencia = 'TARJETA-' + num.slice(-4) + '-' + String(f.get('titular')).slice(0, 20);
        pagarSimulado('tarjeta', referencia, e.target);
      });
    } else {
      panel.innerHTML =
        '<div class="alert alert-info small mb-3"><i class="fas fa-university mr-1"></i>Transferencia bancaria simulada. Registra tu referencia para validar el pago.</div>' +
        '<div class="p-3 mb-3 rounded" style="background:#f8fafc;border:1px dashed #cbd5e1">' +
          '<div class="small"><strong>Banco:</strong> WhiteArt Banco (demo)</div>' +
          '<div class="small"><strong>CLABE:</strong> 0123 4567 8901 2345 67</div>' +
          '<div class="small"><strong>Beneficiario:</strong> WhiteArt S.A. de C.V.</div>' +
        '</div>' +
        '<form id="waFormTransferencia">' +
          '<div class="form-group"><label class="small font-weight-bold">Referencia / folio</label><input name="referencia" class="form-control" placeholder="Ej. SPEI-2026-001" required></div>' +
          '<button class="btn btn-success btn-block" type="submit"><i class="fas fa-check mr-1"></i>Registrar transferencia</button>' +
        '</form>';
      q('#waFormTransferencia').addEventListener('submit', function (e) {
        e.preventDefault();
        var f = new FormData(e.target);
        pagarSimulado('transferencia', String(f.get('referencia')), e.target);
      });
    }
  }

  function pagarSimulado(metodo, referencia, form) {
    var btn = q('button[type="submit"]', form);
    if (btn) btn.disabled = true;
    Api.registrarPago({ id_curso: S.cursoId, metodo_pago: metodo, referencia: referencia }).then(function (r) {
      mostrarToast(r.mensaje || 'Pago registrado correctamente.');
      setTimeout(function () { window.location.href = 'kardex.html'; }, 1200);
    }).catch(function (e) { apiError(e); if (btn) btn.disabled = false; });
  }

  function pagarPayPal() {
    var btn = q('#waBtnPayPal');
    if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fas fa-spinner fa-spin mr-2"></i>Creando orden...'; }
    Api.paypalCrearOrden(S.cursoId).then(function (r) {
      var orden = r.data || {};
      var link = (orden.links || []).filter(function (l) { return l.rel === 'approve' || l.rel === 'payer-action'; })[0];
      var url = link && link.href;
      if (!url) {
        // Algunos entornos devuelven la orden sin links: abrir checkout con el id.
        url = 'https://www.sandbox.paypal.com/checkoutnow?token=' + encodeURIComponent(orden.id || '');
      }
      sessionStorage.setItem('wa_paypal_curso', String(S.cursoId));
      window.location.href = url;
    }).catch(function (e) {
      apiError(e);
      mostrarToast('PayPal no esta disponible en este momento. Puedes pagar con tarjeta o transferencia.', 'info');
      if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fab fa-paypal mr-2"></i>Pagar con PayPal'; }
    });
  }

  // ---------- Crear curso ----------
  async function initCrearCurso() {
    var r = await Api.categorias();
    S.cats = r.data.categorias || [];
    var opciones = S.cats.map(function (c) { return '<option value="' + c.id + '">' + esc(c.nombre) + '</option>'; }).join('');

    var body =
      '<div class="wa-card wa-card-pad">' +
        '<form id="waFormCurso">' +
          '<div class="form-row">' +
            '<div class="col-12 form-group"><label class="small font-weight-bold">Titulo del curso</label><input name="titulo" class="form-control" required maxlength="150"></div>' +
            '<div class="col-12 form-group"><label class="small font-weight-bold">Descripcion</label><textarea name="descripcion" class="form-control" rows="3" required></textarea></div>' +
            '<div class="col-12 col-md-4 form-group"><label class="small font-weight-bold">Categoria</label><select name="id_categoria" class="form-control" required>' + opciones + '</select></div>' +
            '<div class="col-6 col-md-4 form-group"><label class="small font-weight-bold">Costo (MXN)</label><input name="costo_total" type="number" min="1" step="0.01" class="form-control" required></div>' +
            '<div class="col-6 col-md-4 form-group"><label class="small font-weight-bold">Numero de niveles</label><input name="num_niveles" id="waNumNiveles" type="number" min="1" max="10" value="2" class="form-control" required></div>' +
            '<div class="col-12 form-group"><label class="small font-weight-bold">Imagen de portada</label><input name="imagen" type="file" accept="image/*" class="form-control-file"></div>' +
          '</div>' +
          '<hr><h6 class="font-weight-bold mb-3">Contenido de los niveles</h6>' +
          '<div id="waNiveles"></div>' +
          '<div class="d-flex mt-3"><button type="submit" class="btn btn-primary mr-2"><i class="fas fa-upload mr-1"></i>Publicar curso</button>' +
          '<a href="perfilInstructor.html" class="btn btn-light border">Cancelar</a></div>' +
        '</form>' +
      '</div>';

    shell('Crear curso', 'Publica un curso con imagen, niveles y contenido. Aparecera de inmediato en tu perfil.', body);
    renderNivelInputs(2);
    q('#waNumNiveles').addEventListener('input', function (e) {
      renderNivelInputs(Math.max(1, Math.min(10, Number(e.target.value) || 1)));
    });

    q('#waFormCurso').addEventListener('submit', function (e) {
      e.preventDefault();
      var form = e.target;
      var fd = new FormData(form);
      var btn = q('button[type="submit"]', form);
      btn.disabled = true;
      Api.crearCurso(fd).then(function (r) {
        mostrarToast('Curso publicado correctamente.');
        var id = r.data.curso_id;
        setTimeout(function () { window.location.href = 'editarCurso.html?id=' + id; }, 1000);
      }).catch(function (err) { apiError(err); btn.disabled = false; });
    });
  }

  function renderNivelInputs(n) {
    var host = q('#waNiveles');
    if (!host) return;
    var html = '';
    for (var i = 0; i < n; i++) {
      html += '<div class="wa-level"><h6 class="mb-2">Nivel ' + (i + 1) + '</h6>' +
        '<div class="form-row">' +
          '<div class="col-12 col-md-5 form-group mb-2"><input name="niveles[' + i + '][titulo]" class="form-control" placeholder="Titulo del nivel" required></div>' +
          '<div class="col-12 col-md-7 form-group mb-2"><input name="niveles[' + i + '][video_url]" class="form-control" placeholder="URL de video (opcional)"></div>' +
          '<div class="col-12 form-group mb-0"><textarea name="niveles[' + i + '][contenido_texto]" class="form-control" rows="2" placeholder="Contenido o descripcion del nivel"></textarea></div>' +
        '</div></div>';
    }
    host.innerHTML = html;
    q('input[name="num_niveles"]').value = n;
  }

  // ---------- Editar curso ----------
  async function initEditarCurso() {
    var id = Number(queryParam('id')) || 0;
    if (!id) {
      shell('Editar curso', '', '<div class="wa-card wa-card-pad">Selecciona un curso desde tu perfil de instructor. <a href="perfilInstructor.html">Ir al perfil</a></div>');
      return;
    }
    var res = await Promise.all([Api.cursoDetalle(id), Api.categorias()]);
    var c = res[0].data.curso;
    var cats = res[1].data.categorias || [];
    S.curso = c;
    S.cursoId = id;

    var opciones = cats.map(function (x) {
      return '<option value="' + x.id + '"' + (Number(x.id) === Number(c.id_categoria) ? ' selected' : '') + '>' + esc(x.nombre) + '</option>';
    }).join('');

    var body =
      '<div class="wa-card wa-card-pad mb-4">' +
        '<form id="waFormEditarCurso" enctype="multipart/form-data">' +
          '<div class="form-row">' +
            '<div class="col-12 form-group"><label class="small font-weight-bold">Titulo</label><input name="titulo" class="form-control" value="' + esc(c.titulo) + '" required></div>' +
            '<div class="col-12 form-group"><label class="small font-weight-bold">Descripcion</label><textarea name="descripcion" class="form-control" rows="3" required>' + esc(c.descripcion) + '</textarea></div>' +
            '<div class="col-12 col-md-4 form-group"><label class="small font-weight-bold">Categoria</label><select name="id_categoria" class="form-control" required>' + opciones + '</select></div>' +
            '<div class="col-6 col-md-4 form-group"><label class="small font-weight-bold">Costo (MXN)</label><input name="costo_total" type="number" min="1" step="0.01" class="form-control" value="' + esc(c.costo_total) + '" required></div>' +
            '<div class="col-6 col-md-4 form-group"><label class="small font-weight-bold">Nueva portada (opcional)</label><input name="imagen" type="file" accept="image/*" class="form-control-file"></div>' +
          '</div>' +
          '<button type="submit" class="btn btn-primary"><i class="fas fa-save mr-1"></i>Guardar cambios</button>' +
          '<a href="perfilInstructor.html" class="btn btn-light border ml-2">Volver</a>' +
        '</form>' +
      '</div>' +
      '<div class="wa-card wa-card-pad">' +
        '<div class="d-flex justify-content-between align-items-center mb-3"><h5 class="font-weight-bold mb-0">Niveles del curso</h5>' +
        '<button class="btn btn-sm btn-outline-primary wa-pill" onclick="WA.agregarNivel()"><i class="fas fa-plus mr-1"></i>Agregar nivel</button></div>' +
        '<div id="waNivelesCurso"></div>' +
      '</div>';

    shell('Editar curso', 'Los cambios se reflejan en el catalogo, el detalle y los paneles del instructor.', body);
    renderNivelesEdicion(c.niveles || []);

    q('#waFormEditarCurso').addEventListener('submit', function (e) {
      e.preventDefault();
      var fd = new FormData(e.target);
      fd.append('id_curso', id);
      if (!fd.get('imagen') || !fd.get('imagen').name) fd.delete('imagen');
      var btn = q('button[type="submit"]', e.target);
      btn.disabled = true;
      Api.actualizarCurso(fd).then(function () {
        mostrarToast('Curso actualizado correctamente.');
        btn.disabled = false;
      }).catch(function (err) { apiError(err); btn.disabled = false; });
    });
  }

  function renderNivelesEdicion(niveles) {
    var host = q('#waNivelesCurso');
    if (!host) return;
    if (!niveles.length) {
      host.innerHTML = '<p class="text-muted mb-0">Sin niveles. Agrega el primero.</p>';
      return;
    }
    host.innerHTML = niveles.map(function (n) {
      return '<div class="wa-level">' +
        '<div class="d-flex justify-content-between align-items-center mb-2"><h6>Nivel ' + esc(n.numero_nivel) + '</h6>' +
          '<button class="btn btn-sm btn-outline-danger" onclick="WA.borrarNivel(' + S.cursoId + ',' + n.id + ')"><i class="fas fa-trash"></i></button></div>' +
        '<div class="form-row">' +
          '<div class="col-12 col-md-6 form-group mb-2"><input class="form-control wa-nivel-titulo" data-id="' + n.id + '" value="' + esc(n.titulo) + '" placeholder="Titulo"></div>' +
          '<div class="col-12 col-md-6 form-group mb-2"><input class="form-control wa-nivel-video" data-id="' + n.id + '" value="' + esc(n.video_url || '') + '" placeholder="URL de video"></div>' +
          '<div class="col-12 form-group mb-2"><textarea class="form-control wa-nivel-texto" data-id="' + n.id + '" rows="2" placeholder="Contenido">' + esc(n.contenido_texto || '') + '</textarea></div>' +
          '<div class="col-12 col-md-6 form-group mb-0"><input class="form-control wa-nivel-link" data-id="' + n.id + '" value="' + esc(n.link_externo || '') + '" placeholder="Link externo"></div>' +
          '<div class="col-12 col-md-6 form-group mb-0"><button class="btn btn-sm btn-primary btn-block" onclick="WA.guardarNivel(' + n.id + ')"><i class="fas fa-save mr-1"></i>Guardar nivel</button></div>' +
        '</div></div>';
    }).join('');
  }

  // ---------- Reproducir curso / leccion ----------
  async function initReproducir() {
    var id = Number(queryParam('id')) || inferCursoFromPage(S.page);
    S.cursoId = id;
    var res = await Promise.all([Api.cursoDetalle(id), Api.kardex().catch(function () { return { data: { kardex: [] } }; })]);
    var c = res[0].data.curso;
    var kardex = res[1].data.kardex || [];
    S.curso = c;

    var niveles = c.niveles || [];
    var nivelNum = Number(queryParam('nivel')) || inferNivelFromPage(S.page);
    var nivel = niveles.filter(function (n) { return Number(n.numero_nivel) === nivelNum; })[0] || niveles[0] || null;
    S.nivelActual = nivel ? nivel.numero_nivel : 1;

    var fila = kardex.filter(function (k) { return Number(k.id_curso) === Number(id); })[0];
    var progreso = fila ? Number(fila.progreso || 0) : 0;

    var indice = niveles.indexOf(nivel);
    var prev = indice > 0 ? niveles[indice - 1] : null;
    var next = indice !== -1 && indice < niveles.length - 1 ? niveles[indice + 1] : null;

    var media = '';
    if (nivel) {
      if (nivel.video_url) {
        media = '<div class="embed-responsive embed-responsive-16by9 mb-3"><iframe class="embed-responsive-item" src="' + esc(nivel.video_url) + '" allowfullscreen></iframe></div>';
      } else if (nivel.link_externo) {
        media = '<a class="btn btn-outline-primary mb-3" target="_blank" rel="noopener" href="' + esc(nivel.link_externo) + '"><i class="fas fa-external-link-alt mr-1"></i>Abrir material externo</a>';
      }
    }

    var body = nivel
      ? '<div class="wa-card wa-card-pad mb-3">' +
          '<div class="d-flex justify-content-between align-items-center flex-wrap mb-2">' +
            '<div><span class="badge badge-primary">Nivel ' + esc(nivel.numero_nivel) + '</span>' +
            '<h4 class="font-weight-bold mt-2 mb-0">' + esc(nivel.titulo) + '</h4>' +
            '<p class="text-muted mb-0">' + esc(c.titulo) + ' · ' + esc(c.nombre_maestro) + '</p></div>' +
            '<div class="text-right"><div class="wa-progress mt-2" style="min-width:140px"><span style="width:' + progreso + '%"></span></div><small class="text-muted">' + progreso + '% completado</small></div>' +
          '</div>' +
          media +
          '<p>' + esc(val(nivel.contenido_texto, 'Este nivel no tiene contenido de texto; usa el video o el material externo.')) + '</p>' +
          (nivel.archivo_pdf ? '<a href="' + esc(nivel.archivo_pdf) + '" target="_blank" class="btn btn-outline-danger btn-sm mb-2" rel="noopener"><i class="fas fa-file-pdf mr-1"></i>Material PDF</a>' : '') +
          '<div class="d-flex flex-wrap mt-2">' +
            (prev ? '<a href="' + reproHref(id, prev.numero_nivel) + '" class="btn btn-light border mr-2 mb-2"><i class="fas fa-arrow-left mr-1"></i>Nivel anterior</a>' : '') +
            '<button class="btn btn-success mr-2 mb-2" onclick="WA.completarNivel(' + id + ',' + nivel.id + ')"><i class="fas fa-check mr-1"></i>Marcar nivel como completado</button>' +
            (next ? '<a href="' + reproHref(id, next.numero_nivel) + '" class="btn btn-primary mb-2">Siguiente nivel<i class="fas fa-arrow-right ml-1"></i></a>' : '') +
          '</div>' +
          (fila && fila.codigo_certificado ? '<div class="alert alert-success mt-3 mb-0"><i class="fas fa-award mr-1"></i>Curso completado. Codigo de certificado: <strong>' + esc(fila.codigo_certificado) + '</strong> <button class="btn btn-sm btn-success ml-2" onclick="WA.diploma(' + id + ')">Ver diploma</button></div>' : '') +
        '</div>'
      : '<div class="wa-card wa-card-pad wa-empty">Este curso aun no tiene niveles publicados.</div>';

    shell('Reproductor del curso', 'Contenido por niveles, avance y certificado automatico.', body,
      '<a href="' + detalleHref(id) + '" class="btn btn-light border wa-pill">Volver a la informacion</a>');
  }

  function inferCursoFromPage(page) {
    page = page.toLowerCase();
    if (page.indexOf('ilustracion') !== -1) return 1;
    if (page.indexOf('foto') !== -1) return 3;
    if (page.indexOf('poesia') !== -1) return 4;
    if (page.indexOf('pintura') !== -1) return 5;
    return 2;
  }

  function inferNivelFromPage(page) {
    var m = page.match(/(\d)\.html$/);
    if (page.indexOf('ilustracion2') !== -1 || page.indexOf('foto2') !== -1 || page.indexOf('poesia2') !== -1 || page.indexOf('pintura2') !== -1 || page.indexOf('3d') !== -1) return 2;
    if (m) return Number(m[1]);
    return 1;
  }

  // ==================================================================
  // Acciones globales expuestas al HTML generado
  // ==================================================================

  var WA = {
    async toggleLike(id, btn) {
      try {
        var r = await Api.like(id);
        var fav = r.data.favorito;
        if (btn) {
          var conTexto = /Me gusta|En favoritos/.test(btn.textContent);
          btn.innerHTML = '<i class="' + (fav ? 'fas' : 'far') + ' fa-heart mr-1"></i>' +
            (conTexto ? (fav ? 'En favoritos' : 'Me gusta') : '');
        }
        mostrarToast(r.mensaje || 'Favoritos actualizado.');
      } catch (e) { apiError(e); }
    },

    async reportar(id) {
      var data = await waModal({
        title: 'Reportar comentario',
        bodyHtml: '<p class="small text-muted">Explica brevemente por que este comentario infringe las normas.</p>' +
          '<textarea name="motivo" class="form-control" rows="3" placeholder="Motivo del reporte" required></textarea>',
        okLabel: 'Enviar reporte',
        collect: true
      });
      if (!data) return;
      if (!data.motivo || !data.motivo.trim()) { mostrarToast('El motivo es obligatorio.', 'error'); return; }
      try {
        await Api.reportarComentario(id, data.motivo.trim());
        mostrarToast('Comentario reportado. El administrador lo revisara.');
      } catch (e) { apiError(e); }
    },

    async borrarCurso(id) {
      var ok = await confirmar('¿Dar de baja logica este curso? Dejara de mostrarse en el catalogo, pero se conserva el historial.', 'Dar de baja', true);
      if (!ok) return;
      try {
        await Api.eliminarCurso(id);
        mostrarToast('Curso dado de baja correctamente.');
        setTimeout(function () { location.reload(); }, 800);
      } catch (e) { apiError(e); }
    },

    async eliminarComentario(id) {
      var data = await waModal({
        title: 'Eliminar comentario reportado',
        bodyHtml:
          '<div class="form-group"><label class="small font-weight-bold">Causa de la eliminacion *</label>' +
          '<input name="causa" class="form-control" placeholder="Ej. Lenguaje ofensivo" required></div>' +
          '<div class="form-group mb-0"><label class="small font-weight-bold">Leyenda sustituta</label>' +
          '<input name="leyenda" class="form-control" placeholder="Texto que vera la comunidad"></div>',
        okLabel: 'Eliminar comentario',
        danger: true,
        collect: true
      });
      if (!data) return;
      if (!data.causa || !data.causa.trim()) { mostrarToast('La causa es obligatoria.', 'error'); return; }
      try {
        await Api.adminEliminarComentario(id, data.causa.trim(), (data.leyenda || '').trim());
        mostrarToast('Comentario eliminado y causa registrada.');
        cargarAdminTab('moderacion');
      } catch (e) { apiError(e); }
    },

    async editarCategoria(id, nombre, descripcion) {
      var data = await waModal({
        title: 'Editar categoria',
        bodyHtml:
          '<div class="form-group"><label class="small font-weight-bold">Nombre</label>' +
          '<input name="nombre" class="form-control" value="' + esc(nombre) + '" required></div>' +
          '<div class="form-group mb-0"><label class="small font-weight-bold">Descripcion</label>' +
          '<textarea name="descripcion" class="form-control" rows="2">' + esc(descripcion) + '</textarea></div>',
        okLabel: 'Guardar',
        collect: true
      });
      if (!data) return;
      try {
        await Api.adminEditarCategoria(id, data.nombre, data.descripcion);
        mostrarToast('Categoria actualizada correctamente.');
        cargarAdminTab('categorias');
      } catch (e) { apiError(e); }
    },

    async eliminarCategoria(id) {
      var ok = await confirmar('¿Dar de baja esta categoria? Los cursos existentes conservan su historial.', 'Dar de baja', true);
      if (!ok) return;
      try {
        await Api.adminEliminarCategoria(id);
        mostrarToast('Categoria dada de baja correctamente.');
        cargarAdminTab('categorias');
      } catch (e) { apiError(e); }
    },

    async cambiarBloqueo(id, activo) {
      var ok = await confirmar(activo === 1 ? '¿Desbloquear este usuario?' : '¿Bloquear este usuario? No podra iniciar sesion.', activo === 1 ? 'Desbloquear' : 'Bloquear', activo !== 1);
      if (!ok) return;
      try {
        await Api.adminBloquear(id, activo);
        mostrarToast(activo === 1 ? 'Usuario desbloqueado.' : 'Usuario bloqueado.');
        cargarAdminTab('usuarios');
      } catch (e) { apiError(e); }
    },

    abrirChat(id) {
      var c = S.contactos.filter(function (x) { return Number(x.id) === Number(id); })[0];
      if (c) abrirConversacion(c);
    },

    async completarNivel(idCurso, idNivel) {
      try {
        var r = await Api.completarNivel(idCurso, idNivel);
        mostrarToast(r.mensaje || 'Progreso guardado.');
        if (r.data && r.data.certificado) {
          await confirmar('¡Felicidades! Completaste el curso y se genero tu certificado ' + (r.data.certificado.codigo_certificado || '') + '.', 'Ver diploma', false).then(function (ok) {
            if (ok) WA.diploma(idCurso);
          });
        }
        setTimeout(function () { location.reload(); }, 700);
      } catch (e) { apiError(e); }
    },

    async diploma(idCurso) {
      try {
        var r = await Api.certificado(idCurso);
        var c = r.data.certificado;
        var win = window.open('', '_blank');
        if (!win) { mostrarToast('Permite las ventanas emergentes para ver el diploma.', 'info'); return; }
        win.document.write(
          '<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Diploma WhiteArt</title>' +
          '<style>body{font-family:Georgia,serif;background:#f3f4f6;margin:0;padding:40px;color:#1f2937}' +
          '.d{background:#fff;max-width:820px;margin:auto;padding:60px;border:12px double #2563eb;text-align:center;position:relative}' +
          'h1{color:#2563eb;font-size:40px;margin:0 0 6px}.s{letter-spacing:4px;text-transform:uppercase;color:#6b7280;font-size:12px}' +
          '.n{font-size:30px;margin:30px 0 10px;font-weight:bold}.c{font-size:22px;color:#0f766e;font-weight:bold;margin:12px 0}' +
          '.m{margin-top:40px;display:flex;justify-content:space-between;font-size:13px;color:#374151}' +
          '.code{margin-top:24px;font-family:monospace;font-size:12px;color:#6b7280}</style></head><body><div class="d">' +
          '<div class="s">WhiteArt · Academia de arte</div><h1>Diploma</h1>' +
          '<div class="s">Se otorga el presente reconocimiento a</div>' +
          '<div class="n">' + esc(c.nombre_estudiante) + '</div>' +
          '<div class="s">por haber completado satisfactoriamente el curso</div>' +
          '<div class="c">' + esc(c.curso) + '</div>' +
          '<div class="m"><span>Instructor: ' + esc(c.nombre_maestro) + '</span><span>Fecha: ' + esc(c.fecha_terminacion_fmt || fecha(c.fecha_terminacion)) + '</span></div>' +
          '<div class="code">Codigo: ' + esc(c.codigo_certificado) + '</div>' +
          '<p style="margin-top:40px"><button onclick="window.print()" style="padding:10px 18px;border:0;border-radius:8px;background:#2563eb;color:#fff;cursor:pointer">Imprimir / Guardar PDF</button></p>' +
          '</div></body></html>'
        );
        win.document.close();
      } catch (e) { apiError(e); }
    },

    async agregarNivel() {
      var data = await waModal({
        title: 'Agregar nivel',
        bodyHtml: '<div class="form-group"><label class="small font-weight-bold">Titulo</label><input name="titulo" class="form-control" required></div>' +
          '<div class="form-group mb-0"><label class="small font-weight-bold">Contenido</label><textarea name="contenido_texto" class="form-control" rows="2"></textarea></div>',
        okLabel: 'Agregar',
        collect: true
      });
      if (!data) return;
      try {
        await Api.crearNivel({ id_curso: S.cursoId, titulo: data.titulo, contenido_texto: data.contenido_texto });
        mostrarToast('Nivel agregado correctamente.');
        var r = await Api.cursoDetalle(S.cursoId);
        S.curso = r.data.curso;
        renderNivelesEdicion(S.curso.niveles || []);
      } catch (e) { apiError(e); }
    },

    async guardarNivel(idNivel) {
      var titulo = q('.wa-nivel-titulo[data-id="' + idNivel + '"]');
      var texto = q('.wa-nivel-texto[data-id="' + idNivel + '"]');
      var video = q('.wa-nivel-video[data-id="' + idNivel + '"]');
      var link = q('.wa-nivel-link[data-id="' + idNivel + '"]');
      try {
        await Api.actualizarNivel({
          id_curso: S.cursoId,
          id_nivel: idNivel,
          titulo: titulo ? titulo.value : '',
          contenido_texto: texto ? texto.value : '',
          video_url: video ? video.value : '',
          link_externo: link ? link.value : ''
        });
        mostrarToast('Nivel actualizado correctamente.');
      } catch (e) { apiError(e); }
    },

    async borrarNivel(idCurso, idNivel) {
      var ok = await confirmar('¿Eliminar este nivel del curso?', 'Eliminar', true);
      if (!ok) return;
      try {
        await Api.eliminarNivel(idCurso, idNivel);
        mostrarToast('Nivel eliminado correctamente.');
        var r = await Api.cursoDetalle(idCurso);
        S.curso = r.data.curso;
        renderNivelesEdicion(S.curso.niveles || []);
      } catch (e) { apiError(e); }
    }
  };

  window.WA = WA;

  // ==================================================================
  // Arranque
  // ==================================================================

  var MODULES = {
    'dashboard.html': initDashboard,
    'dashboardinstructor.html': initDashboardInstructor,
    'busqueda.html': initBusqueda,
    'busquedainstructor.html': initBusqueda,
    'detallecurso.html': initDetalle,
    'detallecursovaleria.html': initDetalle,
    'detallecursoximena.html': initDetalle,
    'detallecursodamian.html': initDetalle,
    'detallecursosofia.html': initDetalle,
    'detallecursoinstructor.html': initDetalleInstructor,
    'perfil.html': initPerfil,
    'editarperfil.html': initEditarPerfil,
    'perfilinstructor.html': initPerfilInstructor,
    'kardex.html': initKardex,
    'kardexinstructor.html': initKardexInstructor,
    'ventas.html': initVentas,
    'administrador.html': initAdmin,
    'reportesusuarios.html': initReporteUsuarios,
    'mensajes.html': initMensajes,
    'mensajesinstructor.html': initMensajes,
    'pago.html': initPago,
    'crearcurso.html': initCrearCurso,
    'editarcurso.html': initEditarCurso
  };

  // Paginas de reproduccion (5 cursos x 2 niveles + variantes).
  [
    'reproducircurso.html', 'reproducircurso3d.html',
    'reproducircursoilustracion1.html', 'reproducircursoilustracion2.html',
    'reproducircursofoto1.html', 'reproducircursofoto2.html',
    'reproducircursopoesia1.html', 'reproducircursopoesia2.html',
    'reproducircursopintura1.html', 'reproducircursopintura2.html',
    'reproducircursoinstructor.html'
  ].forEach(function (p) { MODULES[p.replace(/\s/g, '')] = initReproducir; });

  document.addEventListener('DOMContentLoaded', async function () {
    S.page = (window.location.pathname.split('/').pop() || 'index.html');
    var key = S.page.toLowerCase();
    injectStyles();
    bindShell();

    if (key === 'index.html' || key === 'registro.html' || key === '') return;

    try {
      var yo = await Api.yo();
      S.user = yo.data.usuario;
    } catch (e) {
      window.location.replace('index.html');
      return;
    }

    var roles = guardFor(key);
    if (roles && roles.indexOf(S.user.rol) === -1) {
      mostrarToast('Tu rol (' + S.user.rol + ') no tiene acceso a esta pagina.', 'error');
      setTimeout(function () { window.location.replace(rolHome(S.user.rol)); }, 1000);
      return;
    }

    var mod = MODULES[key];
    if (!mod) {
      // Paginas de detalle alternativas: se resuelven por nombre.
      if (key.indexOf('detallecurso') === 0) mod = initDetalle;
      else if (key.indexOf('reproducir') === 0) mod = initReproducir;
    }
    if (!mod) return;

    // Los modulos que respetan el diseno original de la pagina no deben pasar
    // por la pantalla de carga, porque esta reemplaza <main>.
    if (!mod.preservaDiseno) loading();

    try { await mod(); }
    catch (e) { console.error(e); apiError(e); errorPanel(e); }
  });
})();
