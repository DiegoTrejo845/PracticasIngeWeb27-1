// US-01 (DUPT-72): arma la aplicación de Express. app.js solo la arranca; así las pruebas
// automáticas (US-08) pueden crearla sin ocupar el puerto 3001.
import express from 'express';
import cors from 'cors';

import authRoutes from './routes/authRoutes.js';
import { userRepository } from './repositories/userRepository.js';

export function createApp() {
    const app = express();

    // Acepta el cliente de Vite en cualquier puerto de localhost
    // (si el 5173 está ocupado, Vite abre el 5174).
    app.use(cors({
        origin: /^http:\/\/(localhost|127\.0\.0\.1):\d+$/
    }));

    // El cuerpo llega en JSON; si pasa de 20 kb se rechaza (413).
    app.use(express.json({ limit: '20kb' }));

    // Ruta principal.
    app.get('/', (req, res) => {
        res.status(200).json({
            message: 'Servidor de usuarios funcionando correctamente.'
        });
    });

    // DUPT-72: estado del servidor y cuántos usuarios hay.
    app.get('/api/health', async (req, res) => {
        try {
            const users = await userRepository.findAll();

            return res.status(200).json({
                success: true,
                status: 'ok',
                users: users.length
            });

        } catch (error) {
            console.error('Error al leer users.json:', error);

            return res.status(500).json({
                success: false,
                message: 'No se pudo leer el archivo de usuarios.'
            });
        }
    });

    // Conectar rutas.
    app.use('/api/users', authRoutes);

    // DUPT-73: una ruta que no existe también responde en JSON.
    app.use((req, res) => {
        res.status(404).json({
            success: false,
            message: `No existe la ruta ${req.method} ${req.path}.`
        });
    });

    // DUPT-73: errores antes de llegar a las rutas (JSON mal escrito o muy grande).
    // Se responde en JSON y sin mostrar rutas de la computadora.
    app.use((error, req, res, next) => {
        if (error.type === 'entity.parse.failed') {
            return res.status(400).json({
                success: false,
                message: 'Los datos enviados no son un JSON válido.'
            });
        }

        if (error.type === 'entity.too.large') {
            return res.status(413).json({
                success: false,
                message: 'Los datos enviados son demasiado grandes.'
            });
        }

        console.error('Error inesperado:', error);

        return res.status(500).json({
            success: false,
            message: 'Error interno del servidor.'
        });
    });

    return app;
}
