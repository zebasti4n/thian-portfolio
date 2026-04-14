-- Ejecuta este script en tu base de datos Supabase
-- Ve a: SQL Editor en tu panel de Supabase y ejecuta este código

-- Crear tabla para almacenar mensajes del sistema
CREATE TABLE IF NOT EXISTS system_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    key VARCHAR(100) UNIQUE NOT NULL,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    contact_whatsapp VARCHAR(50),
    contact_email VARCHAR(100),
    show_whatsapp BOOLEAN DEFAULT true,
    show_email BOOLEAN DEFAULT false,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Crear índice para búsquedas rápidas
CREATE INDEX IF NOT EXISTS idx_system_messages_key ON system_messages(key);

-- Insertar mensaje por defecto para desactivación de clientes
INSERT INTO system_messages (key, title, message, contact_whatsapp, show_whatsapp, is_active)
VALUES (
    'client_deactivation',
    'Contacta al Área Administrativa',
    'Para desactivar o reactivar tu cuenta, por favor contacta con nuestro equipo administrativo. Estaremos encantados de ayudarte con cualquier cambio en tu cuenta.',
    '+57 300 1234567',
    true,
    true
)
ON CONFLICT (key) DO NOTHING;

-- Trigger para actualizar la columna updated_at automáticamente
CREATE OR REPLACE FUNCTION update_system_messages_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_system_messages_updated_at
    BEFORE UPDATE ON system_messages
    FOR EACH ROW
    EXECUTE FUNCTION update_system_messages_updated_at();

-- Comentarios para documentación
COMMENT ON TABLE system_messages IS 'Almacena mensajes configurables para ventanas emergentes del sistema';
COMMENT ON COLUMN system_messages.key IS 'Identificador único del mensaje (client_deactivation, etc.)';
COMMENT ON COLUMN system_messages.title IS 'Título del mensaje';
COMMENT ON COLUMN system_messages.message IS 'Contenido del mensaje';
COMMENT ON COLUMN system_messages.contact_whatsapp IS 'Número de WhatsApp de contacto';
COMMENT ON COLUMN system_messages.contact_email IS 'Email de contacto';
COMMENT ON COLUMN system_messages.show_whatsapp IS 'Mostrar botón de WhatsApp';
COMMENT ON COLUMN system_messages.show_email IS 'Mostrar botón de Email';
COMMENT ON COLUMN system_messages.is_active IS 'Mensaje activo o inactivo';

-- Confirmar creación exitosa
SELECT 'Tabla system_messages creada exitosamente' AS status;
