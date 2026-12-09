import express from 'express';
import cors from 'cors';

import authRoutes from './routes/authRoutes.js';
import userRoutes from './routes/userRoutes.js';

const app = express();
const PORT = 3001;

// Configuración de middleware.
app.use(cors({
    origin: 'http://localhost:5173'
}));

app.use(express.json());

// Ruta principal.
app.get('/', (req, res) => {
    res.status(200).json({
        message: 'Servidor de usuarios funcionando correctamente.'
    });
});

// Conectar rutas.
app.use('/api/users', userRoutes);
app.use('/api/users', authRoutes);

// Iniciar servidor.
app.listen(PORT, () => {
    console.log(`Servidor funcionando en http://localhost:${PORT}`);
});