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

// US-08 (DUPT-87): cerrar una sesión (al presionar «Cerrar sesión»).
function remove(token) {
    sesiones.delete(token);
}

// US-08 (DUPT-88): cerrar todas las sesiones de un usuario (cuando cambia su contraseña).
function removeAllForUser(userId) {
    for (const [token, sesion] of sesiones) {
        if (sesion.userId === userId) {
            sesiones.delete(token);
        }
    }
}

export const sessionService = {
    create,
    findUserId,
    remove,
    removeAllForUser
};
