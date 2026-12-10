import express from 'express';
import { authService } from '../services/authService.js';
import { requireAuth, permitir, readToken } from '../middlewares/auth.js';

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

// US-06 (DUPT-83): iniciar sesión.
router.post('/login', async (req, res) => {
    try {
        const result = await authService.login(req.body);

        if (result.error) {
            return res.status(result.status).json({
                success: false,
                message: result.error
            });
        }

        return res.status(result.status).json({
            success: true,
            message: `Bienvenido, ${result.user.name}.`,
            token: result.token,
            user: result.user
        });

    } catch (error) {
        console.error('Error al iniciar sesión:', error);

        return res.status(500).json({
            success: false,
            message: 'Ocurrió un error interno al iniciar sesión.'
        });
    }
});

// US-06 (DUPT-83): consultar de quién es la sesión del token.
router.get('/session', async (req, res) => {
    try {
        const result = await authService.currentUser(readToken(req));

        if (result.error) {
            return res.status(result.status).json({
                success: false,
                message: result.error
            });
        }

        return res.status(result.status).json({
            success: true,
            user: result.user
        });

    } catch (error) {
        console.error('Error al consultar la sesión:', error);

        return res.status(500).json({
            success: false,
            message: 'Ocurrió un error interno al consultar la sesión.'
        });
    }
});

// Tablero: lista de usuarios. Ruta protegida: primero requireAuth (¿hay sesión?) y después
// permitir (¿su rol puede usarla?). Si alguno no pasa, responde él y la ruta nunca se ejecuta.
router.get('/', requireAuth, permitir('administrador'), async (req, res) => {
    try {
        const users = await authService.listUsers();

        return res.status(200).json({
            success: true,
            users
        });

    } catch (error) {
        console.error('Error al consultar los usuarios:', error);

        return res.status(500).json({
            success: false,
            message: 'Ocurrió un error interno al consultar los usuarios.'
        });
    }
});

// US-08 (DUPT-87): cerrar sesión en el servidor.
router.post('/logout', (req, res) => {
    const result = authService.logout(readToken(req));

    if (result.error) {
        return res.status(result.status).json({
            success: false,
            message: result.error
        });
    }

    return res.status(result.status).json({
        success: true,
        message: 'Sesión cerrada.'
    });
});

// US-07 (DUPT-85), paso 1: correo → código temporal.
router.post('/recovery/request', async (req, res) => {
    try {
        const result = await authService.requestResetCode(req.body);

        if (result.error) {
            return res.status(result.status).json({
                success: false,
                message: result.error
            });
        }

        return res.status(result.status).json({
            success: true,
            message: 'Código temporal generado.',
            code: result.code,
            minutes: result.minutes,
            expiresAt: result.expiresAt
        });

    } catch (error) {
        console.error('Error al generar el código:', error);

        return res.status(500).json({
            success: false,
            message: 'Ocurrió un error interno al generar el código.'
        });
    }
});

// US-07 (DUPT-85), paso 2: código + contraseña nueva.
router.post('/recovery/reset', async (req, res) => {
    try {
        const result = await authService.resetPasswordWithCode(req.body);

        if (result.error) {
            return res.status(result.status).json({
                success: false,
                message: result.error
            });
        }

        return res.status(result.status).json({
            success: true,
            message: 'Contraseña actualizada. Ya puedes iniciar sesión.'
        });

    } catch (error) {
        console.error('Error al cambiar la contraseña:', error);

        return res.status(500).json({
            success: false,
            message: 'Ocurrió un error interno al cambiar la contraseña.'
        });
    }
});

export default router;