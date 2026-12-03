import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const USERS_FILE = path.join(__dirname, '../data/users.json');

// Leer todos los usuarios.
async function readAll() {
    try {
        const data = await fs.readFile(USERS_FILE, 'utf-8');
        return JSON.parse(data);
    } catch (error) {
        if (error.code === 'ENOENT') {
            return [];
        }

        throw error;
    }
}

// Guardar todos los usuarios.
async function writeAll(users) {
    await fs.writeFile(
        USERS_FILE,
        JSON.stringify(users, null, 2),
        'utf-8'
    );
}

// Consultar todos los usuarios.
async function findAll() {
    return await readAll();
}

// Buscar usuario por ID.
async function findById(id) {
    const users = await readAll();
    return users.find(user => user.id === Number(id));
}

// Buscar usuario por correo electrónico.
async function findByEmail(email) {
    const users = await readAll();

    return users.find(
        user => user.email.toLowerCase() === email.toLowerCase()
    );
}

// Registrar un usuario nuevo.
async function create(user) {
    const users = await readAll();

    users.push(user);

    await writeAll(users);

    return user;
}

// Actualizar la información de un usuario.
async function update(id, updatedData) {
    const users = await readAll();

    const index = users.findIndex(
        user => user.id === Number(id)
    );

    if (index === -1) {
        return null;
    }

    users[index] = {
        ...users[index],
        ...updatedData
    };

    await writeAll(users);

    return users[index];
}

export const userRepository = {
    findAll,
    findById,
    findByEmail,
    create,
    update
};
