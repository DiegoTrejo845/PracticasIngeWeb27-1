// Arranca el servidor. La aplicación (middlewares y rutas) se arma en createApp.js.
import { createApp } from './createApp.js';
import { userRepository } from './repositories/userRepository.js';

const PORT = Number(process.env.PORT) || 3001;

// DUPT-73: si data/users.json no existe, se crea con [] antes de arrancar.
await userRepository.ensureFile();

// Iniciar servidor.
createApp().listen(PORT, () => {
    console.log(`Servidor funcionando en http://localhost:${PORT}`);
    console.log(`Usuarios en ${userRepository.filePath()}`);
});
