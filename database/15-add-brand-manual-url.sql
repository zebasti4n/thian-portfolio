-- Migration to add brand_manual_url to clients table
ALTER TABLE clients ADD COLUMN IF NOT EXISTS brand_manual_url TEXT;

-- Create 'brand-manuals' bucket
INSERT INTO storage.buckets (id, name, public)
VALUES ('brand-manuals', 'brand-manuals', true)
ON CONFLICT (id) DO NOTHING;

-- Policies for brand-manuals bucket
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Public Access Brand Manuals'
    ) THEN
        CREATE POLICY "Public Access Brand Manuals"
        ON storage.objects FOR SELECT
        USING ( bucket_id = 'brand-manuals' );
    END IF;
END
$$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Authenticated Uploads Brand Manuals'
    ) THEN
        CREATE POLICY "Authenticated Uploads Brand Manuals"
        ON storage.objects FOR INSERT
        TO authenticated
        WITH CHECK ( bucket_id = 'brand-manuals' );
    END IF;
END
$$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Owner Update Brand Manuals'
    ) THEN
        CREATE POLICY "Owner Update Brand Manuals"
        ON storage.objects FOR UPDATE
        TO authenticated
        USING ( bucket_id = 'brand-manuals' AND auth.uid() = owner );
    END IF;
END
$$;
