import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { userRepository } from '../repositories/userRepository.js';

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

export const authService = {
    hashPassword,
    verifyPassword,
    validateRegistration,
    registerUser
};