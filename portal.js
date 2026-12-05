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

  // ---------- Dashboard del estudiante (respeta el diseno original) ----------
  async function initDashboard() {
    var res = await Promise.all([Api.cursos({ limite: 100 }), Api.perfil(), Api.kardex(), Api.favoritos()]);
    var cursos = (res[0].data && res[0].data.cursos) || [];
    var u = (res[1].data && res[1].data.usuario) || {};
    var kardex = (res[2].data && res[2].data.kardex) || [];
    var favs = ((res[3].data && res[3].data.cursos) || []).map(function (c) { return Number(c.id); });
    S.cursos = cursos;

    var nombre = document.getElementById('nombreUsuario');
    if (nombre) nombre.textContent = (u.nombre + ' ' + (u.apellido || '')).trim() || u.email || '';
    var email = document.getElementById('emailUsuario');
    if (email) email.textContent = u.email || '';
    var av = document.getElementById('avatarUsuario');
    if (av && u.foto_perfil) av.src = avatar(u.foto_perfil);
    var ins = document.getElementById('totalInscritos');
    if (ins) ins.textContent = kardex.length;
    var ter = document.getElementById('totalTerminados');
    if (ter) ter.textContent = kardex.filter(function (k) { return Number(k.progreso) >= 100; }).length;

    pintarCatalogo(cursos, { favoritos: favs, enlace: paginaDetalleCurso });
  }
  initDashboard.preservaDiseno = true;

  // ---------- Utilidades para llenar los disenos originales ----------
  var CATEGORIAS_VISIBLES = { 'Animacion': 'Animación', 'Fotografia': 'Fotografía', 'Poesia': 'Poesía' };
  var BADGES_CATEGORIA = ['badge-primary', 'badge-info', 'badge-secondary', 'badge-dark', 'badge-success', 'badge-warning'];

  function categoriaVisible(nombre) {
    return CATEGORIAS_VISIBLES[nombre] || nombre || 'General';
  }
  function pintarCatalogo(cursos, opciones) {
    var op = opciones || {};
    var cont = document.getElementById(op.contenedorId || 'contenedorCursos');
    if (!cont) return;
    var vacio = document.getElementById(op.vacioId || 'sinCursosCategoria');

    // Reutiliza las imagenes de las tarjetas originales como respaldo.
    op._imagenes = {};
    Array.prototype.forEach.call(cont.querySelectorAll('.course-item'), function (el) {
      var img = el.querySelector('img');
      if (img && el.getAttribute('data-categoria')) op._imagenes[el.getAttribute('data-categoria')] = img.getAttribute('src');
    });

    Array.prototype.slice.call(cont.querySelectorAll('.course-item')).forEach(function (el) { el.remove(); });

    cursos.forEach(function (c, i) {
      var card = document.createElement('div');
      card.className = 'card border-0 shadow-sm p-3 mb-3 course-card-horizontal course-item';
      card.setAttribute('data-categoria', categoriaVisible(c.categoria));
      card.innerHTML = tarjetaCursoHorizontal(c, i, op);
      cont.insertBefore(card, vacio);
    });

    var barra = document.querySelector(op.barraSelector || '.categories-bar');
    if (barra) {
      var existentes = Array.prototype.map.call(
        barra.querySelectorAll('button.btn-categoria'),
        function (b) { return b.textContent.trim(); }
      );
      cursos.forEach(function (c) {
        var nombre = categoriaVisible(c.categoria);
        if (existentes.indexOf(nombre) !== -1) return;
        existentes.push(nombre);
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

  function tarjetaCursoHorizontal(c, i, op) {
    var avg = Number(c.calificacion_promedio) || 0;
    var badge = BADGES_CATEGORIA[i % BADGES_CATEGORIA.length];
    var cat = categoriaVisible(c.categoria);
    var imagen = op.imagen ? op.imagen(c) : ((op._imagenes && op._imagenes[cat]) || c.imagen || 'curso.png');
    var titulo = op.titulo ? op.titulo(c) : (c.nombre_maestro || 'Instructor');
    var subtitulo = op.subtitulo ? op.subtitulo(c) : (c.titulo || '');
    var enlace = op.enlace ? op.enlace(c) : ('detalleCurso.html?id=' + c.id);
    var fav = op.favoritos && op.favoritos.indexOf(Number(c.id)) !== -1;

    return '<div class="d-flex align-items-center justify-content-between flex-wrap flex-sm-nowrap">' +
      '<div class="d-flex align-items-center mb-2 mb-sm-0">' +
        '<img src="' + esc(imagen) + '" class="course-teacher-img mr-3" alt="' + esc(titulo) + '" onerror="this.src=\'WhiteArt.png\'">' +
        '<div>' +
          '<span class="badge ' + badge + ' px-2 py-1 mb-1 font-weight-bold" style="font-size: 0.65rem;">' + esc(String(categoriaVisible(c.categoria)).toUpperCase()) + '</span>' +
          '<h5 class="mb-0 font-weight-bold" style="color: #2563eb; font-size: 1rem;">' + esc(titulo) + '</h5>' +
          '<small class="text-muted font-weight-bold">' + esc(subtitulo) + '</small>' +
        '</div>' +
      '</div>' +
      '<div class="d-flex align-items-center justify-content-between w-100 w-sm-auto mt-2 mt-sm-0">' +
        '<div class="badge badge-warning px-2 py-1 mr-3 text-dark font-weight-bold" style="font-size: 0.8rem;">' +
          '<i class="fas fa-star text-warning mr-1"></i> ' + (avg ? avg.toFixed(1) : 'Nuevo') +
        '</div>' +
        '<div class="d-flex align-items-center">' +
          '<a href="' + esc(enlace) + '" class="btn btn-sm btn-primary rounded-pill px-4 mr-2" style="min-height: auto; font-size: 0.8rem;">Info</a>' +
          '<button class="btn-favorito-img' + (fav ? ' active-fav' : '') + '" onclick="WA.favCurso(' + c.id + ', this)" title="Marcar como favorito">' +
            '<img src="favorito.png" alt="Favorito">' +
          '</button>' +
        '</div>' +
      '</div>' +
    '</div>';
  }

  // ---------- Dashboard del instructor (respeta el diseno original) ----------
  async function initDashboardInstructor() {
    var res = await Promise.all([Api.cursos({ limite: 100 }), Api.instructorDashboard(), Api.favoritos()]);
    var cursos = ((res[0].data && res[0].data.cursos) || []).slice().sort(function (a, b) { return a.id - b.id; });
    var resumen = (res[1].data && res[1].data.resumen) || {};
    var favs = ((res[2].data && res[2].data.cursos) || []).map(function (c) { return Number(c.id); });
    S.cursos = cursos;

    // Panel derecho: datos del instructor que inicio sesion.
    var panel = document.querySelector('main .col-12.col-lg-4');
    if (panel && S.user) {
      var fotoPanel = panel.querySelector('img.avatar-circle');
      if (fotoPanel && S.user.foto_perfil) fotoPanel.src = avatar(S.user.foto_perfil);

      var nombrePanel = panel.querySelector('a.font-weight-bold');
      if (nombrePanel) nombrePanel.textContent = (S.user.nombre + ' ' + (S.user.apellido || '')).trim();

      var numeros = panel.querySelectorAll('strong');
      if (numeros[0]) numeros[0].textContent = val(resumen.total_cursos, 0);
      if (numeros[1]) numeros[1].textContent = val(resumen.total_alumnos, 0);
    }

    // Catalogo de cursos activos con el mismo acomodo del diseno original.
    pintarCatalogo(cursos, {
      favoritos: favs,
      enlace: function (c) { return 'detalleCursoInstructor.html?id=' + c.id; }
    });
  }
  initDashboardInstructor.preservaDiseno = true;

  // ---------- Busqueda avanzada (respeta el diseno original) ----------
  var COLORES_CATEGORIA = ['#0284c7', '#7c3aed', '#0f766e', '#d97706', '#be123c', '#4d7c0f'];

  async function initBusqueda() {
    var res = await Promise.all([Api.categorias(), Api.cursos({ limite: 100 }), Api.favoritos()]);
    var cats = (res[0].data && res[0].data.categorias) || [];
    var cursos = (res[1].data && res[1].data.cursos) || [];
    var favs = ((res[2].data && res[2].data.cursos) || []).map(function (c) { return Number(c.id); });
    var idsPorNombre = {};

    var select = document.getElementById('filtroCategoria');
    if (select) {
      select.innerHTML = '<option value="TODAS">Todas las categorias</option>' + cats.map(function (c) {
        idsPorNombre[c.nombre] = c.id;
        return '<option value="' + esc(c.nombre) + '">' + esc(c.nombre) + '</option>';
      }).join('');
    }

    function pintar(lista) {
      var cont = document.getElementById('contenedorCursos');
      var vacio = document.getElementById('sinResultados');
      var contador = document.getElementById('contadorResultados');
      if (contador) contador.textContent = 'Mostrando ' + lista.length + ' curso(s)';
      if (vacio) vacio.classList.toggle('d-none', lista.length > 0);
      if (!cont) return;

      cont.innerHTML = lista.map(function (c, i) {
        var cat = categoriaVisible(c.categoria);
        var color = COLORES_CATEGORIA[i % COLORES_CATEGORIA.length];
        var imagen = (op._imagenes && op._imagenes[cat]) || '';
        return '<div class="course-card-item course-row" data-titulo="' + esc(String(c.titulo || '').toLowerCase()) + ' ' + esc(String(c.nombre_maestro || '').toLowerCase()) + '" data-autor="' + esc(String(c.nombre_maestro || '').toLowerCase()) + '" data-cat="' + esc(cat) + '">' +
          '<div class="d-flex align-items-center">' +
            '<img src="' + esc(imagen || avatar(c.foto_maestro)) + '" class="teacher-avatar-search mr-3" alt="' + esc(c.nombre_maestro || '') + '" onerror="this.src=\'anne.jpg\'">' +
            '<div>' +
              '<span class="badge-category-tag" style="background-color: ' + color + ';">' + esc(cat) + '</span>' +
              '<h6 class="font-weight-bold text-dark mb-0">' + esc(c.nombre_maestro || '') + '</h6>' +
              '<small class="text-muted font-weight-bold" style="font-size: 0.75rem;">' + esc(c.titulo || '') + '</small>' +
            '</div>' +
          '</div>' +
          '<div class="d-flex align-items-center" style="gap: 15px;">' +
            '<span class="badge badge-warning px-2 py-1 text-dark font-weight-bold">' +
              (Number(c.calificacion_promedio) ? Number(c.calificacion_promedio).toFixed(1) : 'Nuevo') + '</span>' +
            '<a href="' + paginaDetalleCurso(c) + '" class="btn-info-course">Info</a>' +
            '<button class="btn-fav-icon shadow-sm' + (favs.indexOf(Number(c.id)) !== -1 ? ' active-fav' : '') + '" onclick="WA.favCurso(' + c.id + ', this)" title="Marcar como favorito">' +
              '<img src="favorito.png" alt="Favorito"></button>' +
          '</div>' +
        '</div>';
      }).join('');
    }

    // Guarda las imagenes originales por categoria antes de repintar.
    var op = { _imagenes: {} };
    Array.prototype.forEach.call(document.querySelectorAll('#contenedorCursos .course-row'), function (el) {
      var img = el.querySelector('img');
      if (img && el.getAttribute('data-cat')) op._imagenes[el.getAttribute('data-cat')] = img.getAttribute('src');
    });

    pintar(cursos);

    var btn = document.getElementById('btnEjecutarFiltro');
    if (btn) {
      btn.addEventListener('click', async function () {
        var texto = (document.getElementById('filtroTexto') || {}).value || '';
        var catNombre = (document.getElementById('filtroCategoria') || {}).value || 'TODAS';
        var desde = (document.getElementById('filtroFechaInicio') || {}).value || '';
        var hasta = (document.getElementById('filtroFechaFin') || {}).value || '';
        var filtros = { limite: 100 };
        if (texto.trim()) filtros.q = texto.trim();
        if (catNombre !== 'TODAS' && idsPorNombre[catNombre]) filtros.categoria_id = idsPorNombre[catNombre];
        if (desde) filtros.fecha_desde = desde;
        if (hasta) filtros.fecha_hasta = hasta;
        try {
          var r = await Api.cursos(filtros);
          pintar((r.data && r.data.cursos) || []);
        } catch (e) { apiError(e); }
      });
    }
  }
  initBusqueda.preservaDiseno = true;

  // ---------- Detalle del curso (respeta el diseno original) ----------
  var PAGINAS_DETALLE = {
    2: 'detalleCurso.html',
    3: 'detalleCursoValeria.html',
    4: 'detalleCursoXimena.html',
    5: 'detalleCursoDamian.html',
    6: 'detalleCursoSofia.html'
  };

  function paginaDetalleCurso(c) {
    var pagina = PAGINAS_DETALLE[Number(c.id_instructor)] || 'detalleCurso.html';
    return pagina + '?id=' + c.id;
  }

  async function initDetalle() {
    var id = Number(queryParam('id')) || 0;
    var curso = null;

    if (id) {
      var det = await Api.cursoDetalle(id);
      curso = det.data && det.data.curso;
    } else {
      // Sin id: se usa el curso del maestro propio de esta pagina.
      var paginas = Object.keys(PAGINAS_DETALLE);
      var propio = null;
      for (var i = 0; i < paginas.length; i++) {
        if (PAGINAS_DETALLE[paginas[i]].toLowerCase() === String(S.page).toLowerCase()) { propio = Number(paginas[i]); break; }
      }
      var lista = await Api.cursos({ instructor_id: propio || '', limite: 50 });
      curso = ((lista.data && lista.data.cursos) || [])[0];
      if (!curso) return;
      var det2 = await Api.cursoDetalle(curso.id);
      curso = (det2.data && det2.data.curso) || curso;
    }
    if (!curso) return;

    var res = await Promise.all([Api.niveles(curso.id), Api.comentarios(curso.id), Api.perfil()]);
    var niveles = (res[0].data && res[0].data.niveles) || [];
    var comentarios = (res[1].data && res[1].data.comentarios) || [];
    var promedio = (res[1].data && res[1].data.promedio) || 0;
    var u = (res[2].data && res[2].data.usuario) || {};

    var avatarEl = document.querySelector('.teacher-big-avatar');
    if (avatarEl) avatarEl.src = avatar(curso.foto_maestro || u.foto_perfil);

    var pildora = document.querySelector('.teacher-profile-card .rounded-pill');
    if (pildora) {
      var h5 = pildora.querySelector('h5');
      var small = pildora.querySelector('small');
      if (h5) h5.textContent = curso.nombre_maestro || '';
      if (small) small.textContent = curso.titulo || '';
    }

    setText('promedioEstrellas', Number(promedio) ? Number(promedio).toFixed(1) : '0.0');
    setText('totalComentarios', comentarios.length);

    var badgeNiveles = document.querySelector('.teacher-profile-card .badge-primary');
    if (badgeNiveles) {
      badgeNiveles.innerHTML = '<img src="curso.png" class="custom-icon-img mr-1" style="filter: brightness(0) invert(1);" alt="Niveles"> ' +
        niveles.length + ' NIVELES DE CURSO';
    }

    var seccionPerfil = Array.prototype.filter.call(document.querySelectorAll('main .bg-white.border'), function (d) {
      return /PERFIL/i.test(d.textContent);
    })[0];
    if (seccionPerfil) {
      var p = seccionPerfil.querySelector('p');
      if (p) p.textContent = u.biografia || curso.descripcion || 'Sin descripcion por el momento.';
    }

    // Niveles del curso con el mismo diseno.
    var tituloNiveles = Array.prototype.filter.call(document.querySelectorAll('main h4'), function (h) {
      return /Fases y Niveles/i.test(h.textContent);
    })[0];
    if (tituloNiveles && tituloNiveles.parentNode) {
      var imagenesOriginales = Array.prototype.map.call(tituloNiveles.parentNode.querySelectorAll('.level-box-card img'), function (img) { return img.getAttribute('src'); });
      Array.prototype.slice.call(tituloNiveles.parentNode.querySelectorAll('.level-box-card')).forEach(function (el) { el.remove(); });
      niveles.forEach(function (n, idxNivel) {
        var caja = document.createElement('div');
        caja.className = 'level-box-card mb-3';
        var inscrito = !!curso.inscrito;
        var accion = inscrito
          ? '<a href="reproducirCurso.html?id_curso=' + curso.id + '&id_nivel=' + n.id + '" class="btn-iniciar-curso shadow-sm"><i class="fa fa-play-circle mr-1"></i> Iniciar Curso</a>'
          : '<a href="pago.html?id_curso=' + curso.id + '" class="btn-comprar-curso shadow-sm"><i class="fa fa-shopping-cart mr-1"></i> Comprar Curso</a>';
        caja.innerHTML =
          '<p class="text-muted small font-weight-bold mb-2">EN ESTE NIVEL APRENDERAS: ' + esc(n.titulo || '') + '</p>' +
          '<div class="text-center mb-3 bg-light p-2 rounded">' +
            '<img src="' + esc(n.imagen || (imagenesOriginales && imagenesOriginales[idxNivel]) || curso.imagen || 'curso.png') + '" class="img-fluid rounded shadow-sm" style="max-height: 220px; width: 100%; object-fit: cover;" alt="' + esc(n.titulo || '') + '" onerror="this.src=\'WhiteArt.png\'">' +
          '</div>' +
          '<div class="d-flex align-items-center justify-content-between flex-wrap bg-light p-3 rounded-pill border">' +
            '<div>' +
              '<h5 class="font-weight-bold mb-0" style="color: #2563eb; font-size: 0.95rem;">' + esc(n.titulo || '') + '</h5>' +
              '<small class="' + (inscrito ? 'text-success' : 'text-primary') + ' font-weight-bold">' + (inscrito ? 'Inscrito' : esc(curso.costo_total_fmt || money(curso.costo_total))) + '</small>' +
            '</div>' +
            '<div>' + accion + '</div>' +
          '</div>';
        tituloNiveles.parentNode.appendChild(caja);
      });
    }

    // Me gusta real desde el corazon del diseno.
    window.toggleFavoritoMaestro = function (btn) {
      Api.like(curso.id).then(function (r) {
        if (btn) btn.classList.toggle('active-fav', !!r.data.favorito);
        mostrarToast(r.mensaje || 'Favoritos actualizado.');
      }).catch(apiError);
    };

    pintarComentariosReales(comentarios);
    window.enviarNuevoComentario = async function () {
      var ta = document.getElementById('nuevoComentarioTexto');
      var texto = ta ? ta.value.trim() : '';
      if (!texto) { mostrarToast('Escribe tu comentario.', 'info'); return; }
      try {
        await Api.crearComentario(curso.id, 5, texto);
        if (ta) ta.value = '';
        var r = await Api.comentarios(curso.id);
        var lista = (r.data && r.data.comentarios) || [];
        pintarComentariosReales(lista);
        setText('totalComentarios', lista.length);
        mostrarToast('Comentario publicado.');
      } catch (e) { apiError(e); }
    };  }

  function pintarComentariosReales(comentarios) {
    var lista = document.getElementById('listaComentarios');
    if (!lista) return;
    lista.innerHTML = comentarios.length ? comentarios.map(function (c) {
      var texto = c.eliminado ? (c.leyenda_sustituta || 'Comentario retirado por moderacion') : c.comentario;
      return '<div class="d-flex align-items-start mb-3 pb-3 border-bottom">' +
        '<img src="' + esc(avatar(c.foto_autor || (Number(c.id_usuario) === Number(S.user.id) ? S.user.foto_perfil : ''))) + '" class="comment-user-avatar mr-3 shadow-sm" alt="' + esc(c.autor || '') + '" onerror="this.src=\'anne.jpg\'">' +
        '<div class="flex-grow-1">' +
          '<div class="d-flex justify-content-between align-items-center w-100 mb-1">' +
            '<h6 class="font-weight-bold mb-0" style="font-size: 0.9rem; color: #008394;">' + esc(c.autor || '') + '</h6>' +
            '<div class="d-flex align-items-center">' +
              '<small class="text-muted mr-2" style="font-size: 0.75rem;">' + esc(c.fecha_creacion_fmt || '') + '</small>' +
              (!c.eliminado ? '<div class="dropdown"><button class="btn btn-sm p-0 bg-transparent border-0" type="button" data-toggle="dropdown" aria-haspopup="true" aria-expanded="false" style="outline:none;"><img src="puntos.png" alt="Opciones" style="width:16px;height:16px;object-fit:contain;"></button>' +
                '<div class="dropdown-menu dropdown-menu-right shadow-sm border-0" style="font-size: 0.8rem;">' +
                  '<a class="dropdown-item py-1 text-danger" href="#" onclick="WA.reportarComentario(' + c.id + ', this); return false;"><i class="fa fa-flag mr-1"></i> Reportar Comentario</a>' +
                '</div></div>' : '') +
            '</div>' +
          '</div>' +
          '<p class="text-dark small mb-0 bg-light p-2 rounded border">' + esc(texto) + ' <span class="text-warning ml-1">' + estrellas(c.calificacion) + '</span></p>' +
        '</div>' +
      '</div>';
    }).join('') : '<p class="text-muted text-center mb-0">Aun no hay comentarios. Se el primero.</p>';
  }
  initDetalle.preservaDiseno = true;

  // ---------- Perfil del estudiante (respeta el diseno original) ----------
  function setText(id, valor) {
    var el = document.getElementById(id);
    if (el) el.textContent = valor;
  }

  async function initPerfil() {
    var res = await Promise.all([Api.perfil(), Api.perfilCompletados(), Api.perfilLikes(), Api.perfilComentarios()]);
    var u = (res[0].data && res[0].data.usuario) || {};
    var completados = (res[1].data && res[1].data.cursos) || [];
    var likes = (res[2].data && res[2].data.cursos) || [];
    var comentarios = (res[3].data && res[3].data.comentarios) || [];

    // Encabezado del perfil.
    var nombre = (u.nombre + ' ' + (u.apellido || '')).trim();
    setText('nombreUsuario', nombre || 'Usuario');
    setText('nombreCompleto', u.rol ? u.rol.charAt(0).toUpperCase() + u.rol.slice(1) : '');
    setText('biografiaUsuario', u.biografia || 'Sin descripcion por el momento.');
    setText('emailUsuario', u.email || '');

    var av = document.getElementById('avatarPerfil');
    if (av && u.foto_perfil) av.style.backgroundImage = "url('" + avatar(u.foto_perfil) + "')";

    // 1) Mis Diplomas y Cursos: solo cursos ya completados.
    var publicaciones = document.getElementById('seccionPublicaciones');
    if (publicaciones) {
      var fila = publicaciones.querySelector('.row');
      if (fila) {
        fila.innerHTML = completados.length ? completados.map(function (c) {
          return '<div class="col-12 col-sm-6 mb-3">' +
            '<div class="diploma-card shadow-sm">' +
              '<div class="diploma-icon"><i class="fas fa-certificate"></i></div>' +
              '<h6 class="font-weight-bold text-dark mb-1">' + esc(c.curso) + '</h6>' +
              '<small class="text-muted d-block mb-2">Impartido por ' + esc(c.nombre_maestro || 'Instructor') + '</small>' +
              '<span class="badge badge-success px-3 py-1 mb-3">Completado 100%</span>' +
              '<div><a href="detalleCurso.html?id=' + c.id_curso + '" class="btn btn-sm btn-primary rounded-pill px-4">Ver Curso</a></div>' +
            '</div>' +
          '</div>';
        }).join('') : '<div class="col-12"><p class="text-muted mb-0">Aun no has completado ningun curso.</p></div>';
      }
    }

    // 2) Secciones de Me gusta y Comentarios (se crean junto a la original).
    asegurarSeccionPerfil('seccionMegusta', 'Cursos que me gustan', 'fas fa-heart');
    asegurarSeccionPerfil('seccionSiguiendo', 'Comentarios que he dejado', 'fas fa-comment-alt');

    var contLikes = document.getElementById('seccionMegustaContenido');
    if (contLikes) {
      contLikes.innerHTML = likes.length ? likes.map(function (c) {
        return '<div class="col-12 col-sm-6 mb-3">' +
          '<div class="diploma-card shadow-sm">' +
            '<div class="diploma-icon" style="color:#e0245e;"><i class="fas fa-heart"></i></div>' +
            '<h6 class="font-weight-bold text-dark mb-1">' + esc(c.titulo) + '</h6>' +
            '<small class="text-muted d-block mb-2">' + esc(c.nombre_maestro || 'Instructor') + '</small>' +
            '<span class="badge badge-danger px-3 py-1 mb-3">Me gusta</span>' +
            '<div><a href="detalleCurso.html?id=' + c.id + '" class="btn btn-sm btn-primary rounded-pill px-4">Ver Curso</a></div>' +
          '</div>' +
        '</div>';
      }).join('') : '<div class="col-12"><p class="text-muted mb-0">Todavia no has marcado cursos.</p></div>';
    }

    var contCom = document.getElementById('seccionSiguiendoContenido');
    if (contCom) {
      contCom.innerHTML = comentarios.length ? comentarios.map(function (c) {
        var texto = c.eliminado
          ? (c.leyenda_sustituta || 'Comentario retirado por moderacion')
          : c.comentario;
        return '<div class="col-12 mb-3">' +
          '<div class="diploma-card shadow-sm text-left">' +
            '<div class="d-flex justify-content-between align-items-start flex-wrap mb-1">' +
              '<h6 class="font-weight-bold text-dark mb-1">' + esc(c.curso) + '</h6>' +
              '<span class="badge badge-warning text-dark px-2 py-1">' + estrellas(c.calificacion) + '</span>' +
            '</div>' +
            '<small class="text-muted d-block mb-2">' + esc(c.fecha_creacion_fmt || '') + (c.maestro ? ' · ' + esc(c.maestro) : '') + '</small>' +
            '<p class="mb-0 ' + (c.eliminado ? 'font-italic text-muted' : 'text-dark') + '">' + esc(texto) + '</p>' +
          '</div>' +
        '</div>';
      }).join('') : '<div class="col-12"><p class="text-muted mb-0">Todavia no has comentado cursos.</p></div>';
    }

    // 3) Pestanas del diseno original.
    window.cambiarPestana = function (seccion, boton) {
      var mapa = { publicaciones: 'seccionPublicaciones', megusta: 'seccionMegusta', siguiendo: 'seccionSiguiendo' };
      Array.prototype.forEach.call(document.querySelectorAll('.tumblr-tab-btn'), function (b) {
        b.classList.remove('active');
      });
      if (boton) boton.classList.add('active');
      Object.keys(mapa).forEach(function (clave) {
        var el = document.getElementById(mapa[clave]);
        if (!el) return;
        el.classList.toggle('d-none', clave !== seccion);
      });
    };
  }
  initPerfil.preservaDiseno = true;

  function asegurarSeccionPerfil(id, titulo, icono) {
    if (document.getElementById(id)) return;
    var ref = document.getElementById('seccionPublicaciones');
    if (!ref || !ref.parentNode) return;
    var sec = document.createElement('div');
    sec.id = id;
    sec.className = 'd-none';
    sec.innerHTML = '<div class="d-flex justify-content-between align-items-center mb-3">' +
      '<h5 class="font-weight-bold text-dark mb-0"><i class="' + icono + ' mr-2" style="color: #008394;"></i>' + titulo + '</h5>' +
      '</div><div class="row" id="' + id + 'Contenido"></div>';
    ref.parentNode.insertBefore(sec, ref.nextSibling);
  }

  function estrellas(n) {
    var total = Math.max(0, Math.min(5, Number(n) || 0));
    var html = '';
    for (var i = 1; i <= 5; i++) html += '<i class="' + (i <= total ? 'fas' : 'far') + ' fa-star"></i>';
    return html;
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

  // ---------- Perfil del instructor (respeta el diseno original) ----------
  async function initPerfilInstructor() {
    var res = await Promise.all([Api.perfil(), Api.instructorDashboard()]);
    var u = (res[0].data && res[0].data.usuario) || {};
    var cursos = (res[1].data && res[1].data.cursos) || [];
    var nombre = ((u.nombre || '') + ' ' + (u.apellido || '')).trim();

    setText('txtNombre', nombre);
    setText('txtEspecialidad', 'Instructor de WhiteArt');
    setText('txtBio', u.biografia || 'Sin biografia por el momento.');

    var av = document.getElementById('imgAvatarPreview');
    if (av && u.foto_perfil) av.src = avatar(u.foto_perfil);

    var lista = document.getElementById('listaCursosInstructor');
    var alerta = document.getElementById('alertaSinCursos');
    if (!lista) return;

    Array.prototype.slice.call(lista.querySelectorAll('.course-manage-card')).forEach(function (el) { el.remove(); });

    cursos.forEach(function (c) {
      var card = document.createElement('div');
      card.className = 'course-manage-card p-3 mb-3 d-flex justify-content-between align-items-center flex-wrap';
      card.id = 'curso-' + c.id;
      card.innerHTML =
        '<div class="d-flex align-items-center mb-2 mb-sm-0">' +
          '<img src="' + esc(c.imagen || 'curso.png') + '" class="rounded mr-3" style="width: 70px; height: 50px; object-fit: cover;" alt="' + esc(c.titulo) + '" onerror="this.src=\'WhiteArt.png\'">' +
          '<div>' +
            '<h6 class="font-weight-bold mb-1 text-dark" style="font-size: 0.95rem;">' + esc(c.titulo) + '</h6>' +
            '<small class="' + (Number(c.activo) === 1 ? 'text-success' : 'text-muted') + ' font-weight-bold">Estatus: ' +
              (Number(c.activo) === 1 ? 'Activo' : 'Inactivo') + ' (' + esc(c.costo_total_fmt || money(c.costo_total)) + ')</small>' +
          '</div>' +
        '</div>' +
        '<div>' +
          '<a href="editarCurso.html?id=' + c.id + '" class="btn btn-sm btn-outline-primary rounded-pill px-3 mr-2 font-weight-bold" style="font-size: 0.78rem;">' +
            '<i class="fa fa-edit mr-1"></i> Editar</a>' +
          '<button class="btn btn-sm btn-outline-danger rounded-pill px-3 font-weight-bold" style="font-size: 0.78rem;" onclick="WA.borrarCurso(' + c.id + ')">' +
            '<i class="fa fa-ban mr-1"></i> Dar de Baja</button>' +
        '</div>';
      lista.insertBefore(card, alerta && alerta.parentNode === lista ? alerta : null);
    });

    if (alerta) alerta.classList.toggle('d-none', cursos.length > 0);
  }
  initPerfilInstructor.preservaDiseno = true;

  // ---------- Detalle del curso (vista instructor, respeta el diseno) ----------
  async function initDetalleInstructor() {
    var id = Number(queryParam('id')) || 0;

    // Se parte de los cursos del instructor conectado (por su sesion/correo).
    var dash = await Api.instructorDashboard();
    var cursos = (dash.data && dash.data.cursos) || [];
    var base = id ? cursos.filter(function (c) { return Number(c.id) === id; })[0] : cursos[0];

    if (!base) {
      mostrarToast('Aun no tienes cursos publicados.', 'info');
      return;
    }

    var res = await Promise.all([
      Api.cursoDetalle(base.id),
      Api.niveles(base.id),
      Api.comentarios(base.id),
      Api.perfil()
    ]);
    var curso = (res[0].data && res[0].data.curso) || base;
    var niveles = (res[1].data && res[1].data.niveles) || [];
    var comentarios = (res[2].data && res[2].data.comentarios) || [];
    var promedio = (res[2].data && res[2].data.promedio) || 0;
    var u = (res[3].data && res[3].data.usuario) || {};

    // Datos del maestro y del curso.
    var avatarEl = document.querySelector('.teacher-big-avatar');
    if (avatarEl) avatarEl.src = avatar(curso.foto_maestro || u.foto_perfil);

    var pildora = document.querySelector('.teacher-profile-card .rounded-pill');
    if (pildora) {
      var h5 = pildora.querySelector('h5');
      var small = pildora.querySelector('small');
      if (h5) h5.textContent = curso.nombre_maestro || ((u.nombre || '') + ' ' + (u.apellido || '')).trim();
      if (small) small.textContent = curso.titulo || '';
    }

    var calif = document.querySelector('.teacher-profile-card .badge-warning');
    if (calif) {
      calif.innerHTML = '<img src="calificacion.png" class="custom-icon-img mr-1" alt="Calificación"> ' +
        (Number(promedio) ? Number(promedio).toFixed(1) : '0.0') + ' Calificación';
    }
    setText('totalComentarios', comentarios.length);
    var badgeNiveles = document.querySelector('.teacher-profile-card .badge-primary');
    if (badgeNiveles) {
      badgeNiveles.innerHTML = '<img src="curso.png" class="custom-icon-img mr-1" style="filter: brightness(0) invert(1);" alt="Niveles"> ' +
        niveles.length + ' NIVELES CREADOS';
    }

    // Descripcion general.
    var seccionDesc = Array.prototype.filter.call(document.querySelectorAll('main .bg-white.border'), function (d) {
      return /DESCRIPCI/i.test(d.textContent);
    })[0];
    if (seccionDesc) {
      var p = seccionDesc.querySelector('p');
      if (p) p.textContent = curso.descripcion || 'Sin descripcion por el momento.';
    }

    // Fases y niveles administrados.
    var tituloNiveles = Array.prototype.filter.call(document.querySelectorAll('main h4'), function (h) {
      return /Fases y Niveles/i.test(h.textContent);
    })[0];
    if (tituloNiveles && tituloNiveles.parentNode) {
      var imagenesOriginales = Array.prototype.map.call(tituloNiveles.parentNode.querySelectorAll('.level-box-card img'), function (img) { return img.getAttribute('src'); });
      Array.prototype.slice.call(tituloNiveles.parentNode.querySelectorAll('.level-box-card')).forEach(function (el) { el.remove(); });
      niveles.forEach(function (n, idxNivel) {
        var caja = document.createElement('div');
        caja.className = 'level-box-card mb-3';
        var tituloCorto = String(n.titulo || '').replace(/^nivel\s*\d+\s*[:.\-]?\s*/i, '');
        caja.innerHTML =
          '<p class="text-muted small font-weight-bold mb-2">NIVEL ' + n.numero_nivel + ': ' + esc(tituloCorto) + '</p>' +
          '<div class="text-center mb-3 bg-light p-2 rounded">' +
            '<img src="' + esc(n.imagen || (imagenesOriginales && imagenesOriginales[idxNivel]) || curso.imagen || 'curso.png') + '" class="img-fluid rounded shadow-sm" style="max-height: 220px; width: 100%; object-fit: cover;" alt="' + esc(n.titulo || '') + '" onerror="this.src=\'WhiteArt.png\'">' +
          '</div>' +
          '<div class="d-flex align-items-center justify-content-between flex-wrap bg-light p-3 rounded-pill border">' +
            '<div>' +
              '<h5 class="font-weight-bold mb-0" style="color: #2563eb; font-size: 0.95rem;">' + esc(n.titulo || '') + '</h5>' +
              '<small class="text-success font-weight-bold">' + esc(curso.costo_total_fmt || money(curso.costo_total)) + '</small>' +
            '</div>' +
            '<div>' +
              '<a href="editarCurso.html?id=' + curso.id + '" class="btn-editar-nivel shadow-sm">' +
                '<i class="fa fa-edit mr-1"></i> Editar Nivel</a>' +
            '</div>' +
          '</div>';
        tituloNiveles.parentNode.appendChild(caja);
      });
    }

    // Opiniones de alumnos.
    var lista = document.getElementById('listaComentarios');
    if (lista) {
      lista.innerHTML = comentarios.length ? comentarios.map(function (c) {
        var texto = c.eliminado ? (c.leyenda_sustituta || 'Comentario retirado por moderacion') : c.comentario;
        return '<div class="d-flex align-items-start mb-3 pb-3 border-bottom">' +
          '<img src="' + esc(avatar(c.foto_autor || (Number(c.id_usuario) === Number(S.user.id) ? S.user.foto_perfil : ''))) + '" class="comment-user-avatar mr-3 shadow-sm" alt="' + esc(c.autor || '') + '" onerror="this.src=\'anne.jpg\'">' +
          '<div class="flex-grow-1">' +
            '<div class="d-flex justify-content-between align-items-center w-100 mb-1">' +
              '<h6 class="font-weight-bold mb-0" style="font-size: 0.9rem; color: #008394;">' + esc(c.autor || '') + '</h6>' +
              '<div class="d-flex align-items-center">' +
                '<small class="text-muted mr-2" style="font-size: 0.75rem;">' + esc(c.fecha_creacion_fmt || '') + '</small>' +
                '<div class="dropdown">' +
                  '<button class="btn btn-sm p-0 bg-transparent border-0" type="button" data-toggle="dropdown" aria-haspopup="true" aria-expanded="false" style="outline: none;">' +
                    '<img src="puntos.png" alt="Opciones" style="width: 16px; height: 16px; object-fit: contain;">' +
                  '</button>' +
                  '<div class="dropdown-menu dropdown-menu-right shadow-sm border-0" style="font-size: 0.8rem;">' +
                    '<a class="dropdown-item py-1 text-danger" href="#" onclick="WA.reportarComentario(' + c.id + ', this); return false;">' +
                      '<i class="fa fa-flag mr-1"></i> Reportar Comentario</a>' +
                  '</div>' +
                '</div>' +
              '</div>' +
            '</div>' +
            '<p class="text-dark small mb-0 bg-light p-2 rounded border">' + esc(texto) + ' <span class="text-warning ml-1">' + estrellas(c.calificacion) + '</span></p>' +
          '</div>' +
        '</div>';
      }).join('') : '<p class="text-muted text-center mb-0">Aun no hay opiniones de alumnos en este curso.</p>';
    }
  }
  initDetalleInstructor.preservaDiseno = true;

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

  // ---------- Kardex del instructor (respeta el diseno original) ----------
  async function initKardexInstructor() {
    var res = await Api.instructorKardex();
    var alumnos = (res.data && res.data.alumnos) || [];

    var tabla = document.querySelector('.kardex-card table');
    var tbody = tabla ? tabla.querySelector('tbody') : null;
    if (!tbody) return;

    tbody.innerHTML = alumnos.length ? alumnos.map(function (a) {
      var completo = Number(a.progreso) >= 100 || a.estado === 'completo';
      var calif = completo ? (a.calificacion_fmt || a.calificacion || '10.0') : '';
      var correo = String(a.email || '').split('@')[0];
      var fecha = a.fecha_terminacion_fmt || '';

      return '<tr>' +
        '<td><strong>@' + esc(correo) + '</strong></td>' +
        '<td>' + esc(a.alumno || '') + '</td>' +
        '<td>' + esc(a.curso || '') + '</td>' +
        '<td>' + (completo
          ? '<span class="badge badge-success px-2 py-1 font-weight-bold">' + esc(calif) + ' (Excelente)</span>'
          : '<span class="badge badge-warning text-dark px-2 py-1 font-weight-bold">' + Number(a.progreso) + '% en curso</span>') +
        '</td>' +
        '<td>' + esc(fecha || '-') + '</td>' +
        '<td>' + (completo
          ? '<button class="btn btn-sm btn-primary rounded-pill px-3 font-weight-bold shadow-sm" style="font-size: 0.78rem; min-height: auto;" onclick="abrirDiploma(' +
              esc(JSON.stringify(a.alumno || '')) + ', ' + esc(JSON.stringify(a.curso || '')) + ', ' + esc(JSON.stringify(fecha)) + ', ' + esc(JSON.stringify(calif)) + ')">' +
              '<i class="fa fa-certificate mr-1"></i> Generar Diploma</button>'
          : '<span class="text-muted small">Aun no completado</span>') +
        '</td>' +
      '</tr>';
    }).join('') : '<tr><td colspan="6" class="text-center text-muted py-4">Aun no tienes alumnos inscritos en tus cursos.</td></tr>';
  }
  initKardexInstructor.preservaDiseno = true;

  // ---------- Ventas del instructor (respeta el diseno original) ----------
  async function initVentas() {
    var res = await Promise.all([Api.instructorVentas('resumen'), Api.instructorVentas('detalle')]);
    var resumen = (res[0].data && res[0].data.filas) || [];
    var totalFmt = (res[0].data && res[0].data.total_fmt) || '';
    var detalle = (res[1].data && res[1].data.filas) || [];
    var totalAlumnos = resumen.reduce(function (a, c) { return a + (Number(c.total_alumnos) || 0); }, 0);

    // Tarjetas de resumen del diseno.
    var numeros = document.querySelectorAll('main h4');
    if (numeros[0]) numeros[0].textContent = totalFmt;
    if (numeros[1]) numeros[1].textContent = totalAlumnos + ' Alumnos';
    if (numeros[2]) numeros[2].textContent = totalFmt;

    // Dos vistas del reporte con el mismo estilo de botones del diseno.
    var card = document.querySelector('.ventas-card');
    if (!card) return;
    var titulo = card.querySelector('h5');
    var barra = document.createElement('div');
    barra.className = 'mb-3';
    barra.innerHTML =
      '<button class="btn btn-sm btn-primary rounded-pill px-3 mr-2 font-weight-bold" data-vista="resumen" style="min-height: auto;">Resumen por curso</button>' +
      '<button class="btn btn-sm btn-light border rounded-pill px-3 font-weight-bold" data-vista="detalle" style="min-height: auto;">Detalle de compras</button>';
    if (titulo && titulo.parentNode) titulo.parentNode.insertBefore(barra, titulo.nextSibling);

    var tbody = card.querySelector('.table-ventas tbody');
    var vista = 'resumen';

    function pintar() {
      if (!tbody) return;
      if (vista === 'resumen') {
        tbody.innerHTML = resumen.length ? resumen.map(function (c) {
          return '<tr>' +
            '<td><strong>#CRS-' + c.id_curso + '</strong></td>' +
            '<td>' + c.total_alumnos + ' alumno(s)</td>' +
            '<td>' + esc(c.curso) + '</td>' +
            '<td>' + esc(c.costo_total_fmt || '') + '</td>' +
            '<td>' + esc(c.total_ingresos_fmt || '') + '</td>' +
            '<td><span class="badge badge-info px-2 py-1">' + c.total_compras + ' compra(s)</span></td>' +
          '</tr>';
        }).join('') : '<tr><td colspan="6" class="text-center text-muted py-4">Sin ventas registradas.</td></tr>';
      } else {
        tbody.innerHTML = detalle.length ? detalle.map(function (v) {
          return '<tr>' +
            '<td><strong>#VNT-' + v.id + '</strong></td>' +
            '<td>' + esc(v.alumno || '') + '<br><small class="text-muted">' + esc(v.email || '') + '</small></td>' +
            '<td>' + esc(v.curso || '') + '</td>' +
            '<td>' + esc(v.fecha_creacion_fmt || '') + '</td>' +
            '<td>' + esc(v.monto_fmt || '') + '</td>' +
            '<td><span class="badge badge-success px-2 py-1">Pagado</span></td>' +
          '</tr>';
        }).join('') : '<tr><td colspan="6" class="text-center text-muted py-4">Sin compras registradas.</td></tr>';
      }
    }

    Array.prototype.forEach.call(barra.querySelectorAll('button[data-vista]'), function (b) {
      b.addEventListener('click', function () {
        vista = b.getAttribute('data-vista');
        Array.prototype.forEach.call(barra.querySelectorAll('button[data-vista]'), function (x) {
          x.className = 'btn btn-sm rounded-pill px-3 font-weight-bold ' +
            (x === b ? 'btn-primary mr-2' : 'btn-light border');
          x.style.minHeight = 'auto';
        });
        pintar();
      });
    });

    pintar();
  }
  initVentas.preservaDiseno = true;

  // ---------- Administrador (respeta el diseno original) ----------
  async function initAdmin() {
    var res = await Promise.all([Api.adminComentariosReportados(), Api.adminUsuarios(), Api.adminCategorias(true)]);
    var comentarios = (res[0].data && res[0].data.comentarios) || [];
    var usuarios = (res[1].data && res[1].data.usuarios) || [];
    var categorias = (res[2].data && res[2].data.categorias) || [];
    S.cats = categorias;

    pintarModeracion(comentarios);
    pintarUsuariosAdmin(usuarios);

    // El formulario de categorias del diseno ya tiene su onsubmit;
    // se reemplaza por la llamada real a la API.
    window.registrarCategoria = function (ev) {
      if (ev) ev.preventDefault();
      var inp = document.getElementById('inputNuevaCategoria');
      var nombre = inp ? inp.value.trim() : '';
      if (!nombre) { mostrarToast('Escribe el nombre de la categoria.', 'info'); return false; }
      Api.adminCrearCategoria(nombre, '').then(function (r) {
        mostrarToast(r.mensaje || 'Categoria creada correctamente.');
        if (inp) inp.value = '';
      }).catch(apiError);
      return false;
    };

    // Refresca la tabla de moderacion para ver los reportes nuevos sin recargar.
    setInterval(function () {
      Api.adminComentariosReportados().then(function (r) {
        pintarModeracion((r.data && r.data.comentarios) || []);
      }).catch(function () {});
    }, 20000);
  }
  initAdmin.preservaDiseno = true;

  function pintarModeracion(comentarios) {
    var tabla = document.getElementById('tablaComentarios');
    var tbody = tabla ? tabla.querySelector('tbody') : null;
    var alerta = document.getElementById('alertaSinComentarios');
    if (!tbody) return;

    tbody.innerHTML = comentarios.map(function (c) {
      return '<tr id="comentario-' + c.id + '">' +
        '<td><strong>#CM-' + String(c.id).padStart(2, '0') + '</strong></td>' +
        '<td>' + esc(c.autor || '') + '</td>' +
        '<td><span class="text-danger">"' + esc(c.comentario || '') + '"</span>' +
          (c.motivo_reporte ? '<br><small class="text-muted">Motivo: ' + esc(c.motivo_reporte) + '</small>' : '') +
          (c.eliminado && c.leyenda_sustituta ? '<br><small class="text-muted font-italic">Leyenda: ' + esc(c.leyenda_sustituta) + '</small>' : '') +
        '</td>' +
        '<td>' + esc(c.curso || '') + '</td>' +
        '<td>' + (c.eliminado
          ? '<span class="badge badge-secondary px-2 py-1">Retirado</span>'
          : '<button class="btn btn-sm btn-danger rounded-pill px-3" style="font-size: 0.78rem; min-height: auto;" onclick="WA.adminEliminarComentario(' + c.id + ')">' +
              '<i class="fa fa-trash mr-1"></i> Eliminar Comentario</button>') +
        '</td>' +
      '</tr>';
    }).join('');

    if (alerta) alerta.classList.toggle('d-none', comentarios.length > 0);
    tabla.classList.toggle('d-none', comentarios.length === 0);
  }

  function pintarUsuariosAdmin(usuarios) {
    var tablas = document.querySelectorAll('table.table-admin');
    var tabla = tablas[1];
    var tbody = tabla ? tabla.querySelector('tbody') : null;
    if (!tbody) return;

    tbody.innerHTML = usuarios.map(function (u) {
      var activo = Number(u.activo) === 1;
      var esAdmin = u.rol === 'administrador';
      var nombre = ((u.nombre || '') + ' ' + (u.apellido || '')).trim();
      return '<tr>' +
        '<td><strong>' + esc(u.email || '') + '</strong></td>' +
        '<td>' + esc(nombre) + '</td>' +
        '<td>' + esc(u.rol ? u.rol.charAt(0).toUpperCase() + u.rol.slice(1) : '') + '</td>' +
        '<td><span class="badge ' + (activo ? 'badge-success' : 'badge-danger') + ' px-2 py-1">' + (activo ? 'Activo' : 'Bloqueado') + '</span></td>' +
        '<td>' + (esAdmin
          ? '<span class="text-muted small">Cuenta administradora</span>'
          : '<button class="btn btn-sm ' + (activo ? 'btn-outline-danger' : 'btn-outline-success') + ' rounded-pill px-3" style="font-size: 0.78rem; min-height: auto;" onclick="WA.adminBloquearUsuario(' + u.id + ', ' + (activo ? 0 : 1) + ')">' +
              (activo ? 'Bloquear' : 'Desbloquear') + '</button>') +
        '</td>' +
      '</tr>';
    }).join('');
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

  // ---------- Mensajeria del instructor (respeta el diseno original) ----------
  async function initMensajesInstructor() {
    var res = await Api.contactos();
    var contactos = (res.data && res.data.contactos) || [];
    var lista = document.querySelector('.chats-list-container');
    var activo = null;

    function pintarContactos() {
      if (!lista) return;
      lista.innerHTML = contactos.length ? contactos.map(function (c, i) {
        return '<div class="chat-contact-item' + (i === 0 ? ' active' : '') + '" data-id="' + c.id + '">' +
          '<img src="' + esc(avatar(c.foto_perfil)) + '" class="contact-avatar" alt="' + esc(c.nombre) + '">' +
          '<div class="flex-grow-1 overflow-hidden">' +
            '<div class="d-flex justify-content-between align-items-center">' +
              '<h6 class="font-weight-bold mb-0 text-dark" style="font-size: 0.88rem;">' + esc(c.nombre) + '</h6>' +
              '<small class="text-muted" style="font-size: 0.7rem;">' + esc(c.ultima_fmt || '') + '</small>' +
            '</div>' +
            '<p class="text-muted small mb-0 text-truncate">' + esc(c.ultimo_mensaje || '') + '</p>' +
          '</div>' +
        '</div>';
      }).join('') : '<div class="text-center text-muted p-4"><small>Sin alumnos con mensajes.</small></div>';

      Array.prototype.forEach.call(lista.querySelectorAll('.chat-contact-item'), function (el) {
        el.addEventListener('click', function () {
          Array.prototype.forEach.call(lista.querySelectorAll('.chat-contact-item'), function (x) { x.classList.remove('active'); });
          el.classList.add('active');
          abrirContacto(Number(el.getAttribute('data-id')));
        });
      });
    }

    async function abrirContacto(id) {
      activo = id;
      var c = contactos.filter(function (x) { return Number(x.id) === id; })[0] || {};
      var cab = document.querySelector('.chat-header');
      if (cab) {
        var img = cab.querySelector('img');
        if (img) img.src = avatar(c.foto_perfil);
        var h6 = cab.querySelector('h6');
        if (h6) h6.textContent = c.nombre || '';
        var sub = cab.querySelector('small');
        if (sub) sub.textContent = (c.rol ? c.rol.charAt(0).toUpperCase() + c.rol.slice(1) : 'Alumno') + ' • WhiteArt';
      }
      await cargarChat();
    }

    async function cargarChat() {
      if (!activo) return;
      var cuerpo = document.getElementById('cuerpoChat');
      if (!cuerpo) return;
      try {
        var r = await Api.conversacion(activo);
        var msgs = Array.isArray(r.data) ? r.data : [];
        cuerpo.innerHTML = msgs.length ? msgs.map(function (m) {
          var hora = m.fecha_envio ? String(m.fecha_envio).substring(11, 16) : '';
          var texto = m.mensaje || '';
          var html = '';

          if (texto.indexOf('<img') === 0) {
            var tmp = document.createElement('div');
            tmp.innerHTML = texto;
            html = tmp.querySelector('img') ? texto : '[Imagen adjunta no disponible]';
          } else if (!(m.imagen && texto === '[Imagen]')) {
            html = esc(texto);
          }

          if (m.imagen) {
            html += '<img src="' + esc(m.imagen) + '" class="chat-img-preview" alt="Imagen enviada">';
          }

          return '<div class="message-bubble ' + (m.es_propio ? 'message-sent' : 'message-received') + '">' + html + '</div>' +
            '<small class="message-time ' + (m.es_propio ? 'time-right' : 'time-left') + '">' + esc(hora) + '</small>';
        }).join('') : '<div class="text-center text-muted py-5"><small>No hay mensajes aun con este alumno.</small></div>';
        cuerpo.scrollTop = cuerpo.scrollHeight;
      } catch (e) { apiError(e); }
    }

    // Acciones reales del chat (reemplazan las simuladas del diseno).
    window.enviarMensajeChat = async function () {
      var input = document.getElementById('inputMensaje');
      var texto = input ? input.value.trim() : '';
      if (!texto || !activo) return;
      try {
        await Api.enviarMensaje({ id_destinatario: activo, mensaje: texto });
        input.value = '';
        await cargarChat();
      } catch (e) { apiError(e); }
    };

    window.enviarImagenChat = async function (event) {
      var archivo = event && event.target && event.target.files ? event.target.files[0] : null;
      if (!archivo || !activo) return;
      var fd = new FormData();
      fd.append('id_destinatario', activo);
      fd.append('mensaje', '');
      fd.append('imagen', archivo);
      try {
        await Api.enviarMensaje(fd);
        event.target.value = '';
        await cargarChat();
      } catch (e) { apiError(e); }
    };

    window.manejarEnter = function (event) {
      if (event.key === 'Enter') {
        event.preventDefault();
        window.enviarMensajeChat();
      }
    };

    pintarContactos();
    if (contactos.length) await abrirContacto(Number(contactos[0].id));
  }
  initMensajesInstructor.preservaDiseno = true;

  // ---------- Pago (respeta el diseno original) ----------
  var SLUG_CURSO = { ilustracion: 1, animacion: 2, fotografia: 3, poesia: 4, pintura: 5 };
  var REPRODUCTORES_CURSO = {
    1: ['reproducirCursoIlustracion1.html', 'reproducirCursoIlustracion2.html'],
    2: ['reproducirCurso.html', 'reproducirCurso3D.html'],
    3: ['reproducirCursoFoto1.html', 'reproducirCursoFoto2.html'],
    4: ['reproducirCursoPoesia1.html', 'reproducirCursoPoesia2.html'],
    5: ['reproducirCursoPintura1.html', 'reproducirCursoPintura2.html']
  };

  async function initPago() {
    var id = Number(queryParam('id_curso')) || 0;
    var nivelPedido = Number(queryParam('nivel')) || 0;
    if (!nivelPedido) {
      var mNivel = String(queryParam('curso') || '').match(/([0-9]+)$/);
      nivelPedido = mNivel ? Number(mNivel[1]) : 1;
    }
    if (!id) {
      var slug = String(queryParam('curso') || '').toLowerCase().replace(/[0-9]+$/, '');
      id = SLUG_CURSO[slug] || 0;
    }
    if (!id) { id = Number(queryParam('curso')) || 0; }
        if (!id) {
          try { id = Number(sessionStorage.getItem('wa_pago_curso')) || 0; } catch (e) {}
        }
    if (!id) return;

    var res = await Promise.all([Api.cursoDetalle(id), Api.perfil(), Api.misCompras()]);
    var curso = (res[0].data && res[0].data.curso) || null;
    var u = (res[1].data && res[1].data.usuario) || {};
    var compras = (res[2].data && (res[2].data.compras || res[2].data)) || [];
    if (!curso) return;

    var yaPagado = !!curso.inscrito;
    setText('tituloCurso', curso.titulo);
    setText('instructorCurso', 'Instructor: ' + (curso.nombre_maestro || ''));
    setText('precioCurso', curso.costo_total_fmt || money(curso.costo_total));
    setText('badgeNivel', 'Nivel ' + (curso.num_niveles || 1) + ' niveles');

    var volver = document.getElementById('btnVolverCurso');
    if (volver) volver.setAttribute('href', paginaDetalleCurso(curso));

    var destinoCurso = ((REPRODUCTORES_CURSO[curso.id] || [])[nivelPedido - 1]) || ((REPRODUCTORES_CURSO[curso.id] || [])[0]) || 'reproducirCurso.html';
    if (yaPagado) {
      var avisoPago = document.createElement('div');
      avisoPago.className = 'alert alert-success text-center font-weight-bold';
      avisoPago.innerHTML = '<i class="fa fa-check-circle mr-1"></i> Ya cuentas con este curso. ' +
        '<a href="' + destinoCurso + '?id_curso=' + curso.id + '" class="btn btn-sm btn-success rounded-pill ml-2 font-weight-bold">Ir al curso</a>';
      var resumenPago = document.querySelector('.course-summary-box');
      if (resumenPago && resumenPago.parentNode) resumenPago.parentNode.insertBefore(avisoPago, resumenPago);
    }

    function mostrarAdquirido(mensaje) {
      var caja = document.querySelector('.checkout-card .text-center.p-4');
      if (!caja) return;
      caja.innerHTML =
        '<div class="mb-2 text-success"><i class="fa fa-check-circle fa-3x"></i></div>' +
        '<h5 class="font-weight-bold text-dark mb-1">Curso adquirido</h5>' +
        '<p class="text-muted small mb-3">' + esc(mensaje || 'Tu pago se registro correctamente.') + '</p>' +
        '<a href="' + destinoCurso + '?id_curso=' + curso.id + '" class="btn btn-primary rounded-pill px-4 font-weight-bold" style="background-color:#2563eb;border:none;">' +
          '<i class="fa fa-play-circle mr-1"></i> Ir al curso</a>';
      var nota = document.querySelector('.checkout-card .text-center small.text-muted');
      if (nota) nota.textContent = 'Ya puedes ver el curso que pagaste desde tu kardex o aqui mismo.';
    }

    // Tres opciones de pago dentro del mismo diseno.
    var cajaPago = document.querySelector('.checkout-card .text-center.p-4');
    if (!cajaPago) return;
    var botonPayPal = cajaPago.querySelector('.btn-paypal-checkout');
    if (botonPayPal) {
      botonPayPal.setAttribute('onclick', '');
      botonPayPal.addEventListener('click', function () { pagarConPayPal(curso.id); });
      var fila = document.createElement('div');
      fila.className = 'mt-2';
      fila.innerHTML =
        '<button type="button" class="btn-paypal-checkout shadow-sm mb-2" style="background:#fff;border:1.5px solid #d1d5db;color:#1f2937;" id="btnTransferencia">' +
          '<i class="fa fa-university mr-2 text-success"></i> Pagar por transferencia</button><br>' +
        '<button type="button" class="btn-paypal-checkout shadow-sm" style="background:#fff;border:1.5px solid #d1d5db;color:#1f2937;" id="btnTarjeta">' +
          '<i class="fa fa-credit-card mr-2 text-primary"></i> Pagar con tarjeta</button>';
      cajaPago.appendChild(fila);

      document.getElementById('btnTransferencia').addEventListener('click', function () { pagarSimulado(curso, 'transferencia'); });
      document.getElementById('btnTarjeta').addEventListener('click', function () { pagarSimulado(curso, 'tarjeta'); });
    }

    // Retorno de PayPal con la orden aprobada.
    var token = queryParam('token');
    if (token && !id) {
      var guardado = 0; try { guardado = Number(sessionStorage.getItem('wa_pago_curso')) || 0; } catch (e) {}
      if (guardado) { id = guardado; }
    }
    if (token) {
      try {
        var cap = await Api.paypalCapturar(token, curso.id);
        mostrarToast((cap.data && cap.data.mensaje) || 'Pago de PayPal aprobado.', 'success');
        window.location.href = destinoCurso + '?id_curso=' + curso.id;
      } catch (e) { apiError(e); }
    }
  }
  initPago.preservaDiseno = true;

  async function pagarConPayPal(idCurso) {
    try {
      var r = await Api.paypalCrearOrden(idCurso);
      var d = r.data || {};
      var enlace = (d.links || []).filter(function (l) { return l.rel === 'approve' || l.rel === 'payer-action'; })[0];
      if (enlace && enlace.href) { window.location.href = enlace.href; return; }
      var cap = await Api.paypalCapturar(d.id || d.orderID || '', idCurso);
      mostrarToast((cap.data && cap.data.mensaje) || 'Pago de PayPal aprobado.', 'success');
      window.location.href = (typeof destinoCurso !== 'undefined' ? destinoCurso : ((REPRODUCTORES_CURSO[idCurso] || [])[0] || 'reproducirCurso.html')) + '?id_curso=' + (typeof curso !== 'undefined' ? curso.id : idCurso);
    } catch (e) { apiError(e); }
  }

  async function pagarSimulado(curso, metodo) {
    var data = await waModal({
      title: 'Pago con ' + metodo,
      bodyHtml:
        '<p class="small text-muted mb-2">' + (metodo === 'transferencia'
          ? 'Registra la referencia de tu transferencia. Es una demostracion: no se cobra dinero real.'
          : 'Datos de demostracion: no se cobra dinero real.') + '</p>' +
        '<div class="form-group mb-0"><label class="small font-weight-bold">Referencia *</label>' +
        '<input name="referencia" class="form-control" placeholder="Ej. REF-123456" required></div>',
      okLabel: 'Confirmar pago',
      collect: true
    });
    if (!data) return;
    var referencia = String(data.referencia || '').trim() || ('REF-' + Date.now());
    try {
      var r = await Api.registrarPago({ id_curso: curso.id, metodo_pago: metodo, referencia: referencia });
      mostrarToast(r.mensaje || 'Pago registrado. Curso desbloqueado.', 'success');
      window.location.href = (typeof destinoCurso !== 'undefined' ? destinoCurso : ((REPRODUCTORES_CURSO[idCurso] || [])[0] || 'reproducirCurso.html')) + '?id_curso=' + (typeof curso !== 'undefined' ? curso.id : idCurso);
    } catch (e) {
        apiError(e);
        var aviso = document.createElement('div');
        aviso.className = 'alert alert-success text-center font-weight-bold';
        aviso.innerHTML = '<i class="fa fa-check-circle mr-1"></i> Ya cuentas con este curso. ' +
          '<a href="' + destinoCurso + '?id_curso=' + curso.id + '" class="btn btn-sm btn-success rounded-pill ml-2 font-weight-bold">Ir al curso</a>';
        var resumen = document.querySelector('.course-summary-box');
        if (resumen && resumen.parentNode) resumen.parentNode.insertBefore(aviso, resumen);
      }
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

  // ---------- Reproducir curso / leccion (respeta el diseno original) ----------
  var REPRODUCTORES = {
    'reproducircurso.html': [2, 0],
    'reproducircurso3d.html': [2, 1],
    'reproducircursoilustracion1.html': [3, 0],
    'reproducircursoilustracion2.html': [3, 1],
    'reproducircursofoto1.html': [4, 0],
    'reproducircursofoto2.html': [4, 1],
    'reproducircursopoesia1.html': [5, 0],
    'reproducircursopoesia2.html': [5, 1],
    'reproducircursopintura1.html': [6, 0],
    'reproducircursopintura2.html': [6, 1]
  };

  async function initReproducir() {
    var clave = String(S.page).toLowerCase();
    var cfg = REPRODUCTORES[clave] || [null, 0];
    var instId = cfg[0];
    var nivelUrl = Number(queryParam('nivel')) || 0;
    var indice = nivelUrl ? nivelUrl - 1 : cfg[1];
    var curso = null;

    if (clave === 'reproducircursoinstructor.html') {
      var dash = await Api.instructorDashboard();
      curso = ((dash.data && dash.data.cursos) || [])[0] || null;
    } else if (instId) {
      var lista = await Api.cursos({ instructor_id: instId, limite: 10 });
      curso = ((lista.data && lista.data.cursos) || [])[0] || null;
    }
    if (!curso) return;

    var res = await Promise.all([Api.cursoDetalle(curso.id), Api.niveles(curso.id), Api.comentarios(curso.id), Api.perfil()]);
    curso = (res[0].data && res[0].data.curso) || curso;
    var niveles = (res[1].data && res[1].data.niveles) || [];
    var comentarios = (res[2].data && res[2].data.comentarios) || [];
    var promedio = (res[2].data && res[2].data.promedio) || 0;
    var u = (res[3].data && res[3].data.usuario) || {};
    var nivel = niveles[indice] || niveles[0];
    if (!nivel) return;

    // Cabecera del maestro.
    var cab = document.querySelector('.course-header-card');
    if (cab) {
      var av = cab.querySelector('.teacher-mini-avatar');
      if (av) av.src = avatar(curso.foto_maestro || u.foto_perfil);
      var h6 = cab.querySelector('h6');
      if (h6) h6.textContent = curso.nombre_maestro || '';
      var sub = cab.querySelector('small');
      if (sub) sub.textContent = curso.titulo || '';
      var est = cab.querySelector('.badge-warning');
      if (est) est.innerHTML = '<img src="calificacion.png" class="custom-icon-img mr-1" alt="Estrella"> ' + (Number(promedio) ? Number(promedio).toFixed(1) : '0.0');
      var com = cab.querySelector('.badge-light');
      if (com) com.innerHTML = '<img src="comentario.png" class="custom-icon-img mr-1" alt="Comentarios"> ' + comentarios.length;
    }

    // Leccion actual.
    var tarjeta = document.querySelector('.lesson-content-card');
    if (tarjeta) {
      var badge = tarjeta.querySelector('.badge-primary');
      if (badge) badge.textContent = 'NIVEL ' + nivel.numero_nivel + ' DE ' + niveles.length;
      var h4 = tarjeta.querySelector('h4');
      if (h4) h4.textContent = nivel.titulo || '';
      var banner = tarjeta.querySelector('img.img-fluid');
      if (banner && (nivel.imagen || curso.imagen)) banner.src = nivel.imagen || curso.imagen;
      var desc = tarjeta.querySelector('.text-muted.small');
      if (desc) {
        desc.innerHTML = String(nivel.contenido_texto || 'Contenido del nivel disponible en la leccion.')
          .split(/\r?\n/).filter(function (l) { return l.trim() !== ''; })
          .map(function (l) { return '<p class="mb-2">' + esc(l) + '</p>'; }).join('');
      }
      var video = tarjeta.querySelector('.local-video-container');
      if (video && (nivel.video_url || nivel.imagen || curso.imagen)) {
        video.innerHTML = nivel.video_url
          ? '<iframe src="' + esc(nivel.video_url) + '" style="width:100%;min-height:320px;border:0;border-radius:12px;" allowfullscreen></iframe>'
          : '<img src="' + esc(nivel.imagen || curso.imagen) + '" alt="Leccion" onerror="this.src=\'WhiteArt.png\'">';
      }
    }

    // Volver a la pagina de detalle del maestro.
    var volver = document.querySelector('main a[href="detalleCurso.html"]');
    if (volver) volver.setAttribute('href', paginaDetalleCurso(curso));

    // Boton inferior: marca el nivel como completado y actualiza el kardex.
    var accion = Array.prototype.filter.call(document.querySelectorAll('main a[href="kardex.html"], main button'), function (el) {
      return el.tagName === 'BUTTON' ? /completado/i.test(el.textContent) : true;
    }).pop();
    if (accion) {
      var boton = document.createElement('button');
      boton.type = 'button';
      boton.className = accion.className;
      boton.style.cssText = accion.getAttribute('style') || '';
      boton.innerHTML = '<i class="fa fa-check-circle mr-1"></i> Marcar nivel como completado';
      boton.addEventListener('click', async function () {
        try {
          boton.disabled = true;
          var r = await Api.completarNivel(curso.id, nivel.id);
          var d = r.data || {};
          mostrarToast(d.certificado
            ? 'Curso completado. Diploma generado y kardex actualizado.'
            : 'Nivel completado (' + d.progreso + '%). Tu kardex ya se actualizo.', 'success');
          boton.innerHTML = '<i class="fa fa-graduation-cap mr-1"></i> Ver mi avance en el Kardex';
          boton.disabled = false;
          boton.onclick = function () { window.location.href = 'kardex.html'; };
        } catch (e) { boton.disabled = false; apiError(e); }
      });
      accion.parentNode.replaceChild(boton, accion);
    }

    window.toggleFavoritoMaestro = function (btn) {
      Api.like(curso.id).then(function (r) {
        if (btn) btn.classList.toggle('active-fav', !!r.data.favorito);
        mostrarToast(r.mensaje || 'Favoritos actualizado.');
      }).catch(apiError);
    };
  }
  initReproducir.preservaDiseno = true;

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

    async favCurso(id, btn) {
      try {
        var r = await Api.like(id);
        if (btn) btn.classList.toggle('active-fav', !!r.data.favorito);
        mostrarToast(r.mensaje || 'Favoritos actualizado.');
      } catch (e) { apiError(e); }
    },
    async adminEliminarComentario(id) {
      var data = await waModal({
        title: 'Eliminar comentario reportado',
        bodyHtml:
          '<div class="form-group"><label class="small font-weight-bold">Causa de la eliminacion *</label>' +
          '<input name="causa" class="form-control" placeholder="Ej. Lenguaje ofensivo" required></div>' +
          '<div class="form-group mb-0"><label class="small font-weight-bold">Leyenda sustituta</label>' +
          '<input name="leyenda" class="form-control" value="Comentario retirado por moderacion"></div>',
        okLabel: 'Eliminar',
        danger: true,
        collect: true
      });
      if (!data) return;
      if (!String(data.causa || '').trim()) { mostrarToast('La causa es obligatoria.', 'info'); return; }
      try {
        var r = await Api.adminEliminarComentario(id, data.causa, data.leyenda);
        mostrarToast(r.mensaje || 'Comentario eliminado.');
        initAdmin();
      } catch (e) { apiError(e); }
    },

    async adminBloquearUsuario(id, activo) {
      var ok = await confirmar((activo ? 'Desbloquear' : 'Bloquear') + ' a este usuario?', activo ? 'Desbloquear' : 'Bloquear', !activo);
      if (!ok) return;
      try {
        var r = await Api.adminBloquear(id, activo);
        mostrarToast(r.mensaje || 'Usuario actualizado.');
        initAdmin();
      } catch (e) { apiError(e); }
    },
    async reportarComentario(id, el) {
      var data = await waModal({
        title: 'Reportar comentario',
        bodyHtml:
          '<div class="form-group mb-0"><label class="small font-weight-bold">Motivo del reporte *</label>' +
          '<input name="motivo" class="form-control" placeholder="Ej. Lenguaje ofensivo" required></div>',
        okLabel: 'Reportar',
        danger: true,
        collect: true
      });
      if (!data) return;
      if (!String(data.motivo || '').trim()) { mostrarToast('El motivo es obligatorio.', 'info'); return; }
      try {
        var r = await Api.reportarComentario(id, data.motivo);
        if (el) {
          el.classList.add('disabled');
          el.innerHTML = '<i class="fa fa-check mr-1"></i> Reportado';
          el.style.pointerEvents = 'none';
        }
        mostrarToast(r.mensaje || 'Comentario reportado al administrador.');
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
    'kardexinstructor.html': initKardexInstructor,
    'ventas.html': initVentas,
    'administrador.html': initAdmin,
    'reportesusuarios.html': initReporteUsuarios,
    'mensajesinstructor.html': initMensajesInstructor,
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
