-- Consulta 4: Consumo acumulado del copiloto por usuario.
-- Sumariza la cantidad de mensajes generados por la IA en respuesta a un usuario.
-- Asume que la IA responde bajo el rol "ia" o un user_id específico del bot.

SELECT 
    u.rw_user_name,
    COUNT(m.rw_message_id) AS total_ai_messages,
    -- Suponiendo un coste fijo o calculado por tokens si existiese la columna
    COUNT(m.rw_message_id) * 0.002 AS estimated_cost_usd 
FROM rw_messages m
JOIN rw_users u ON m.rw_message_sent_by = u.rw_user_id
WHERE u.rw_role = 'ai_bot' 
  -- Podemos filtrar los mensajes que están en los canales del usuario
  AND m.rw_message_in_channel IN (
      SELECT rw_channel_id FROM rw_conect WHERE rw_user_id = $1
  )
GROUP BY u.rw_user_name;
