// US-06 (DUPT-83): después de 5 intentos fallidos con el mismo correo, se bloquea 15 minutos.
// Así nadie puede probar contraseñas una tras otra hasta atinarle.
const MAX_INTENTOS = 5;
const BLOQUEO_MS = 15 * 60 * 1000;

// clave (por ejemplo 'login:ana@correo.com') → { fallos, bloqueadoHasta }
const intentos = new Map();

// Minutos que le faltan al bloqueo, o 0 si no está bloqueado.
function minutesBlocked(clave) {
    const registro = intentos.get(clave);

    if (!registro || !registro.bloqueadoHasta) {
        return 0;
    }

    const restante = registro.bloqueadoHasta - Date.now();

    if (restante <= 0) {
        intentos.delete(clave);
        return 0;
    }

    return Math.ceil(restante / 60000);
}

// Contar un intento fallido; al quinto empieza el bloqueo.
function registerFailure(clave) {
    const registro = intentos.get(clave) || { fallos: 0, bloqueadoHasta: 0 };

    registro.fallos += 1;

    if (registro.fallos >= MAX_INTENTOS) {
        registro.fallos = 0;
        registro.bloqueadoHasta = Date.now() + BLOQUEO_MS;
    }

    intentos.set(clave, registro);
}

// Borrar los fallos cuando el intento sale bien.
function reset(clave) {
    intentos.delete(clave);
}

export const attemptLimiter = {
    minutesBlocked,
    registerFailure,
    reset
};
