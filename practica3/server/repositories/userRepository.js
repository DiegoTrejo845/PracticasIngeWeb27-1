import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// DUPT-73: el archivo se puede cambiar con la variable USERS_FILE
// (las pruebas automáticas usan uno temporal y no tocan data/users.json).
function filePath() {
    return process.env.USERS_FILE || path.join(__dirname, '../data/users.json');
}

// Leer todos los usuarios.
async function readAll() {
    try {
        const data = await fs.readFile(filePath(), 'utf-8');
        return JSON.parse(data);
    } catch (error) {
        if (error.code === 'ENOENT') {
            return [];
        }

        // El archivo está dañado: la ruta que llamó responde 500.
        throw error;
    }
}

// DUPT-73: guardar de forma atómica. Primero se escribe un archivo temporal y después
// se renombra: si algo falla a la mitad, users.json se queda como estaba, nunca a medias.
async function writeAll(users) {
    const archivo = filePath();
    const temporal = `${archivo}.${process.pid}.tmp`;

    await fs.mkdir(path.dirname(archivo), { recursive: true });
    await fs.writeFile(temporal, JSON.stringify(users, null, 2), 'utf-8');
    await fs.rename(temporal, archivo);
}

// DUPT-73: las escrituras van en cola, una por una. Si llegan dos registros al mismo
// tiempo, el segundo espera a que termine el primero y no se pierde ninguno.
let cola = Promise.resolve();

function enCola(tarea) {
    const resultado = cola.then(tarea);
    cola = resultado.catch(() => {});   // un error no detiene las escrituras que siguen
    return resultado;
}

// DUPT-73: crea data/users.json con [] si no existe (lo llama app.js al arrancar).
async function ensureFile() {
    try {
        await fs.access(filePath());
    } catch {
        await enCola(() => writeAll([]));
    }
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

// Registrar un usuario nuevo. Regresa null si el correo ya existe: se revisa otra vez
// dentro de la cola, así dos registros con el mismo correo al mismo tiempo no pasan los dos.
async function create(user) {
    return enCola(async () => {
        const users = await readAll();

        const repetido = users.some(
            existing => existing.email.toLowerCase() === user.email.toLowerCase()
        );

        if (repetido) {
            return null;
        }

        // Dos registros en el mismo milisegundo tendrían el mismo id (Date.now()).
        while (users.some(existing => existing.id === user.id)) {
            user.id += 1;
        }

        users.push(user);

        await writeAll(users);

        return user;
    });
}

// Actualizar la información de un usuario. Un campo con valor undefined desaparece
// del archivo, porque JSON.stringify no lo escribe.
async function update(id, updatedData) {
    return enCola(async () => {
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
    });
}

export const userRepository = {
    filePath,
    ensureFile,
    findAll,
    findById,
    findByEmail,
    create,
    update
};
