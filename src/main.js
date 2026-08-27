require('dotenv').config();
require('dns').setDefaultResultOrder('ipv4first');
const express = require('express');
const { Pool } = require('pg');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

const UserRepository = require('./infrastructure/database/user_repository');
const AuthRouter = require('./api/auth_router');

const app = express();
app.use(express.json());
const path = require('path');
app.use(express.static(path.join(__dirname, '../frontend')));

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '../frontend/index.html'));
});

const dbConnection = new Pool({
    connectionString: process.env.DATABASE_URL
});

const passwordHasher = {
    hash: async (password) => {
        const saltRounds = 10;
        return await bcrypt.hash(password, saltRounds);
    },
    compare: async (raw, hashed) => {
        return await bcrypt.compare(raw, hashed);
    }
};

const tokenGenerator = {
    generate: (user) => {
        const payload = { id: user.id, role: user.role };
        const secret = process.env.JWT_SECRET || 'desarrollo_secreto_super_seguro';
        
        const accessToken = jwt.sign(payload, secret, { expiresIn: '15m' });
        const refreshToken = jwt.sign(payload, secret, { expiresIn: '7d' });
        
        return { accessToken, refreshToken };
    }
};

const userRepository = new UserRepository(dbConnection);
const authRouter = AuthRouter(userRepository, passwordHasher, tokenGenerator);

const MessageRepository = require('./infrastructure/database/message_repository');
const MessageRouter = require('./api/message_router');

const messageRepository = new MessageRepository(dbConnection);
const messageRouter = new MessageRouter(messageRepository);

// Allow CORS for the frontend explicitly
const cors = require('cors');
app.use(cors());

app.use('/api/auth', authRouter);
app.use('/api/messages', messageRouter.getRouter());

// Middleware para verificar token en nuevas rutas
const verifyToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    if (!token) return res.status(401).json({ error: 'Acceso denegado' });
    jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
        if (err) return res.status(403).json({ error: 'Token inválido' });
        req.user = user;
        next();
    });
};

// Obtener lista de usuarios para chatear
app.get('/api/users', verifyToken, async (req, res) => {
    try {
        // Excluimos al usuario actual para no chatear consigo mismo
        const result = await dbConnection.query('SELECT rw_user_id as id, rw_user_name as name FROM rw_users WHERE rw_user_id != $1', [req.user.id]);
        res.json(result.rows);
    } catch(err) {
        console.error(err);
        res.status(500).json({ error: 'Error al obtener usuarios' });
    }
});

// Crear o recuperar un canal 1 a 1
app.post('/api/channels/direct', verifyToken, async (req, res) => {
    try {
        const { targetUserId } = req.body;
        const myUserId = req.user.id;
        
        // Buscar si ya existe un canal entre estos 2 usuarios
        // Asumimos que los canales 1 a 1 tienen rw_channel_status = 'direct'
        const existingChannel = await dbConnection.query(`
            SELECT c.rw_channel_id 
            FROM rw_channel c
            JOIN rw_conect c1 ON c.rw_channel_id = c1.rw_channel_id AND c1.rw_user_id = $1
            JOIN rw_conect c2 ON c.rw_channel_id = c2.rw_channel_id AND c2.rw_user_id = $2
            WHERE c.rw_channel_status = 'direct'
            LIMIT 1
        `, [myUserId, targetUserId]);

        if (existingChannel.rows.length > 0) {
            return res.json({ channelId: existingChannel.rows[0].rw_channel_id });
        }

        // Si no existe, crear el canal
        const newChannel = await dbConnection.query(
            "INSERT INTO rw_channel (rw_channel_name, rw_channel_status) VALUES ($1, 'direct') RETURNING rw_channel_id",
            ['Chat Directo']
        );
        const channelId = newChannel.rows[0].rw_channel_id;

        // Conectar a los dos usuarios
        await dbConnection.query("INSERT INTO rw_conect (rw_user_id, rw_channel_id) VALUES ($1, $2)", [myUserId, channelId]);
        await dbConnection.query("INSERT INTO rw_conect (rw_user_id, rw_channel_id) VALUES ($1, $2)", [targetUserId, channelId]);

        res.json({ channelId });
    } catch(err) {
        console.error(err);
        res.status(500).json({ error: 'Error creando canal' });
    }
});

const PORT = process.env.PORT || 3000;
const server = app.listen(PORT, () => {
    console.log(`Servidor Node.js corriendo en el puerto ${PORT}`);
});

server.on('error', (err) => {
    console.error('Error al iniciar el servidor:', err);
});
