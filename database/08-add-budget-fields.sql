-- Migration: Add Website and Budget fields to Clients and Companies
-- Run this in your Supabase SQL Editor

-- 1. Add website to companies (if not already there)
ALTER TABLE public.companies 
ADD COLUMN IF NOT EXISTS website text;

-- 2. Add budget and website fields to clients
ALTER TABLE public.clients 
ADD COLUMN IF NOT EXISTS website text,
ADD COLUMN IF NOT EXISTS total_budget numeric DEFAULT 0,
ADD COLUMN IF NOT EXISTS remaining_budget numeric DEFAULT 0;
