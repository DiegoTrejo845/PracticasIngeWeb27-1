// US-08 (DUPT-89): pruebas automáticas del API con node:test (viene con Node, no hay que instalar nada).
// Se corren con: npm test
// Usan un users.json temporal: no tocan data/users.json.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const carpeta = await fs.mkdtemp(path.join(os.tmpdir(), 'practica3-'));
const ARCHIVO = path.join(carpeta, 'users.json');
process.env.USERS_FILE = ARCHIVO;

const { createApp } = await import('../createApp.js');
const { userRepository } = await import('../repositories/userRepository.js');

let servidor;
let BASE;

before(async () => {
    await userRepository.ensureFile();

    // Puerto 0: el sistema escoge uno libre (no choca con el servidor de node app.js).
    servidor = createApp().listen(0);
    await new Promise((resolve) => servidor.once('listening', resolve));
    BASE = `http://localhost:${servidor.address().port}`;
});

after(async () => {
    servidor.close();
    await fs.rm(carpeta, { recursive: true, force: true });
});

async function api(method, ruta, { body, token, raw } = {}) {
    const headers = {};

    if (body !== undefined || raw !== undefined) {
        headers['Content-Type'] = 'application/json';
    }

    if (token) {
        headers.Authorization = `Bearer ${token}`;
    }

    const response = await fetch(BASE + ruta, {
        method,
        headers,
        body: raw ?? (body === undefined ? undefined : JSON.stringify(body))
    });

    return { status: response.status, body: await response.json() };
}

const registrar = (name, email, password = 'Secreta123') =>
    api('POST', '/api/users/register', {
        body: { name, email, password, confirmPassword: password }
    });

const iniciar = (email, password) =>
    api('POST', '/api/users/login', { body: { email, password } });

const leerArchivo = async () => JSON.parse(await fs.readFile(ARCHIVO, 'utf-8'));

test('health responde y users.json se crea con []', async () => {
    assert.deepEqual(await leerArchivo(), []);

    const r = await api('GET', '/api/health');

    assert.equal(r.status, 200);
    assert.equal(r.body.status, 'ok');
});

test('registro: 201, guarda solo el hash y no regresa datos sensibles', async () => {
    const r = await registrar('Ana López', 'Ana@Ejemplo.com');

    assert.equal(r.status, 201);
    assert.equal(r.body.user.email, 'ana@ejemplo.com');
    assert.equal(r.body.user.password, undefined);

    const ana = (await leerArchivo()).find((u) => u.email === 'ana@ejemplo.com');

    assert.match(ana.password, /^[0-9a-f]{32}:[0-9a-f]{128}$/);
    assert.equal(ana.role, 'operativo');
    assert.equal(ana.status, 'activo');
    assert.ok(!(await fs.readFile(ARCHIVO, 'utf-8')).includes('Secreta123'));
});

test('registro: 400 con datos inválidos y 409 con correo repetido', async () => {
    assert.equal((await api('POST', '/api/users/register')).status, 400);
    assert.equal((await api('POST', '/api/users/register', { body: { name: 'Ana' } })).status, 400);
    assert.equal((await registrar('Beto', 'beto@ejemplo.com', 'corta')).status, 400);

    const distintas = await api('POST', '/api/users/register', {
        body: { name: 'Beto', email: 'beto@ejemplo.com', password: 'Secreta123', confirmPassword: 'Otra12345' }
    });
    assert.equal(distintas.status, 400);
    assert.match(distintas.body.message, /no coinciden/);

    const repetido = await registrar('Otra Ana', 'ana@ejemplo.com');
    assert.equal(repetido.status, 409);
});

test('20 registros al mismo tiempo: no se pierde ninguno', async () => {
    const respuestas = await Promise.all(
        Array.from({ length: 20 }, (_, i) => registrar(`Usuario ${i}`, `u${i}@ejemplo.com`))
    );

    assert.ok(respuestas.every((r) => r.status === 201));

    const usuarios = await leerArchivo();
    assert.equal(usuarios.filter((u) => u.email.startsWith('u')).length, 20);
    assert.equal(new Set(usuarios.map((u) => u.id)).size, usuarios.length);
});

test('login: token con la contraseña correcta y mensaje genérico si no', async () => {
    const bien = await iniciar('ana@ejemplo.com', 'Secreta123');

    assert.equal(bien.status, 200);
    assert.match(bien.body.token, /^[0-9a-f]{64}$/);
    assert.equal(bien.body.user.name, 'Ana López');

    const mala = await iniciar('ana@ejemplo.com', 'Mala12345');
    const noExiste = await iniciar('nadie@ejemplo.com', 'Mala12345');

    assert.equal(mala.status, 401);
    assert.equal(noExiste.status, 401);
    assert.equal(mala.body.message, noExiste.body.message);
    assert.equal((await api('POST', '/api/users/login', { body: { email: 'ana@ejemplo.com' } })).status, 400);
});

test('cuenta inactiva: 403 solo con la contraseña correcta', async () => {
    const usuarios = await leerArchivo();
    usuarios.find((u) => u.email === 'u1@ejemplo.com').status = 'inactivo';
    await fs.writeFile(ARCHIVO, JSON.stringify(usuarios, null, 2));

    assert.equal((await iniciar('u1@ejemplo.com', 'Secreta123')).status, 403);
    assert.equal((await iniciar('u1@ejemplo.com', 'Mala12345')).status, 401);
});

test('sesión y cierre de sesión en el servidor', async () => {
    const { token } = (await iniciar('u2@ejemplo.com', 'Secreta123')).body;

    assert.equal((await api('GET', '/api/users/session', { token })).body.user.email, 'u2@ejemplo.com');
    assert.equal((await api('GET', '/api/users/session')).status, 401);
    assert.equal((await api('GET', '/api/users/session', { token: 'inventado' })).status, 401);

    assert.equal((await api('POST', '/api/users/logout', { token })).status, 200);
    assert.equal((await api('GET', '/api/users/session', { token })).status, 401);
    assert.equal((await api('POST', '/api/users/logout', { token })).status, 401);
});

test('tablero: 401 sin sesión, 403 para operativo y la lista sin hashes para administrador', async () => {
    assert.equal((await api('GET', '/api/users')).status, 401);
    assert.equal((await api('GET', '/api/users', { token: 'inventado' })).status, 401);

    const operativo = (await iniciar('u8@ejemplo.com', 'Secreta123')).body.token;
    const prohibido = await api('GET', '/api/users', { token: operativo });
    assert.equal(prohibido.status, 403);
    assert.match(prohibido.body.message, /operativo no tiene permiso/);

    // El administrador se asigna a mano en el JSON, como dijo el profesor
    const usuarios = await leerArchivo();
    usuarios.find((u) => u.email === 'u9@ejemplo.com').role = 'administrador';
    await fs.writeFile(ARCHIVO, JSON.stringify(usuarios, null, 2));

    const admin = (await iniciar('u9@ejemplo.com', 'Secreta123')).body.token;
    const lista = await api('GET', '/api/users', { token: admin });

    assert.equal(lista.status, 200);
    assert.ok(lista.body.users.length >= 20);
    assert.ok(lista.body.users.every((u) => u.password === undefined && u.resetCodeHash === undefined));
    assert.ok(lista.body.users.some((u) => u.role === 'administrador'));
});

test('5 intentos fallidos de login: bloqueo (429)', async () => {
    for (let i = 0; i < 5; i++) {
        assert.equal((await iniciar('u3@ejemplo.com', 'Mala12345')).status, 401);
    }

    const bloqueado = await iniciar('u3@ejemplo.com', 'Secreta123');

    assert.equal(bloqueado.status, 429);
    assert.match(bloqueado.body.message, /15 minutos/);
});

test('código temporal: 6 dígitos, solo su hash en el JSON y 404 si no hay cuenta', async () => {
    const r = await api('POST', '/api/users/recovery/request', { body: { email: 'u4@ejemplo.com' } });

    assert.equal(r.status, 200);
    assert.match(r.body.code, /^\d{6}$/);
    assert.equal(r.body.minutes, 15);

    const u4 = (await leerArchivo()).find((u) => u.email === 'u4@ejemplo.com');
    assert.match(u4.resetCodeHash, /^[0-9a-f]{32}:[0-9a-f]{128}$/);
    assert.ok(Date.parse(u4.resetCodeExpiresAt) > Date.now());
    assert.ok(!(await fs.readFile(ARCHIVO, 'utf-8')).includes(`"${r.body.code}"`));

    assert.equal((await api('POST', '/api/users/recovery/request', { body: { email: 'nadie@ejemplo.com' } })).status, 404);
    assert.equal((await api('POST', '/api/users/recovery/request', { body: { email: 'u1@ejemplo.com' } })).status, 403);
});

test('cambiar la contraseña con el código: una sola vez y cierra las sesiones abiertas', async () => {
    const abierta = (await iniciar('u5@ejemplo.com', 'Secreta123')).body.token;
    const { code } = (await api('POST', '/api/users/recovery/request', { body: { email: 'u5@ejemplo.com' } })).body;
    const cambio = (codigo) => api('POST', '/api/users/recovery/reset', {
        body: { email: 'u5@ejemplo.com', code: codigo, password: 'Nueva12345', confirmPassword: 'Nueva12345' }
    });

    const malo = await cambio(code === '000000' ? '111111' : '000000');
    assert.equal(malo.status, 401);
    assert.match(malo.body.message, /no es correcto/);

    assert.equal((await cambio(code)).status, 200);
    assert.equal((await iniciar('u5@ejemplo.com', 'Secreta123')).status, 401);
    assert.equal((await iniciar('u5@ejemplo.com', 'Nueva12345')).status, 200);
    assert.equal((await api('GET', '/api/users/session', { token: abierta })).status, 401);

    const otraVez = await cambio(code);
    assert.equal(otraVez.status, 400);
    assert.match(otraVez.body.message, /Primero solicita/);

    const u5 = (await leerArchivo()).find((u) => u.email === 'u5@ejemplo.com');
    assert.equal(u5.resetCodeHash, undefined);
});

test('el código vence y 5 códigos equivocados bloquean', async () => {
    process.env.RESET_CODE_MINUTES = '0.001';   // 60 milisegundos
    const { code } = (await api('POST', '/api/users/recovery/request', { body: { email: 'u6@ejemplo.com' } })).body;
    delete process.env.RESET_CODE_MINUTES;
    await new Promise((resolve) => setTimeout(resolve, 150));

    const vencido = await api('POST', '/api/users/recovery/reset', {
        body: { email: 'u6@ejemplo.com', code, password: 'Nueva12345', confirmPassword: 'Nueva12345' }
    });
    assert.equal(vencido.status, 401);
    assert.match(vencido.body.message, /venció/);

    await api('POST', '/api/users/recovery/request', { body: { email: 'u7@ejemplo.com' } });
    const intento = () => api('POST', '/api/users/recovery/reset', {
        body: { email: 'u7@ejemplo.com', code: '999999', password: 'Nueva12345', confirmPassword: 'Nueva12345' }
    });

    for (let i = 0; i < 5; i++) {
        await intento();
    }

    assert.equal((await intento()).status, 429);
});

test('errores en JSON: JSON mal escrito, ruta que no existe y archivo dañado', async () => {
    const malo = await api('POST', '/api/users/register', { raw: '{malo' });
    assert.equal(malo.status, 400);
    assert.equal(malo.body.success, false);

    const ruta = await api('GET', '/api/nada');
    assert.equal(ruta.status, 404);
    assert.match(ruta.body.message, /No existe la ruta/);

    const copia = await fs.readFile(ARCHIVO, 'utf-8');
    await fs.writeFile(ARCHIVO, '{ esto no es JSON');
    const danado = await iniciar('ana@ejemplo.com', 'Secreta123');
    assert.equal(danado.status, 500);
    assert.equal(danado.body.success, false);
    await fs.writeFile(ARCHIVO, copia);
});
