-- ==========================================
-- 🗄️ 01 - CREATE DATABASE SCRIPT
-- ==========================================
-- Author: Sebastián Arango
-- Date: 2025-10-11
-- Description:
--   - Drops and recreates the main database
--   - Adds pgcrypto extension for UUIDs
-- ==========================================

-- ⚠️ Drop the database if it exists
DROP DATABASE IF EXISTS shl_dashboard;

-- 🧱 Create a fresh database
CREATE DATABASE shl_dashboard
  WITH OWNER = postgres
  ENCODING = 'UTF8'
  LC_COLLATE = 'en_US.UTF-8'
  LC_CTYPE = 'en_US.UTF-8'
  TEMPLATE = template0;

-- Connect to the new database
\connect shl_dashboard;

-- 🔑 Enable pgcrypto extension (for UUID and crypt)
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ✅ Confirm
SELECT '✅ Database shl_dashboard created successfully' AS status;
