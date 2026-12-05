-- ============================================================
-- WhiteArt - Migracion de funcionalidades del portal
-- Fecha: 2026-12-05
-- Ejecutar una sola vez sobre la base de datos `whiteart`.
-- ============================================================

-- 1. Datos personales opcionales del usuario.
ALTER TABLE `usuarios`
  ADD COLUMN `fecha_nacimiento` DATE NULL AFTER `biografia`;

-- 2. Compras ligadas a un curso y con metodo de pago.
ALTER TABLE `compras`
  ADD COLUMN `id_curso` INT(11) NULL AFTER `usuario_id`,
  ADD COLUMN `metodo_pago` ENUM('paypal','transferencia','tarjeta') NOT NULL DEFAULT 'paypal' AFTER `paypal_order_id`,
  ADD COLUMN `referencia` VARCHAR(150) NULL AFTER `metodo_pago`,
  ADD KEY `fk_compra_curso` (`id_curso`),
  ADD CONSTRAINT `fk_compra_curso` FOREIGN KEY (`id_curso`) REFERENCES `cursos` (`id`);

-- 3. Comentarios: reportes y eliminacion con causa / leyenda sustituta.
ALTER TABLE `comentarios`
  ADD COLUMN `reportado` TINYINT(1) NOT NULL DEFAULT 0,
  ADD COLUMN `motivo_reporte` TEXT NULL,
  ADD COLUMN `reportado_por` INT(11) NULL,
  ADD COLUMN `fecha_reporte` DATETIME NULL,
  ADD COLUMN `leyenda_sustituta` VARCHAR(255) NULL,
  ADD COLUMN `eliminado_por` INT(11) NULL,
  ADD COLUMN `fecha_eliminacion` DATETIME NULL,
  ADD KEY `fk_comentario_reportado_por` (`reportado_por`),
  ADD KEY `fk_comentario_eliminado_por` (`eliminado_por`),
  ADD CONSTRAINT `fk_comentario_reportado_por` FOREIGN KEY (`reportado_por`) REFERENCES `usuarios` (`id`) ON DELETE SET NULL,
  ADD CONSTRAINT `fk_comentario_eliminado_por` FOREIGN KEY (`eliminado_por`) REFERENCES `usuarios` (`id`) ON DELETE SET NULL;

-- 4. Me gusta de cursos.
CREATE TABLE IF NOT EXISTS `me_gusta` (
  `id` INT(11) NOT NULL AUTO_INCREMENT,
  `id_usuario` INT(11) NOT NULL,
  `id_curso` INT(11) NOT NULL,
  `fecha_creacion` DATETIME NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_like_usuario_curso` (`id_usuario`, `id_curso`),
  KEY `fk_like_usuario` (`id_usuario`),
  KEY `fk_like_curso` (`id_curso`),
  CONSTRAINT `fk_like_usuario` FOREIGN KEY (`id_usuario`) REFERENCES `usuarios` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_like_curso` FOREIGN KEY (`id_curso`) REFERENCES `cursos` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Imagenes y estado de lectura en mensajes.
ALTER TABLE `mensajes`
  ADD COLUMN `imagen` VARCHAR(255) NULL AFTER `mensaje`,
  ADD COLUMN `leido` TINYINT(1) NOT NULL DEFAULT 0 AFTER `imagen`;

-- 6. Una sola inscripcion y un solo certificado por alumno/curso.
ALTER TABLE `inscripciones`
  ADD UNIQUE KEY `uq_inscripcion_estudiante_curso` (`id_estudiante`, `id_curso`);

ALTER TABLE `certificados`
  ADD UNIQUE KEY `uq_certificado_estudiante_curso` (`id_estudiante`, `id_curso`);
