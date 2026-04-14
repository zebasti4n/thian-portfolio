-- Migration: Premium Support Priorities and Categories
-- This script synchronizes ticket priorities, reasons, and their relationships
-- based on the definitive service catalog.

BEGIN;

-- 1. Ensure Ticket Priorities exist with premium settings
-- Using UPSERT to not break FKs
INSERT INTO public.ticket_priorities (id, name, sla_hours, color, description) VALUES
(1, 'CRÍTICA', 2, '#ef4444', 'Incidente crítico que detiene la operación. Resolución inmediata.'),
(2, 'ALTA', 8, '#f97316', 'Problema urgente con alto impacto en el negocio.'),
(3, 'MEDIA', 24, '#eab308', 'Solicitud estándar u optimización necesaria.'),
(4, 'BAJA', 72, '#3b82f6', 'Consulta general o ajuste menor sin impacto inmediato.')
ON CONFLICT (id) DO UPDATE SET
    name = EXCLUDED.name,
    sla_hours = EXCLUDED.sla_hours,
    color = EXCLUDED.color,
    description = EXCLUDED.description;

-- 2. Clear previous mappings to avoid duplicates but keep reasons (history)
TRUNCATE TABLE public.ticket_reason_priorities;

-- 3. Reset and Sync Ticket Reasons (Categories & Subcategories)
-- We disable all for a fresh active state
UPDATE public.ticket_reasons SET active = false;

-- Upsert function for reasons to keep IDs stable
-- Categories: CONSULTORÍA, CONTENIDO, REDES SOCIALES, SEO, ADS, MARKETING AUTOMATION, MULTI CHANNEL, AI AUTOMATION, REPORTES, DOCUMENTACIÓN, SERVICIOS WEB, SERVICIO AL CLIENTE

INSERT INTO public.ticket_reasons (id, category, subcategory, active) VALUES
-- CONSULTORÍA
(101, 'CONSULTORÍA', 'PREPRODUCCIÓN', true),
(102, 'CONSULTORÍA', 'PRODUCCIÓN', true),
-- CONTENIDO
(201, 'CONTENIDO', 'CONTENIDO DIGITAL', true),
(202, 'CONTENIDO', 'CONTENIDO AUDIOVISUAL', true),
-- REDES SOCIALES
(301, 'REDES SOCIALES', 'ADMINISTRACIÓN RRSS', true),
(302, 'REDES SOCIALES', 'AUTOMATIZACIÓN RRSS', true),
-- SEO
(401, 'SEO', 'SEO', true),
-- ADS
(501, 'ADS', 'GOOGLE ADS', true),
(502, 'ADS', 'SOCIAL ADS', true),
-- MARKETING AUTOMATION
(601, 'MARKETING AUTOMATION', 'MARKETING AUTOMATION', true),
-- MULTI CHANNEL
(701, 'MULTI CHANNEL', 'WHATSAPP MARKETING', true),
(702, 'MULTI CHANNEL', 'EMAIL MARKETING', true),
-- AI AUTOMATION
(801, 'AI AUTOMATION', 'SALES INSIGHT', true),
(802, 'AI AUTOMATION', 'PROCESS', true),
-- REPORTES
(901, 'REPORTES', 'REPORTES', true),
-- DOCUMENTACIÓN
(1001, 'DOCUMENTACIÓN', 'LICENCIAMIENTO', true),
(1002, 'DOCUMENTACIÓN', 'ENTREGABLES', true),
-- SERVICIOS WEB
(1101, 'SERVICIOS WEB', 'WEB MASTER', true),
(1102, 'SERVICIOS WEB', 'SOPORTE TÉCNICO', true),
(1103, 'SERVICIOS WEB', 'SITIO WEB', true),
(1104, 'SERVICIOS WEB', 'ECOMMERCE', true),
(1105, 'SERVICIOS WEB', 'HOSTING', true),
-- SERVICIO AL CLIENTE (Siempre activo)
(1201, 'SERVICIO AL CLIENTE', 'GENERAL', true)
ON CONFLICT (id) DO UPDATE SET
    category = EXCLUDED.category,
    subcategory = EXCLUDED.subcategory,
    active = true;

-- 4. Map Priorities per Category (Based on Spreadsheet Image)

-- CRÍTICA | ALTA | MEDIA | BAJA
INSERT INTO public.ticket_reason_priorities (reason_id, priority_id)
SELECT r.id, p.id FROM public.ticket_reasons r, public.ticket_priorities p
WHERE r.category IN ('REDES SOCIALES', 'ADS', 'SERVICIOS WEB') AND p.id IN (1, 2, 3, 4);

-- ALTA | MEDIA | BAJA
INSERT INTO public.ticket_reason_priorities (reason_id, priority_id)
SELECT r.id, p.id FROM public.ticket_reasons r, public.ticket_priorities p
WHERE (r.category IN ('CONTENIDO', 'MARKETING AUTOMATION', 'MULTI CHANNEL', 'AI AUTOMATION', 'REPORTES') 
       OR (r.category = 'CONSULTORÍA' AND r.subcategory = 'PRODUCCIÓN')
       OR (r.category = 'DOCUMENTACIÓN' AND r.subcategory = 'ENTREGABLES')
       OR (r.category = 'CONSULTORÍA' AND r.subcategory = 'PREPRODUCCIÓN') -- Most Consultoria cases
       OR (r.category = 'SERVICIO AL CLIENTE'))
AND p.id IN (2, 3, 4)
AND NOT EXISTS (SELECT 1 FROM public.ticket_reason_priorities trp WHERE trp.reason_id = r.id AND trp.priority_id = p.id);

-- MEDIA | BAJA
INSERT INTO public.ticket_reason_priorities (reason_id, priority_id)
SELECT r.id, p.id FROM public.ticket_reasons r, public.ticket_priorities p
WHERE (r.category = 'SEO' OR (r.category = 'DOCUMENTACIÓN' AND r.subcategory = 'LICENCIAMIENTO'))
AND p.id IN (3, 4)
AND NOT EXISTS (SELECT 1 FROM public.ticket_reason_priorities trp WHERE trp.reason_id = r.id AND trp.priority_id = p.id);

-- 5. Sync Service Components categories to match exactly (important for filtering)
UPDATE public.service_components SET category = 'CONSULTORÍA' WHERE category = 'CONSULTORÍA';
UPDATE public.service_components SET category = 'CONTENIDO' WHERE category = 'CONTENIDO';
UPDATE public.service_components SET category = 'REDES SOCIALES' WHERE category = 'REDES SOCIALES';
UPDATE public.service_components SET category = 'SEO' WHERE category = 'SEO';
UPDATE public.service_components SET category = 'ADS' WHERE category = 'ADS';
UPDATE public.service_components SET category = 'MARKETING AUTOMATION' WHERE category = 'MARKETING AUTOMATION';
UPDATE public.service_components SET category = 'MULTI CHANNEL' WHERE category = 'MULTI CHANNEL';
UPDATE public.service_components SET category = 'AI AUTOMATION' WHERE category = 'AI AUTOMATION';
UPDATE public.service_components SET category = 'REPORTES' WHERE category = 'REPORTES';
UPDATE public.service_components SET category = 'DOCUMENTACIÓN' WHERE category = 'DOCUMENTACIÓN';
UPDATE public.service_components SET category = 'SERVICIOS WEB' WHERE category = 'SERVICIOS WEB';

-- Adjust sequence
SELECT setval(pg_get_serial_sequence('public.ticket_reasons', 'id'), COALESCE(MAX(id), 0) + 1, false) FROM public.ticket_reasons;

COMMIT;
