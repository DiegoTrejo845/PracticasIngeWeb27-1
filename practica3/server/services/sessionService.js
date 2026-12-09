// US-06 (DUPT-83): sesiones en memoria. Cada inicio de sesión recibe un token aleatorio que
// el navegador manda después en el encabezado Authorization: Bearer <token>.
// Si el servidor se reinicia, las sesiones se pierden y hay que volver a entrar.
import { randomBytes } from 'node:crypto';

const DURACION_MS = 2 * 60 * 60 * 1000;   // 2 horas

// token → { userId, expira }
const sesiones = new Map();

// Crear una sesión y regresar su token (64 caracteres hexadecimales imposibles de adivinar).
function create(userId) {
    const token = randomBytes(32).toString('hex');

    sesiones.set(token, {
        userId,
        expira: Date.now() + DURACION_MS
    });

    return token;
}

// Regresar el id del usuario de un token, o null si no existe o ya venció.
function findUserId(token) {
    const sesion = sesiones.get(token);

    if (!sesion) {
        return null;
    }

    if (sesion.expira < Date.now()) {
        sesiones.delete(token);
        return null;
    }

    return sesion.userId;
}

export const sessionService = {
    create,
    findUserId
};
