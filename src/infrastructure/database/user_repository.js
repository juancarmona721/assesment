const User = require('../../domain/user')


class UserRepository {
    constructor(dbConection) {
        this.db = dbConection
    }

    async save(user) {
        const query = `
            INSERT INTO rw_users (rw_user_name, rw_password, rw_role) 
            VALUES ($1, $2, $3) 
            RETURNING rw_user_id, rw_created_at;
        `;

        const values = [user.name, user.password, user.role];
        const result = await this.db.query(query, values);
        const insertedData = result.rows[0];

        // Añadir usuario a canales por defecto (1 y 2) para poder usar el chat
        try {
            await this.db.query(
                `INSERT INTO rw_conect (rw_user_id, rw_channel_id) VALUES ($1, 1), ($1, 2) ON CONFLICT DO NOTHING`,
                [insertedData.rw_user_id]
            );
        } catch(err) {
            console.log('Canales por defecto no existen todavía, omite asignación.');
        }

        return new User(
            insertedData.rw_user_id,
            user.name,
            user.password,
            user.role,
            insertedData.rw_created_at
        );
    }

    async findByName(name) {
        const query = `SELECT * FROM rw_users WHERE rw_user_name = $1;`;
        const result = await this.db.query(query, [name]);
        
        if (result.rows.length === 0) return null;
        
        const row = result.rows[0];
        return new User(
            row.rw_user_id,
            row.rw_user_name,
            row.rw_password,
            row.rw_role,
            row.rw_created_at
        );
    }
}

module.exports = UserRepository