import { randomBytes, randomInt, scryptSync, timingSafeEqual } from 'node:crypto';
import { userRepository } from '../repositories/userRepository.js';
import { sessionService } from './sessionService.js';
import { attemptLimiter } from './attemptLimiter.js';

// Generar salt y hash de la contraseña.
function hashPassword(password) {
    const salt = randomBytes(16).toString('hex');

    const hash = scryptSync(password, salt, 64).toString('hex');

    return `${salt}:${hash}`;
}

// Verificar una contraseña.
function verifyPassword(password, storedPassword) {
    const [salt, originalHash] = storedPassword.split(':');

    const hash = scryptSync(password, salt, 64);

    const originalBuffer = Buffer.from(originalHash, 'hex');

    return timingSafeEqual(hash, originalBuffer);
}

// Validar los datos del registro.
function validateRegistration(data) {
    // DUPT-73: sin cuerpo o con algo que no es un objeto, 400 en lugar de un error 500.
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
        return 'Los datos enviados no son válidos.';
    }

    const { name, email, password, confirmPassword } = data;

    if (!name || !email || !password || !confirmPassword) {
        return 'Todos los campos son obligatorios.';
    }

    if (typeof name !== 'string' ||
        typeof email !== 'string' ||
        typeof password !== 'string' ||
        typeof confirmPassword !== 'string') {
        return 'Los datos enviados no son válidos.';
    }

    if (name.trim().length < 2) {
        return 'El nombre debe tener al menos 2 caracteres.';
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailRegex.test(email.trim())) {
        return 'Ingresa un correo electrónico válido.';
    }

    if (password.length < 8) {
        return 'La contraseña debe tener al menos 8 caracteres.';
    }

    if (password !== confirmPassword) {
        return 'Las contraseñas no coinciden.';
    }

    return null;
}

// Registrar un usuario.
async function registerUser(data) {
    const validationError = validateRegistration(data);

    if (validationError) {
        return {
            error: validationError,
            status: 400
        };
    }

    const email = data.email.trim().toLowerCase();

    const existingUser = await userRepository.findByEmail(email);

    if (existingUser) {
        return {
            error: 'Ya existe una cuenta registrada con ese correo.',
            status: 409
        };
    }

    const newUser = {
        id: Date.now(),
        name: data.name.trim(),
        email,
        password: hashPassword(data.password),
        role: 'operativo',   // el administrador se asigna a mano en el JSON
        status: 'activo',
        createdAt: new Date().toISOString()   // fecha de registro, para el tablero
    };

    // DUPT-73: create regresa null si otro registro con el mismo correo entró primero.
    const created = await userRepository.create(newUser);

    if (!created) {
        return {
            error: 'Ya existe una cuenta registrada con ese correo.',
            status: 409
        };
    }

    return {
        user: {
            id: newUser.id,
            name: newUser.name,
            email: newUser.email,
            role: newUser.role,
            status: newUser.status
        },
        status: 201
    };
}

// US-06 (DUPT-83): hash de relleno. Si el correo no existe, igual se compara contra este
// hash: así la respuesta tarda lo mismo y no se puede averiguar qué correos están registrados.
const DUMMY_HASH = hashPassword('cuenta-que-no-existe');

// Un solo mensaje para correo o contraseña incorrectos: no dice cuál de los dos falló.
const MENSAJE_LOGIN = 'Correo o contraseña incorrectos.';

// Datos que sí pueden salir del servidor (nunca el hash de la contraseña).
function publicUser(user) {
    return {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        status: user.status
    };
}

// US-06 (DUPT-83): iniciar sesión comparando contra el hash guardado.
async function login(data) {
    if (!data || typeof data !== 'object' ||
        typeof data.email !== 'string' ||
        typeof data.password !== 'string' ||
        !data.email.trim() || !data.password) {
        return {
            error: 'Escribe tu correo y tu contraseña.',
            status: 400
        };
    }

    const email = data.email.trim().toLowerCase();
    const clave = `login:${email}`;

    // 5 intentos fallidos con este correo: bloqueado 15 minutos.
    const minutos = attemptLimiter.minutesBlocked(clave);

    if (minutos > 0) {
        return {
            error: `Demasiados intentos fallidos. Intenta de nuevo en ${minutos} ${minutos === 1 ? 'minuto' : 'minutos'}.`,
            status: 429
        };
    }

    const user = await userRepository.findByEmail(email);
    const correcta = verifyPassword(data.password, user ? user.password : DUMMY_HASH);

    if (!user || !correcta) {
        attemptLimiter.registerFailure(clave);

        return {
            error: MENSAJE_LOGIN,
            status: 401
        };
    }

    // Que la cuenta está inactiva solo se dice si la contraseña es correcta.
    if (user.status !== 'activo') {
        return {
            error: 'Tu cuenta está inactiva.',
            status: 403
        };
    }

    attemptLimiter.reset(clave);

    return {
        token: sessionService.create(user.id),
        user: publicUser(user),
        status: 200
    };
}

// US-06 (DUPT-83): de quién es un token. 401 si no existe, ya venció o el usuario ya no está.
async function currentUser(token) {
    const userId = token ? sessionService.findUserId(token) : null;
    const user = userId ? await userRepository.findById(userId) : null;

    if (!user) {
        return {
            error: 'Tu sesión terminó. Inicia sesión otra vez.',
            status: 401
        };
    }

    return {
        user: publicUser(user),
        status: 200
    };
}

// Tablero: la lista de usuarios para el administrador, sin hashes ni códigos.
async function listUsers() {
    const users = await userRepository.findAll();

    return users.map(user => ({
        ...publicUser(user),
        createdAt: user.createdAt
    }));
}

// US-08 (DUPT-87): cerrar sesión también en el servidor; el token ya no sirve.
function logout(token) {
    if (!token || !sessionService.findUserId(token)) {
        return {
            error: 'No hay una sesión abierta.',
            status: 401
        };
    }

    sessionService.remove(token);

    return {
        status: 200
    };
}

// US-07 (DUPT-85): minutos que dura el código temporal. Se pueden cambiar con la variable
// RESET_CODE_MINUTES para probar que vence sin esperar 15 minutos.
function resetCodeMinutes() {
    return Number(process.env.RESET_CODE_MINUTES) || 15;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CODE_REGEX = /^\d{6}$/;

// US-07 (DUPT-85), paso 1: generar el código temporal de 6 dígitos.
async function requestResetCode(data) {
    if (!data || typeof data !== 'object' ||
        typeof data.email !== 'string' ||
        !EMAIL_REGEX.test(data.email.trim())) {
        return {
            error: 'Ingresa un correo electrónico válido.',
            status: 400
        };
    }

    const user = await userRepository.findByEmail(data.email.trim());

    if (!user) {
        return {
            error: 'No hay una cuenta con este correo.',
            status: 404
        };
    }

    if (user.status !== 'activo') {
        return {
            error: 'Tu cuenta está inactiva.',
            status: 403
        };
    }

    // randomInt usa el generador seguro de Node (Math.random se puede predecir).
    const code = String(randomInt(0, 1000000)).padStart(6, '0');
    const minutes = resetCodeMinutes();
    const expiresAt = new Date(Date.now() + minutes * 60 * 1000).toISOString();

    // Se guarda solo el hash del código, igual que la contraseña.
    // Pedir otro código reemplaza al anterior.
    await userRepository.update(user.id, {
        resetCodeHash: hashPassword(code),
        resetCodeExpiresAt: expiresAt
    });

    // Como pidió el profesor, el código se regresa para mostrarlo en pantalla
    // (en una aplicación real se mandaría por correo).
    return {
        code,
        minutes,
        expiresAt,
        status: 200
    };
}

// US-07 (DUPT-85), paso 2: con el código correcto y vigente se cambia la contraseña.
async function resetPasswordWithCode(data) {
    if (!data || typeof data !== 'object' ||
        typeof data.email !== 'string' ||
        typeof data.code !== 'string' ||
        typeof data.password !== 'string' ||
        typeof data.confirmPassword !== 'string') {
        return {
            error: 'Los datos enviados no son válidos.',
            status: 400
        };
    }

    const email = data.email.trim().toLowerCase();
    const code = data.code.trim();

    if (!CODE_REGEX.test(code)) {
        return {
            error: 'El código tiene 6 dígitos.',
            status: 400
        };
    }

    if (data.password.length < 8) {
        return {
            error: 'La contraseña debe tener al menos 8 caracteres.',
            status: 400
        };
    }

    if (data.password !== data.confirmPassword) {
        return {
            error: 'Las contraseñas no coinciden.',
            status: 400
        };
    }

    // 5 códigos equivocados con este correo: bloqueado 15 minutos.
    const clave = `codigo:${email}`;
    const minutos = attemptLimiter.minutesBlocked(clave);

    if (minutos > 0) {
        return {
            error: `Demasiados intentos fallidos. Intenta de nuevo en ${minutos} ${minutos === 1 ? 'minuto' : 'minutos'}.`,
            status: 429
        };
    }

    const user = await userRepository.findByEmail(email);

    if (!user) {
        return {
            error: 'No hay una cuenta con este correo.',
            status: 404
        };
    }

    if (!user.resetCodeHash) {
        return {
            error: 'Primero solicita un código temporal.',
            status: 400
        };
    }

    if (Date.parse(user.resetCodeExpiresAt) < Date.now()) {
        return {
            error: 'El código ya venció. Solicita uno nuevo.',
            status: 401
        };
    }

    if (!verifyPassword(code, user.resetCodeHash)) {
        attemptLimiter.registerFailure(clave);

        return {
            error: 'El código no es correcto.',
            status: 401
        };
    }

    // Contraseña nueva con hash. El código se borra (undefined no se escribe en el JSON):
    // sirve una sola vez.
    await userRepository.update(user.id, {
        password: hashPassword(data.password),
        resetCodeHash: undefined,
        resetCodeExpiresAt: undefined
    });

    attemptLimiter.reset(clave);

    // US-08 (DUPT-88): quien tenía la sesión abierta con la contraseña anterior
    // (por ejemplo, alguien que la adivinó) ya no puede seguir dentro.
    sessionService.removeAllForUser(user.id);

    return {
        status: 200
    };
}

export const authService = {
    hashPassword,
    verifyPassword,
    validateRegistration,
    registerUser,
    login,
    currentUser,
    listUsers,
    logout,
    requestResetCode,
    resetPasswordWithCode
};