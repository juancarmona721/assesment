
CREATE EXTENSION IF NOT EXISTS vector;


CREATE TABLE rw_users (
    rw_user_id SERIAL PRIMARY KEY,
    rw_user_name VARCHAR(50) NOT NULL,
    rw_password VARCHAR(255) NOT NULL,
    rw_role VARCHAR(30) NOT NULL,
    rw_created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


CREATE TABLE rw_channel (
    rw_channel_id SERIAL PRIMARY KEY,
    rw_channel_name VARCHAR(255),
    rw_channel_status VARCHAR(255) NOT NULL,
    rw_created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


CREATE TABLE rw_conect (
    rw_user_id INTEGER NOT NULL,
    rw_channel_id INTEGER NOT NULL,
    PRIMARY KEY (rw_user_id, rw_channel_id),
    CONSTRAINT fk_conect_user FOREIGN KEY (rw_user_id) REFERENCES rw_users(rw_user_id) ON DELETE CASCADE,
    CONSTRAINT fk_conect_channel FOREIGN KEY (rw_channel_id) REFERENCES rw_channel(rw_channel_id) ON DELETE CASCADE
);


CREATE TABLE rw_messages (
    rw_message_id SERIAL PRIMARY KEY,
    rw_message_sent_by INTEGER NOT NULL,
    rw_message_in_channel INTEGER NOT NULL,
    rw_message_content TEXT NOT NULL,
    rw_message_status VARCHAR(25) NOT NULL,
    rw_message_sent_time TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    rw_message_edited TIMESTAMPTZ,
    rw_message_deleted BOOLEAN NOT NULL DEFAULT FALSE,
    rw_message_read_at TIMESTAMPTZ,
    CONSTRAINT fk_message_user FOREIGN KEY (rw_message_sent_by) REFERENCES rw_users(rw_user_id) ON DELETE RESTRICT,
    CONSTRAINT fk_message_channel FOREIGN KEY (rw_message_in_channel) REFERENCES rw_channel(rw_channel_id) ON DELETE RESTRICT
);


CREATE TABLE rw_vector (
    rw_vector_id SERIAL PRIMARY KEY,
    rw_message_id INTEGER NOT NULL,
    rw_embedding vector(1536), 
    CONSTRAINT fk_vector_message FOREIGN KEY (rw_message_id) REFERENCES rw_messages(rw_message_id) ON DELETE CASCADE
);





ALTER TABLE rw_channel ENABLE ROW LEVEL SECURITY;
ALTER TABLE rw_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE rw_vector ENABLE ROW LEVEL SECURITY;



CREATE POLICY "ver_canales_propios" ON rw_channel
FOR SELECT
USING (
    rw_channel_id IN (
        SELECT rw_channel_id FROM rw_conect 
        WHERE rw_user_id = current_setting('app.current_user_id', true)::INTEGER
    )
);





CREATE POLICY "ver_mensajes_permitidos" ON rw_messages
FOR SELECT
USING (
    rw_message_in_channel IN (
        SELECT rw_channel_id FROM rw_conect 
        WHERE rw_user_id = current_setting('app.current_user_id', true)::INTEGER
    )
);

CREATE POLICY "ver_vectores_permitidos" ON rw_vector
FOR SELECT
USING (
    rw_message_id IN (
        SELECT rw_message_id FROM rw_messages
        WHERE rw_message_in_channel IN (
            SELECT rw_channel_id FROM rw_conect 
            WHERE rw_user_id = current_setting('app.current_user_id', true)::INTEGER
        )
    )
);






CREATE OR REPLACE FUNCTION rw_invalidar_vector()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.rw_message_content <> OLD.rw_message_content OR NEW.rw_message_deleted = TRUE THEN
        DELETE FROM rw_vector WHERE rw_message_id = NEW.rw_message_id;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER tr_mantener_vector_consistente
AFTER UPDATE ON rw_messages
FOR EACH ROW
EXECUTE FUNCTION rw_invalidar_vector();





-- ==========================================
-- 4. RESTRICCIONES (CHECK) E ÍNDICES
-- ==========================================
-- CHECK para asegurar los 3 estados permitidos
ALTER TABLE rw_messages 
ADD CONSTRAINT chk_message_status 
CHECK (rw_message_status IN ('pending', 'sent', 'failed'));

-- Índice Único Parcial: Evita que el mismo usuario sea agregado dos veces al mismo canal
CREATE UNIQUE INDEX idx_unique_active_member 
ON rw_conect(rw_user_id, rw_channel_id);

-- ==========================================
-- 5. VISTAS (VIEWS)
-- ==========================================
-- Vista de conversaciones del usuario
CREATE VIEW rw_user_conversations AS
SELECT 
    c.rw_channel_id,
    c.rw_channel_name,
    u.rw_user_id,
    u.rw_user_name
FROM rw_channel c
JOIN rw_conect con ON c.rw_channel_id = con.rw_channel_id
JOIN rw_users u ON con.rw_user_id = u.rw_user_id;

-- ==========================================
-- 6. PROCEDIMIENTOS ALMACENADOS
-- ==========================================
-- Procedimiento 1: Edición y eliminación lógica de usuarios
CREATE OR REPLACE PROCEDURE rw_manage_user(
    p_user_id INTEGER,
    p_new_name VARCHAR,
    p_is_deleted BOOLEAN
)
LANGUAGE plpgsql AS $$
BEGIN
    UPDATE rw_users 
    SET 
        rw_user_name = COALESCE(p_new_name, rw_user_name)
        -- Si agregas una columna rw_user_deleted a tu tabla, la actualizarías aquí con p_is_deleted
    WHERE rw_user_id = p_user_id;
END;
$$;

-- Procedimiento 2: Consulta de usuarios
CREATE OR REPLACE PROCEDURE rw_get_user(
    p_user_id INTEGER,
    OUT r_user_name VARCHAR,
    OUT r_role VARCHAR
)
LANGUAGE plpgsql AS $$
BEGIN
    SELECT rw_user_name, rw_role 
    INTO r_user_name, r_role
    FROM rw_users 
    WHERE rw_user_id = p_user_id;
END;
$$;