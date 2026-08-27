const express = require('express');
const router = express.Router();
const RegisterUserUseCase = require('../use_cases/register_user');
const LoginUserUseCase = require('../use_cases/login_user');

function AuthRouter(userRepository, passwordHasher, tokenGenerator) {
    const activeSessions = new Set();
    router.post('/register', async (req, res) => {
        try {
            const userData = req.body;
            const registerUserUseCase = new RegisterUserUseCase(userRepository, passwordHasher);
            const newUser = await registerUserUseCase.execute(userData);

            const tokens = tokenGenerator.generate(newUser);

            activeSessions.add(newUser.id);

            res.status(201).json({
                message: 'User creado exitosamente',
                user: newUser,
                tokens: tokens
            });
        } catch (error) {
            console.error(error);
            res.status(500).json({ error: 'error al registrar el usuario' });
        }
    });

    router.post('/login', async (req, res) => {
        try {
            const { name, password } = req.body;
            const loginUserUseCase = new LoginUserUseCase(userRepository, passwordHasher, tokenGenerator);
            const result = await loginUserUseCase.execute(name, password);
            
            if (activeSessions.has(result.user.id)) {
                return res.status(403).json({ error: 'Ya tienes una sesión activa en otro navegador.' });
            }

            activeSessions.add(result.user.id);
            
            res.json(result);
        } catch (error) {
            console.error(error);
            res.status(401).json({ error: error.message });
        }
    });

    router.post('/logout', (req, res) => {
        const { userId } = req.body;
        if (userId) {
            activeSessions.delete(userId);
        }
        res.json({ message: 'Sesión cerrada exitosamente' });
    });

    const jwt = require('jsonwebtoken');

    router.post('/refresh', (req, res) => {
        const { refreshToken } = req.body;
        if (!refreshToken) return res.status(401).json({ error: 'Refresh Token requerido' });

        jwt.verify(refreshToken, process.env.JWT_SECRET || 'desarrollo_secreto_super_seguro', (err, user) => {
            if (err) return res.status(403).json({ error: 'Refresh Token inválido' });
            
            // Generar un nuevo par de tokens
            const payload = { id: user.id, role: user.role };
            const tokens = tokenGenerator.generate(payload);
            
            res.json({ tokens });
        });
    });

    return router;
}

module.exports = AuthRouter;
