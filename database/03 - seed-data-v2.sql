-- =====================================================
-- SEED DATA FOR SHL DASHBOARD v3 (UTF8, NORMALIZED)
-- Author: Sebastián Arango
-- Date: 2025-10-11
-- =====================================================

SET client_encoding = 'UTF8';

-- Limpiar tablas para evitar duplicados
TRUNCATE TABLE ticket_reasons RESTART IDENTITY CASCADE;

-- =====================================================
-- 1️⃣  CAMPAÑAS PAGAS
-- =====================================================
INSERT INTO ticket_reasons (category, subcategory, priority_id) VALUES
('Campañas Pagas', 'Google ADS', (SELECT id FROM ticket_priorities WHERE name='Crítico')),
('Campañas Pagas', 'Meta ADS', (SELECT id FROM ticket_priorities WHERE name='Alto')),
('Campañas Pagas', 'LinkedIN ADS', (SELECT id FROM ticket_priorities WHERE name='Medio')),
('Campañas Pagas', 'TikTok ADS', (SELECT id FROM ticket_priorities WHERE name='Bajo')),
('Campañas Pagas', 'Amazon ADS', (SELECT id FROM ticket_priorities WHERE name='Por definir')),
('Campañas Pagas', 'Otro', (SELECT id FROM ticket_priorities WHERE name='Por definir'));

-- =====================================================
-- 2️⃣  PUBLICACIONES EN REDES SOCIALES
-- =====================================================
INSERT INTO ticket_reasons (category, subcategory, priority_id) VALUES
('Publicaciones en Redes Sociales', 'Facebook', (SELECT id FROM ticket_priorities WHERE name='Crítico')),
('Publicaciones en Redes Sociales', 'Instagram', (SELECT id FROM ticket_priorities WHERE name='Alto')),
('Publicaciones en Redes Sociales', 'TikTok', (SELECT id FROM ticket_priorities WHERE name='Medio')),
('Publicaciones en Redes Sociales', 'LinkedIn', (SELECT id FROM ticket_priorities WHERE name='Bajo')),
('Publicaciones en Redes Sociales', 'X', (SELECT id FROM ticket_priorities WHERE name='Por definir')),
('Publicaciones en Redes Sociales', 'Otro', (SELECT id FROM ticket_priorities WHERE name='Por definir'));

-- =====================================================
-- 3️⃣  PLATAFORMA DE AUTOMATIZACIÓN
-- =====================================================
INSERT INTO ticket_reasons (category, subcategory, priority_id) VALUES
('Plataforma Automatización', 'Flujos / Automatización', (SELECT id FROM ticket_priorities WHERE name='Alto')),
('Plataforma Automatización', 'Bases de Datos', (SELECT id FROM ticket_priorities WHERE name='Medio')),
('Plataforma Automatización', 'Segmentaciones', (SELECT id FROM ticket_priorities WHERE name='Bajo')),
('Plataforma Automatización', 'Landing Page', (SELECT id FROM ticket_priorities WHERE name='Por definir')),
('Plataforma Automatización', 'Formularios', (SELECT id FROM ticket_priorities WHERE name='Por definir')),
('Plataforma Automatización', 'Otro', (SELECT id FROM ticket_priorities WHERE name='Por definir'));

-- =====================================================
-- 4️⃣  SEO
-- =====================================================
INSERT INTO ticket_reasons (category, subcategory, priority_id) VALUES
('SEO', 'Anuncios', (SELECT id FROM ticket_priorities WHERE name='Alto')),
('SEO', 'Palabras Claves', (SELECT id FROM ticket_priorities WHERE name='Medio')),
('SEO', 'URLs', (SELECT id FROM ticket_priorities WHERE name='Bajo')),
('SEO', 'Otro', (SELECT id FROM ticket_priorities WHERE name='Por definir'));

-- =====================================================
-- 5️⃣  E-MAIL MARKETING
-- =====================================================
INSERT INTO ticket_reasons (category, subcategory, priority_id) VALUES
('E-mail Marketing', 'E-mails enviados', (SELECT id FROM ticket_priorities WHERE name='Alto')),
('E-mail Marketing', 'E-mails por enviar', (SELECT id FROM ticket_priorities WHERE name='Medio')),
('E-mail Marketing', 'Resultados', (SELECT id FROM ticket_priorities WHERE name='Bajo')),
('E-mail Marketing', 'Otro', (SELECT id FROM ticket_priorities WHERE name='Por definir'));

-- =====================================================
-- 6️⃣  TECNOLOGÍA WEB
-- =====================================================
INSERT INTO ticket_reasons (category, subcategory, priority_id) VALUES
('Tecnología Web', 'WebMaster', (SELECT id FROM ticket_priorities WHERE name='Crítico')),
('Tecnología Web', 'Desarrollo', (SELECT id FROM ticket_priorities WHERE name='Alto')),
('Tecnología Web', 'Soporte', (SELECT id FROM ticket_priorities WHERE name='Medio')),
('Tecnología Web', 'Garantía', (SELECT id FROM ticket_priorities WHERE name='Bajo')),
('Tecnología Web', 'Integración', (SELECT id FROM ticket_priorities WHERE name='Por definir')),
('Tecnología Web', 'Otro', (SELECT id FROM ticket_priorities WHERE name='Por definir'));

-- =====================================================
-- 7️⃣  SERVICIO AL CLIENTE
-- =====================================================
INSERT INTO ticket_reasons (category, subcategory, priority_id) VALUES
('Servicio al Cliente', 'Alcance de Contrato', (SELECT id FROM ticket_priorities WHERE name='Por definir')),
('Servicio al Cliente', 'Reportes y Resultados', (SELECT id FROM ticket_priorities WHERE name='Por definir')),
('Servicio al Cliente', 'Reuniones y Seguimientos', (SELECT id FROM ticket_priorities WHERE name='Por definir')),
('Servicio al Cliente', 'Presupuestos y Cotizaciones', (SELECT id FROM ticket_priorities WHERE name='Por definir')),
('Servicio al Cliente', 'Aprobaciones y Revisiones', (SELECT id FROM ticket_priorities WHERE name='Por definir')),
('Servicio al Cliente', 'Escalamiento o Soporte Especial', (SELECT id FROM ticket_priorities WHERE name='Por definir')),
('Servicio al Cliente', 'Modificaciones Menores de Contenido', (SELECT id FROM ticket_priorities WHERE name='Por definir'));
