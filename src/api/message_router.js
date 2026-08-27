const express = require('express');
const jwt = require('jsonwebtoken');

class MessageRouter {
    constructor(messageRepository) {
        this.router = express.Router();
        this.messageRepo = messageRepository;
        this.setupRoutes();
    }

    // Middleware simple para verificar el token JWT (puedes moverlo a un archivo separado después)
    verifyToken(req, res, next) {
        const authHeader = req.headers['authorization'];
        const token = authHeader && authHeader.split(' ')[1];
        if (!token) return res.status(401).json({ error: 'Acceso denegado' });

        jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
            if (err) return res.status(403).json({ error: 'Token inválido' });
            req.user = user;
            next();
        });
    }

    setupRoutes() {
        this.router.post('/', this.verifyToken.bind(this), async (req, res) => {
            try {
                const { channelId, content } = req.body;
                const userId = req.user.id;

                if (!channelId || !content) {
                    return res.status(400).json({ error: 'El canal y el contenido son obligatorios' });
                }

                // Llama al repositorio directo por simplicidad arquitectónica solicitada
                const messageId = await this.messageRepo.saveMessage(userId, channelId, content);
                
                res.status(201).json({ message: 'Mensaje guardado e ingestado exitosamente', id: messageId });
            } catch (error) {
                console.error('Error enviando mensaje:', error);
                res.status(500).json({ error: 'Error interno del servidor' });
            }
        });

        this.router.get('/:channelId', this.verifyToken.bind(this), async (req, res) => {
            try {
                const channelId = req.params.channelId;
                const userId = req.user.id;
                const cursorId = req.query.cursor || null;
                const messages = await this.messageRepo.getMessages(userId, channelId, cursorId);
                res.status(200).json(messages);
            } catch(error) {
                console.error('Error obteniendo mensajes:', error);
                res.status(500).json({ error: 'Error interno' });
            }
        });

        this.router.put('/:id', this.verifyToken.bind(this), async (req, res) => {
            try {
                const messageId = req.params.id;
                const { content } = req.body;
                const userId = req.user.id;
                
                if (!content) return res.status(400).json({ error: 'El contenido es obligatorio' });

                await this.messageRepo.updateMessage(userId, messageId, content);
                res.status(200).json({ message: 'Mensaje actualizado' });
            } catch (error) {
                console.error('Error actualizando mensaje:', error);
                res.status(403).json({ error: error.message });
            }
        });

        this.router.delete('/:id', this.verifyToken.bind(this), async (req, res) => {
            try {
                const messageId = req.params.id;
                const userId = req.user.id;
                
                await this.messageRepo.deleteMessage(userId, messageId);
                res.status(200).json({ message: 'Mensaje eliminado' });
            } catch (error) {
                console.error('Error eliminando mensaje:', error);
                res.status(403).json({ error: error.message });
            }
        });
    }

    getRouter() {
        return this.router;
    }
}

module.exports = MessageRouter;
