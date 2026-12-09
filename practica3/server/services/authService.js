import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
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
        role: 'usuario',
        status: 'activo'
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

export const authService = {
    hashPassword,
    verifyPassword,
    validateRegistration,
    registerUser,
    login,
    currentUser
};