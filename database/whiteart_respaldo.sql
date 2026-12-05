-- MariaDB dump 10.19  Distrib 10.4.32-MariaDB, for Win64 (AMD64)
--
-- Host: localhost    Database: whiteart
-- ------------------------------------------------------
-- Server version	10.4.32-MariaDB

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Table structure for table `categorias`
--

DROP TABLE IF EXISTS `categorias`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `categorias` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `nombre` varchar(100) NOT NULL,
  `descripcion` varchar(255) DEFAULT NULL,
  `activo` tinyint(1) NOT NULL DEFAULT 1,
  `fecha_creacion` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `nombre` (`nombre`)
) ENGINE=InnoDB AUTO_INCREMENT=10 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `categorias`
--

LOCK TABLES `categorias` WRITE;
/*!40000 ALTER TABLE `categorias` DISABLE KEYS */;
INSERT INTO `categorias` VALUES (1,'Arte Digital','Ilustraciones y arte con herramientas digitales',1,'2026-10-24 06:03:41'),(2,'Fotografia','Fotografias y retratos',1,'2026-10-24 06:03:41'),(3,'Poesia','Textos y poesia',1,'2026-10-24 06:03:41'),(4,'Animacion','Animaciones 2D/3D',1,'2026-10-24 06:03:41'),(5,'Tradicional',NULL,1,'2026-12-05 02:11:09');
/*!40000 ALTER TABLE `categorias` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `certificados`
--

DROP TABLE IF EXISTS `certificados`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `certificados` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `id_estudiante` int(11) NOT NULL,
  `id_curso` int(11) NOT NULL,
  `fecha_terminacion` datetime DEFAULT current_timestamp(),
  `codigo_certificado` varchar(100) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `codigo_certificado` (`codigo_certificado`),
  KEY `id_estudiante` (`id_estudiante`),
  KEY `id_curso` (`id_curso`),
  CONSTRAINT `certificados_ibfk_1` FOREIGN KEY (`id_estudiante`) REFERENCES `usuarios` (`id`),
  CONSTRAINT `certificados_ibfk_2` FOREIGN KEY (`id_curso`) REFERENCES `cursos` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `certificados`
--

LOCK TABLES `certificados` WRITE;
/*!40000 ALTER TABLE `certificados` DISABLE KEYS */;
/*!40000 ALTER TABLE `certificados` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `comentarios`
--

DROP TABLE IF EXISTS `comentarios`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `comentarios` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `id_curso` int(11) NOT NULL,
  `id_usuario` int(11) NOT NULL,
  `calificacion` int(11) NOT NULL,
  `comentario` text NOT NULL,
  `fecha_creacion` datetime DEFAULT current_timestamp(),
  `eliminado` tinyint(1) DEFAULT 0,
  `causa_eliminacion` text DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `id_curso` (`id_curso`),
  KEY `id_usuario` (`id_usuario`),
  CONSTRAINT `comentarios_ibfk_1` FOREIGN KEY (`id_curso`) REFERENCES `cursos` (`id`),
  CONSTRAINT `comentarios_ibfk_2` FOREIGN KEY (`id_usuario`) REFERENCES `usuarios` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `comentarios`
--

LOCK TABLES `comentarios` WRITE;
/*!40000 ALTER TABLE `comentarios` DISABLE KEYS */;
/*!40000 ALTER TABLE `comentarios` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `compras`
--

DROP TABLE IF EXISTS `compras`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `compras` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `usuario_id` int(11) NOT NULL,
  `paypal_order_id` varchar(100) NOT NULL,
  `monto` decimal(10,2) NOT NULL,
  `moneda` varchar(10) NOT NULL DEFAULT 'USD',
  `estado` enum('CREATED','COMPLETED','CANCELED','FAILED') NOT NULL DEFAULT 'CREATED',
  `datos_respuesta` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`datos_respuesta`)),
  `fecha_creacion` datetime NOT NULL DEFAULT current_timestamp(),
  `fecha_actualizacion` datetime DEFAULT NULL ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_paypal_order` (`paypal_order_id`),
  KEY `fk_compra_usuario` (`usuario_id`),
  CONSTRAINT `fk_compra_usuario` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `compras`
--

LOCK TABLES `compras` WRITE;
/*!40000 ALTER TABLE `compras` DISABLE KEYS */;
/*!40000 ALTER TABLE `compras` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `cursos`
--

DROP TABLE IF EXISTS `cursos`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `cursos` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `id_instructor` int(11) NOT NULL,
  `id_categoria` int(11) NOT NULL,
  `titulo` varchar(150) NOT NULL,
  `descripcion` text NOT NULL,
  `costo_total` decimal(10,2) NOT NULL,
  `num_niveles` int(11) NOT NULL,
  `imagen` varchar(255) DEFAULT NULL,
  `activo` tinyint(1) DEFAULT 1,
  `fecha_creacion` datetime DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `id_instructor` (`id_instructor`),
  KEY `id_categoria` (`id_categoria`),
  CONSTRAINT `cursos_ibfk_1` FOREIGN KEY (`id_instructor`) REFERENCES `usuarios` (`id`),
  CONSTRAINT `cursos_ibfk_2` FOREIGN KEY (`id_categoria`) REFERENCES `categorias` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=11 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `cursos`
--

LOCK TABLES `cursos` WRITE;
/*!40000 ALTER TABLE `cursos` DISABLE KEYS */;
INSERT INTO `cursos` VALUES (1,3,1,'Curso de Ilustración Digital','Técnicas de color, renderizado y Lineart',250.00,2,NULL,1,'2026-12-05 06:36:41'),(2,2,2,'Curso Animación 2D y 3D','Fundamentos, Storyboard, Modelado y Rigging',100.00,2,NULL,1,'2026-12-05 06:36:41'),(3,4,3,'Curso de Fotografía Urbana','Composición y Luz Natural',200.00,2,NULL,1,'2026-12-05 06:36:41'),(4,5,4,'Curso de Poesía y Creación Literaria','Versos, métrica y composición literaria',180.00,2,NULL,1,'2026-12-05 06:36:41'),(5,6,5,'Curso de Pintura Acrílica y Óleo','Texturas y manejo de óleo en el lienzo',220.00,2,NULL,1,'2026-12-05 06:36:41');
/*!40000 ALTER TABLE `cursos` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `inscripciones`
--

DROP TABLE IF EXISTS `inscripciones`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `inscripciones` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `id_estudiante` int(11) NOT NULL,
  `id_curso` int(11) NOT NULL,
  `fecha_inscripcion` datetime DEFAULT current_timestamp(),
  `ultimo_acceso` datetime DEFAULT current_timestamp(),
  `estado` enum('completo','incompleto') DEFAULT 'incompleto',
  `nivel_actual` int(11) DEFAULT 1,
  `progreso` int(11) DEFAULT 0,
  `calificacion` decimal(4,2) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `id_estudiante` (`id_estudiante`),
  KEY `id_curso` (`id_curso`),
  CONSTRAINT `inscripciones_ibfk_1` FOREIGN KEY (`id_estudiante`) REFERENCES `usuarios` (`id`),
  CONSTRAINT `inscripciones_ibfk_2` FOREIGN KEY (`id_curso`) REFERENCES `cursos` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `inscripciones`
--

LOCK TABLES `inscripciones` WRITE;
/*!40000 ALTER TABLE `inscripciones` DISABLE KEYS */;
INSERT INTO `inscripciones` VALUES (1,7,1,'2026-12-05 12:28:36','2026-12-05 12:33:21','completo',2,100,10.00);
/*!40000 ALTER TABLE `inscripciones` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `mensajes`
--

DROP TABLE IF EXISTS `mensajes`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `mensajes` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `id_remitente` int(11) NOT NULL,
  `id_destinatario` int(11) NOT NULL,
  `id_curso` int(11) NOT NULL,
  `mensaje` text NOT NULL,
  `fecha_envio` datetime DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `id_remitente` (`id_remitente`),
  KEY `id_destinatario` (`id_destinatario`),
  KEY `id_curso` (`id_curso`),
  CONSTRAINT `mensajes_ibfk_1` FOREIGN KEY (`id_remitente`) REFERENCES `usuarios` (`id`),
  CONSTRAINT `mensajes_ibfk_2` FOREIGN KEY (`id_destinatario`) REFERENCES `usuarios` (`id`),
  CONSTRAINT `mensajes_ibfk_3` FOREIGN KEY (`id_curso`) REFERENCES `cursos` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `mensajes`
--

LOCK TABLES `mensajes` WRITE;
/*!40000 ALTER TABLE `mensajes` DISABLE KEYS */;
/*!40000 ALTER TABLE `mensajes` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `niveles_curso`
--

DROP TABLE IF EXISTS `niveles_curso`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `niveles_curso` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `id_curso` int(11) NOT NULL,
  `numero_nivel` int(11) NOT NULL,
  `titulo` varchar(150) NOT NULL,
  `contenido_texto` text DEFAULT NULL,
  `archivo_pdf` varchar(255) DEFAULT NULL,
  `link_externo` varchar(255) DEFAULT NULL,
  `imagen` varchar(255) DEFAULT NULL,
  `video_url` varchar(255) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `id_curso` (`id_curso`),
  CONSTRAINT `niveles_curso_ibfk_1` FOREIGN KEY (`id_curso`) REFERENCES `cursos` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=11 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `niveles_curso`
--

LOCK TABLES `niveles_curso` WRITE;
/*!40000 ALTER TABLE `niveles_curso` DISABLE KEYS */;
INSERT INTO `niveles_curso` VALUES (1,1,1,'Nivel 1: Lineart','Boceto inicial y trazos generales',NULL,NULL,NULL,NULL),(2,1,2,'Nivel 2: Coloreado','Color base, piel y maquillaje digital',NULL,NULL,NULL,NULL),(3,2,1,'Nivel 1: Animación 2D','Fundamentos y storyboard',NULL,NULL,NULL,NULL),(4,2,2,'Nivel 2: Animación 3D','Modelado y rigging en 3D',NULL,NULL,NULL,NULL),(5,3,1,'Nivel 1: Fundamentos de Fotografía','Manejo de cámara y composición',NULL,NULL,NULL,NULL),(6,3,2,'Nivel 2: Edición y Avanzado','Iluminación nocturna y edición',NULL,NULL,NULL,NULL),(7,4,1,'Nivel 1: Poesía y Ritmo','Estructura y métrica poética',NULL,NULL,NULL,NULL),(8,4,2,'Nivel 2: Creación Literaria Avanzada','Estilos literarios y metáforas',NULL,NULL,NULL,NULL),(9,5,1,'Nivel 1: Pintura Acrílica','Fundamentos de acrílico y mezcla',NULL,NULL,NULL,NULL),(10,5,2,'Nivel 2: Técnicas Avanzadas de Óleo','Capas, texturas y óleo avanzado',NULL,NULL,NULL,NULL);
/*!40000 ALTER TABLE `niveles_curso` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `progreso_niveles`
--

DROP TABLE IF EXISTS `progreso_niveles`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `progreso_niveles` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `id_inscripcion` int(11) NOT NULL,
  `id_nivel` int(11) NOT NULL,
  `completado` tinyint(1) DEFAULT 0,
  `fecha_completado` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `id_inscripcion` (`id_inscripcion`),
  KEY `id_nivel` (`id_nivel`),
  CONSTRAINT `progreso_niveles_ibfk_1` FOREIGN KEY (`id_inscripcion`) REFERENCES `inscripciones` (`id`) ON DELETE CASCADE,
  CONSTRAINT `progreso_niveles_ibfk_2` FOREIGN KEY (`id_nivel`) REFERENCES `niveles_curso` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `progreso_niveles`
--

LOCK TABLES `progreso_niveles` WRITE;
/*!40000 ALTER TABLE `progreso_niveles` DISABLE KEYS */;
INSERT INTO `progreso_niveles` VALUES (1,1,1,1,'2026-12-05 12:33:21'),(2,1,2,1,'2026-12-05 12:28:53');
/*!40000 ALTER TABLE `progreso_niveles` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `publicaciones`
--

DROP TABLE IF EXISTS `publicaciones`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `publicaciones` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `usuario_id` int(11) NOT NULL,
  `categoria_id` int(11) DEFAULT NULL,
  `titulo` varchar(150) NOT NULL,
  `descripcion` text DEFAULT NULL,
  `ruta_imagen` varchar(255) DEFAULT NULL,
  `ruta_video` varchar(255) DEFAULT NULL,
  `es_publico` tinyint(1) NOT NULL DEFAULT 1,
  `fecha_creacion` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `fk_pub_usuario` (`usuario_id`),
  KEY `fk_pub_categoria` (`categoria_id`),
  KEY `idx_pub_fecha` (`fecha_creacion`),
  KEY `idx_pub_publico` (`es_publico`),
  CONSTRAINT `fk_pub_categoria` FOREIGN KEY (`categoria_id`) REFERENCES `categorias` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_pub_usuario` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `publicaciones`
--

LOCK TABLES `publicaciones` WRITE;
/*!40000 ALTER TABLE `publicaciones` DISABLE KEYS */;
/*!40000 ALTER TABLE `publicaciones` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `usuarios`
--

DROP TABLE IF EXISTS `usuarios`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `usuarios` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `nombre` varchar(80) NOT NULL,
  `apellido` varchar(80) NOT NULL,
  `email` varchar(150) NOT NULL,
  `password_hash` varchar(255) NOT NULL,
  `rol` enum('estudiante','instructor','administrador') NOT NULL DEFAULT 'estudiante',
  `foto_perfil` varchar(255) DEFAULT NULL,
  `biografia` text DEFAULT NULL,
  `activo` tinyint(1) NOT NULL DEFAULT 1,
  `intentos_fallidos` int(11) NOT NULL DEFAULT 0,
  `bloqueado_hasta` datetime DEFAULT NULL,
  `fecha_registro` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `email` (`email`),
  KEY `idx_usuarios_email` (`email`),
  KEY `idx_usuarios_rol` (`rol`)
) ENGINE=InnoDB AUTO_INCREMENT=8 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `usuarios`
--

LOCK TABLES `usuarios` WRITE;
/*!40000 ALTER TABLE `usuarios` DISABLE KEYS */;
INSERT INTO `usuarios` VALUES (1,'Admin','WhiteArt','admin@whiteart.test','$2y$10$EzTms6m5fmYyt/9lpNr6WOKvxw94xDXU0OTqdCXP4MCQh/aGv/ZPS','administrador',NULL,NULL,1,0,NULL,'2026-10-24 06:03:41'),(2,'Mateo','Morales','mateo.morales@whiteart.com','$2y$10$EzTms6m5fmYyt/9lpNr6WOKvxw94xDXU0OTqdCXP4MCQh/aGv/ZPS','instructor',NULL,NULL,1,0,NULL,'2026-10-24 06:07:50'),(3,'Valeria','Garza Treviño','Valeria.Garza@whiteart.com','$2y$10$EzTms6m5fmYyt/9lpNr6WOKvxw94xDXU0OTqdCXP4MCQh/aGv/ZPS','instructor',NULL,NULL,1,0,NULL,'2026-10-24 06:07:50'),(4,'Ximena ','Rangel Solis','Ximena_Rangel@whiteart.com','$2y$10$EzTms6m5fmYyt/9lpNr6WOKvxw94xDXU0OTqdCXP4MCQh/aGv/ZPS','instructor',NULL,NULL,1,0,NULL,'2026-10-24 06:07:50'),(5,'Damián Garza','Elizondo','damian.garza@whiteart.test','$2y$10$EzTms6m5fmYyt/9lpNr6WOKvxw94xDXU0OTqdCXP4MCQh/aGv/ZPS','instructor',NULL,NULL,1,0,NULL,'2026-12-05 06:10:57'),(6,'Sofía Alanís','Garza','sofia.alanis@whiteart.test','$2y$10$EzTms6m5fmYyt/9lpNr6WOKvxw94xDXU0OTqdCXP4MCQh/aGv/ZPS','instructor',NULL,NULL,1,0,NULL,'2026-12-05 06:10:57'),(7,'Angel','Jimenez','angel13@gmail.com','$2y$10$EzTms6m5fmYyt/9lpNr6WOKvxw94xDXU0OTqdCXP4MCQh/aGv/ZPS','estudiante','/whiteart/PRIMER AVANCE/public/uploads/perfiles/20fc3ce49752f9ca8fed6b294436bdfa.jpg','hola',1,0,NULL,'2026-12-02 06:39:56');
/*!40000 ALTER TABLE `usuarios` ENABLE KEYS */;
UNLOCK TABLES;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-12-05 13:09:37
