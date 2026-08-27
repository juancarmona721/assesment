-- Consulta 2: Búsqueda de mensajes con resaltado del término encontrado.
-- Nota: PostgreSQL no tiene resaltado nativo (HTML) en texto plano a menos que usemos ts_headline con Full Text Search.

SELECT 
    m.rw_message_id, 
    m.rw_message_sent_time,
    u.rw_user_name,
    ts_headline('spanish', m.rw_message_content, plainto_tsquery('spanish', $1)) as content_highlighted
FROM rw_messages m
JOIN rw_users u ON m.rw_message_sent_by = u.rw_user_id
WHERE m.rw_message_deleted = FALSE 
  AND to_tsvector('spanish', m.rw_message_content) @@ plainto_tsquery('spanish', $1)
ORDER BY m.rw_message_sent_time DESC
LIMIT 20;
