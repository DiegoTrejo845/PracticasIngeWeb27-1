import express from 'express';
import { userService } from '../services/userService.js';

const router = express.Router();

// Consultar todos los usuarios.
router.get('/', async (req, res) => {
    try {
        const users = await userService.getAllUsers();

        return res.status(200).json({
            success: true,
            users
        });

    } catch (error) {
        console.error('Error al consultar usuarios:', error);

        return res.status(500).json({
            success: false,
            message: 'Error interno al consultar los usuarios.'
        });
    }
});

// Buscar usuarios por nombre, correo o ID.
router.get('/search', async (req, res) => {
    try {
        const { q } = req.query;

        if (typeof q !== 'string' || !q.trim()) {
            return res.status(400).json({
                success: false,
                message: 'Debes proporcionar un término de búsqueda.'
            });
        }

        const users = await userService.searchUsers(q);

        return res.status(200).json({
            success: true,
            users
        });

    } catch (error) {
        console.error('Error al buscar usuarios:', error);

        return res.status(500).json({
            success: false,
            message: 'Error interno al buscar usuarios.'
        });
    }
});

// Actualizar la información de un usuario.
router.put('/:id', async (req, res) => {
    try {
        const { id } = req.params;

        if (!/^\d+$/.test(id)) {
            return res.status(400).json({
                success: false,
                message: 'El ID debe ser numérico.'
            });
        }

        const result = await userService.updateUser(id, req.body);

        if (result.error) {
            return res.status(result.status).json({
                success: false,
                message: result.error
            });
        }

        return res.status(result.status).json({
            success: true,
            message: 'Usuario actualizado correctamente.',
            user: result.user
        });

    } catch (error) {
        console.error('Error al actualizar usuario:', error);

        return res.status(500).json({
            success: false,
            message: 'Error interno al actualizar el usuario.'
        });
    }
});

// Consultar un usuario por ID.
router.get('/:id', async (req, res) => {
    try {
        const { id } = req.params;

        if (!/^\d+$/.test(id)) {
            return res.status(400).json({
                success: false,
                message: 'El ID debe ser numérico.'
            });
        }

        const user = await userService.getUserById(id);

        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'Usuario no encontrado.'
            });
        }

        return res.status(200).json({
            success: true,
            user
        });

    } catch (error) {
        console.error('Error al consultar usuario:', error);

        return res.status(500).json({
            success: false,
            message: 'Error interno al consultar el usuario.'
        });
    }
});

export default router;