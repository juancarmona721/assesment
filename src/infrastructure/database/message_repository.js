const OpenAI = require('openai');

class MessageRepository {
    constructor(dbPool) {
        this.db = dbPool;
        this.openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    }

    async saveMessage(userId, channelId, content) {
        const client = await this.db.connect();
        try {
            await client.query('BEGIN');

            // SET RLS config for this transaction
            await client.query("SELECT set_config('app.current_user_id', $1, true)", [userId.toString()]);

            // 1. Guardar el mensaje
            const msgResult = await client.query(
                `INSERT INTO rw_messages (rw_message_sent_by, rw_message_in_channel, rw_message_content, rw_message_status) 
                 VALUES ($1, $2, $3, 'sent') RETURNING rw_message_id`,
                [userId, channelId, content]
            );
            const messageId = msgResult.rows[0].rw_message_id;

            // 2. Generar el vector (embedding) con OpenAI
            const embeddingResponse = await this.openai.embeddings.create({
                model: "text-embedding-3-small",
                input: content,
            });
            const vector = embeddingResponse.data[0].embedding;
            const vectorStr = `[${vector.join(',')}]`;

            // 3. Guardar el vector
            await client.query(
                `INSERT INTO rw_vector (rw_message_id, rw_embedding) VALUES ($1, $2)`,
                [messageId, vectorStr]
            );

            await client.query('COMMIT');
            return messageId;
        } catch (error) {
            await client.query('ROLLBACK');
            throw error;
        } finally {
            client.release();
        }
    }

    async getMessages(userId, channelId, cursorId = null, limit = 50) {
        const client = await this.db.connect();
        try {
            await client.query('BEGIN');
            await client.query("SELECT set_config('app.current_user_id', $1, true)", [userId.toString()]);
            
            let queryStr = `
                 SELECT m.rw_message_id as id, m.rw_message_content as content, u.rw_user_name as sender, m.rw_message_sent_time 
                 FROM rw_messages m 
                 JOIN rw_users u ON m.rw_message_sent_by = u.rw_user_id
                 WHERE m.rw_message_in_channel = $1 AND m.rw_message_deleted = FALSE
            `;
            const params = [channelId];
            
            if (cursorId) {
                params.push(cursorId);
                queryStr += ` AND m.rw_message_id < $2`;
            }
            
            params.push(limit);
            queryStr += ` ORDER BY m.rw_message_id DESC LIMIT $${params.length}`;
            
            const result = await client.query(queryStr, params);
            
            await client.query('COMMIT');
            
            // Revertimos para que el frontend los muestre del más antiguo al más reciente
            return result.rows.reverse();
            
        } catch(error) {
            await client.query('ROLLBACK');
            throw error;
        } finally {
            client.release();
        }
    }

    async updateMessage(userId, messageId, newContent) {
        const client = await this.db.connect();
        try {
            await client.query('BEGIN');
            await client.query("SELECT set_config('app.current_user_id', $1, true)", [userId.toString()]);
            
            // 1. Check if user is the sender (only sender can edit)
            const check = await client.query(`SELECT rw_message_sent_by FROM rw_messages WHERE rw_message_id = $1`, [messageId]);
            if (check.rows.length === 0) throw new Error('Mensaje no encontrado');
            if (check.rows[0].rw_message_sent_by !== parseInt(userId)) throw new Error('No puedes editar un mensaje que no es tuyo');

            // 2. Update message content (trigger will automatically delete the old vector)
            await client.query(
                `UPDATE rw_messages SET rw_message_content = $1, rw_message_edited = NOW() WHERE rw_message_id = $2`,
                [newContent, messageId]
            );

            // 3. Generate new embedding
            const embeddingResponse = await this.openai.embeddings.create({
                model: "text-embedding-3-small",
                input: newContent,
            });
            const vector = embeddingResponse.data[0].embedding;
            const vectorStr = `[${vector.join(',')}]`;

            // 4. Insert new vector
            await client.query(
                `INSERT INTO rw_vector (rw_message_id, rw_embedding) VALUES ($1, $2)`,
                [messageId, vectorStr]
            );

            await client.query('COMMIT');
            return true;
        } catch (error) {
            await client.query('ROLLBACK');
            throw error;
        } finally {
            client.release();
        }
    }

    async deleteMessage(userId, messageId) {
        const client = await this.db.connect();
        try {
            await client.query('BEGIN');
            await client.query("SELECT set_config('app.current_user_id', $1, true)", [userId.toString()]);
            
            // 1. Check if user is the sender
            const check = await client.query(`SELECT rw_message_sent_by FROM rw_messages WHERE rw_message_id = $1`, [messageId]);
            if (check.rows.length === 0) throw new Error('Mensaje no encontrado');
            if (check.rows[0].rw_message_sent_by !== parseInt(userId)) throw new Error('No puedes borrar un mensaje que no es tuyo');

            // 2. Soft delete (trigger will automatically delete the vector)
            await client.query(
                `UPDATE rw_messages SET rw_message_deleted = TRUE WHERE rw_message_id = $1`,
                [messageId]
            );

            await client.query('COMMIT');
            return true;
        } catch (error) {
            await client.query('ROLLBACK');
            throw error;
        } finally {
            client.release();
        }
    }
}

module.exports = MessageRepository;
