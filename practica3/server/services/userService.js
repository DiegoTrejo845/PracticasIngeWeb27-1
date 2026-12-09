import { userRepository } from '../repositories/userRepository.js';
import { authService } from './authService.js';

// Obtener todos los usuarios sin información sensible.
async function getAllUsers() {
    const users = await userRepository.findAll();

    return users.map(user => ({
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        status: user.status
    }));
}

// Buscar un usuario por ID.
async function getUserById(id) {
    const user = await userRepository.findById(id);

    if (!user) {
        return null;
    }

    return {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        status: user.status,
        secretQuestion: user.secretQuestion || ''
    };
}

// Buscar usuarios por nombre, correo o ID.
async function searchUsers(query) {
    const users = await userRepository.findAll();
    const search = String(query || '').trim().toLowerCase();

    if (!search) {
        return getAllUsers();
    }

    return users
        .filter(user =>
            user.name.toLowerCase().includes(search) ||
            user.email.toLowerCase().includes(search) ||
            String(user.id).includes(search)
        )
        .map(user => ({
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role,
            status: user.status
        }));
}

// Actualizar la información de un usuario.
async function updateUser(id, data) {
    const user = await userRepository.findById(id);

    if (!user) {
        return {
            error: 'Usuario no encontrado.',
            status: 404
        };
    }

    if (!data || typeof data !== 'object' || Array.isArray(data)) {
        return {
            error: 'Los datos enviados no son válidos.',
            status: 400
        };
    }

    const {
        name,
        email,
        password,
        confirmPassword,
        secretQuestion,
        secretAnswer
    } = data;

    if (!name || !email) {
        return {
            error: 'El nombre y el correo electrónico son obligatorios.',
            status: 400
        };
    }

    if (typeof name !== 'string' || typeof email !== 'string') {
        return {
            error: 'Los datos enviados no son válidos.',
            status: 400
        };
    }

    if (name.trim().length < 2) {
        return {
            error: 'El nombre debe tener al menos 2 caracteres.',
            status: 400
        };
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailRegex.test(email.trim())) {
        return {
            error: 'Ingresa un correo electrónico válido.',
            status: 400
        };
    }

    const normalizedEmail = email.trim().toLowerCase();

    const existingUser = await userRepository.findByEmail(normalizedEmail);

    if (existingUser && existingUser.id !== user.id) {
        return {
            error: 'Ya existe otro usuario registrado con ese correo.',
            status: 409
        };
    }

    const updatedData = {
        name: name.trim(),
        email: normalizedEmail
    };

    // Actualizar la contraseña solamente si se proporciona una nueva.
    if (password || confirmPassword) {
        if (
            typeof password !== 'string' ||
            typeof confirmPassword !== 'string'
        ) {
            return {
                error: 'Los datos de la contraseña no son válidos.',
                status: 400
            };
        }

        if (password.length < 8) {
            return {
                error: 'La contraseña debe tener al menos 8 caracteres.',
                status: 400
            };
        }

        if (password !== confirmPassword) {
            return {
                error: 'Las contraseñas no coinciden.',
                status: 400
            };
        }

        updatedData.password = authService.hashPassword(password);
    }

    // Actualizar la pregunta secreta si se proporciona.
    if (secretQuestion !== undefined) {
        if (typeof secretQuestion !== 'string') {
            return {
                error: 'La pregunta secreta no es válida.',
                status: 400
            };
        }

        updatedData.secretQuestion = secretQuestion.trim();
    }

    // Actualizar la respuesta secreta solamente si se proporciona una nueva.
    if (secretAnswer) {
        if (typeof secretAnswer !== 'string') {
            return {
                error: 'La respuesta secreta no es válida.',
                status: 400
            };
        }

        if (secretAnswer.trim().length < 2) {
            return {
                error: 'La respuesta secreta debe tener al menos 2 caracteres.',
                status: 400
            };
        }

        updatedData.secretAnswer = authService.hashPassword(
            secretAnswer.trim().toLowerCase()
        );
    }

    const updatedUser = await userRepository.update(id, updatedData);

    return {
        user: {
            id: updatedUser.id,
            name: updatedUser.name,
            email: updatedUser.email,
            role: updatedUser.role,
            status: updatedUser.status,
            secretQuestion: updatedUser.secretQuestion || ''
        },
        status: 200
    };
}

export const userService = {
    getAllUsers,
    getUserById,
    searchUsers,
    updateUser
};
