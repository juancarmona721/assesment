-- Consulta 3: Recuperación de contexto para el copiloto con permisos en SQL.
-- Busca los mensajes más similares (K-NN) utilizando la extensión pgvector.
-- La seguridad se garantiza porque el RLS de rw_messages y rw_vector filtra 
-- los resultados automáticamente basándose en app.current_user_id.

SELECT set_config('app.current_user_id', $1, true);

SELECT 
    m.rw_message_id, 
    m.rw_message_content, 
    1 - (v.rw_embedding <=> $2::vector) as similarity
FROM rw_vector v
JOIN rw_messages m ON v.rw_message_id = m.rw_message_id
WHERE m.rw_message_deleted = FALSE
ORDER BY v.rw_embedding <=> $2::vector
LIMIT 5;
