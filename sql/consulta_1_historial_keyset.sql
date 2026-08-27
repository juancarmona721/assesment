-- Consulta 1: Historial de mensajes de un canal con paginación por keyset.
-- Recupera los últimos 50 mensajes de un canal específico usando el ID como cursor.

SELECT 
    m.rw_message_id, 
    m.rw_message_content, 
    u.rw_user_name, 
    m.rw_message_sent_time 
FROM rw_messages m 
JOIN rw_users u ON m.rw_message_sent_by = u.rw_user_id
WHERE m.rw_message_in_channel = $1 
  AND m.rw_message_deleted = FALSE
  -- El cursor es opcional, si viene de la petición se descomenta:
  -- AND m.rw_message_id < $2
ORDER BY m.rw_message_id DESC 
LIMIT 50;
