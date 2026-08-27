require('dotenv').config();
require('dns').setDefaultResultOrder('ipv4first');
const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
async function run() {
  try {
    await pool.query("INSERT INTO rw_channel (rw_channel_id, rw_channel_name, rw_channel_status) VALUES (1, 'General', 'active') ON CONFLICT (rw_channel_id) DO NOTHING;");
    await pool.query("INSERT INTO rw_channel (rw_channel_id, rw_channel_name, rw_channel_status) VALUES (2, 'Equipo', 'active') ON CONFLICT (rw_channel_id) DO NOTHING;");
    
    // Asignar todos los usuarios a los canales 1 y 2
    const users = await pool.query("SELECT rw_user_id FROM rw_users");
    for (let row of users.rows) {
        await pool.query("INSERT INTO rw_conect (rw_user_id, rw_channel_id) VALUES ($1, 1) ON CONFLICT DO NOTHING;", [row.rw_user_id]);
        await pool.query("INSERT INTO rw_conect (rw_user_id, rw_channel_id) VALUES ($1, 2) ON CONFLICT DO NOTHING;", [row.rw_user_id]);
    }
    console.log("Canales creados y usuarios asignados.");
  } catch(e) {
    console.error(e);
  } finally {
    pool.end();
  }
}
run();
