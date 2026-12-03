import express from 'express';
import { authService } from '../services/authService.js';

const router = express.Router();

// Ruta para registrar un usuario.
router.post('/register', async (req, res) => {
    try {
        const result = await authService.registerUser(req.body);

        if (result.error) {
            return res.status(result.status).json({
                success: false,
                message: result.error
            });
        }

        return res.status(result.status).json({
            success: true,
            message: 'Usuario registrado correctamente.',
            user: result.user
        });

    } catch (error) {
        console.error('Error al registrar usuario:', error);

        return res.status(500).json({
            success: false,
            message: 'Ocurrió un error interno al registrar el usuario.'
        });
    }
});

export default router;