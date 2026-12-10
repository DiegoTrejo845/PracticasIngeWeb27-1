# Práctica 3 · Formularios – VITE – Vanilla

Registro, inicio de sesión y recuperación de contraseña con un código temporal, con arquitectura
cliente / servidor: Vite + JavaScript (sin frameworks) en el cliente y Express en el servidor.
Ingeniería Web 2027/1, IPN-UPIITA.

## Equipo y reparto

| Historia | Jira | Quién |
|---|---|---|
| US-01 Proyecto en `practica3/`, JSON seguro y errores en JSON | DUPT-63 | Diego Uriel Pérez Trejo |
| US-02 Registrar usuario con contraseña en hash | DUPT-64 | Yael |
| US-06 Iniciar sesión, ver u ocultar la contraseña y vista de la sesión | DUPT-68 | Yael |
| US-07 «¿Olvidaste tu contraseña?» con código temporal | DUPT-69 | Diego Uriel Pérez Trejo |
| US-08 Cierre de sesión, pruebas y README | DUPT-70 | Yael |
| US-03 Tablero de usuarios (solo lectura), rutas protegidas y `.env` | DUPT-65 | Diego Uriel Pérez Trejo |

- Tablero: [DUPT board](https://ingeweb.atlassian.net/jira/software/projects/DUPT/boards/34),
  sprints 4 y 5.
- Cada historia entra por *pull request* desde su rama (`DUPT-63-us01-practica3`, …).

## Lo que pidió el profesor (25 de noviembre y 2 de diciembre)

- **Solo alta y cambio de contraseña:** sin actualizar ni eliminar usuarios (US-04 y US-05
  quedaron fuera). Para consultar, solo un **tablero de solo lectura** con los usuarios.
- **Rol `operativo` al registrarse:** el administrador se asigna a mano en `data/users.json`.
- **Rutas protegidas:** un *middleware* revisa que haya sesión (401) y otro que el rol pueda usar
  la ruta (403), como en su ejemplo.
- **Variables de entorno:** `.env` cargado con `node --env-file=.env`, sin `dotenv`.
- **Código temporal en lugar de pregunta secreta:** el código no se manda por correo; se muestra
  en pantalla y vence a los 15 minutos.
- **No subir `package-lock.json`** (está en `.gitignore`): con `package.json` basta.

## Estructura

```
practica3/
  client/                         Vite
    index.html
    src/
      main.js                     vistas, menú, ventana modal y registro (US-02)
      sesion.js                   iniciar sesión, Ver / Ocultar y «Hola, nombre» (US-06, US-08)
      recuperar.js                código temporal en dos pasos (US-07)
      tablero.js                  tabla de usuarios para el administrador
      style.css
  server/                         Express
    .env.example                  copia para crear el .env (el .env no se sube)
    app.js                        arranca el servidor
    createApp.js                  middlewares, rutas y errores en JSON (US-01)
    routes/authRoutes.js          todas las rutas de /api/users
    middlewares/auth.js           requireAuth (¿hay sesión?) y permitir(...roles) (¿puede?)
    services/
      authService.js              registro, login, sesión, cierre y código temporal
      sessionService.js           tokens de sesión en memoria (2 horas)
      attemptLimiter.js           bloqueo tras 5 intentos fallidos (15 minutos)
    repositories/userRepository.js  lectura y escritura de data/users.json
    data/users.json
    tests/api.test.js             13 pruebas del API
```

## Cómo correrla

Hace falta Node.js 20.19 o más nuevo (Vite lo pide). La primera vez:

```bash
cd practica3/server
npm install
cd ../client
npm install
```

Crea el `.env` del servidor a partir del ejemplo (también la primera vez):

```bash
cd practica3/server
cp .env.example .env   # en PowerShell: Copy-Item .env.example .env
```

Después, en dos terminales:

```bash
# Terminal 1
cd practica3/server
npm start              # node --env-file=.env app.js; npm run dev lo reinicia al guardar

# Terminal 2
cd practica3/client
npm run dev
```

Abre `http://localhost:5173`. El servidor queda en `http://localhost:3001`.

Pruebas del servidor (usan un JSON temporal, no tocan `data/users.json`):

```bash
cd practica3/server
npm test
```

Las variables de entorno del servidor están en `.env`: `PORT` (3001) y `RESET_CODE_MINUTES`
(15). Para probar que el código vence sin esperar, pon `RESET_CODE_MINUTES=1` y reinicia el
servidor.

Para ver el tablero, cambia a mano el `role` de tu usuario a `"administrador"` en
`server/data/users.json` y vuelve a iniciar sesión.

## Endpoints

| Método | Ruta | Historia | Qué hace |
|---|---|---|---|
| GET | `/api/health` | US-01 | Estado del servidor y cuántos usuarios hay |
| POST | `/api/users/register` | US-02 | `{ name, email, password, confirmPassword }`: registra con la contraseña en hash |
| POST | `/api/users/login` | US-06 | `{ email, password }`: compara contra el hash y regresa un token |
| GET | `/api/users/session` | US-06 | Con `Authorization: Bearer <token>`: de quién es la sesión |
| POST | `/api/users/logout` | US-08 | Con el token: cierra la sesión en el servidor |
| GET | `/api/users` | US-03 | Solo administrador: la lista de usuarios para el tablero (401 sin sesión, 403 otro rol) |
| POST | `/api/users/recovery/request` | US-07 | `{ email }`: genera el código temporal y lo regresa para mostrarlo |
| POST | `/api/users/recovery/reset` | US-07 | `{ email, code, password, confirmPassword }`: cambia la contraseña si el código es correcto y vigente |

Todas responden JSON con `{ success, message, ... }`. Ninguna regresa el hash de la contraseña ni
del código.

## Códigos HTTP

| Código | Cuándo |
|---|---|
| 200 OK | Login, sesión, cierre de sesión, código generado, contraseña cambiada |
| 201 Created | Usuario registrado |
| 400 Bad Request | Datos incompletos o inválidos, JSON mal escrito, o cambiar la contraseña sin haber pedido código |
| 401 Unauthorized | Correo o contraseña incorrectos (mismo mensaje para los dos), código incorrecto o vencido, sesión terminada, o ruta protegida sin sesión |
| 403 Forbidden | La contraseña es correcta pero la cuenta está inactiva, o el rol no puede usar la ruta (el tablero es solo para administrador) |
| 404 Not Found | No hay cuenta con ese correo (recuperación) o la ruta no existe |
| 409 Conflict | Ya existe una cuenta con ese correo |
| 413 Payload Too Large | El cuerpo pasa de 20 kb |
| 429 Too Many Requests | 5 intentos fallidos de login o de código: bloqueo de 15 minutos |
| 500 Internal Server Error | No se pudo leer o escribir `data/users.json`; responde en JSON y el servidor no se cae |

## Seguridad

- **Hashes:** la contraseña y el código temporal se guardan con `scrypt` y una sal aleatoria
  (`sal:hash`). El código se genera con `crypto.randomInt`, no con `Math.random`.
- **Login sin pistas:** el mismo mensaje si el correo no existe o la contraseña está mal, y si el
  correo no existe igual se calcula un hash para que tarde lo mismo. «Cuenta inactiva» solo se
  dice con la contraseña correcta.
- **Sesión:** token aleatorio de 64 caracteres, dura 2 horas, se guarda en `sessionStorage` y se
  borra en el servidor al cerrar sesión. Al cambiar la contraseña con el código se cierran todas
  las sesiones abiertas de ese usuario.
- **Rutas protegidas:** `GET /api/users` pasa primero por `requireAuth` y después por
  `permitir('administrador')`; si alguno no pasa, responde él y la ruta nunca se ejecuta. El menú
  solo muestra «Usuarios» al administrador, pero la protección real está en el servidor.
- **El código sirve una vez:** al usarlo se borra; pedir otro reemplaza al anterior.
- **users.json:** se escribe en un archivo temporal y luego se renombra (nunca queda a medias), y
  las escrituras van una por una para que dos registros al mismo tiempo no se pisen.
- **Limitación conocida:** como el código se muestra en pantalla (lo pidió el profesor), quien
  conozca el correo puede cambiar la contraseña. En producción se mandaría por correo.

## Prueba del flujo completo

1. **Registrar:** en «Crear cuenta», con contraseñas distintas sale «Las contraseñas no
   coinciden.». Bien escrito: «¡Registro exitoso!» y te lleva a «Iniciar sesión» con el correo
   escrito. Con el mismo correo otra vez: «Ya existe una cuenta registrada con ese correo.».
2. **Iniciar sesión:** con una contraseña mala sale «Correo o contraseña incorrectos.». «Ver»
   muestra la contraseña. Con la correcta aparece «Hola, nombre» y el menú cambia.
3. **Cerrar sesión:** regresa al login y el token ya no sirve en el servidor.
4. **Recuperar:** «¿Olvidaste tu contraseña?», escribe el correo y genera el código: el modal lo
   muestra con la hora en que vence y el formulario ya lo trae escrito. Un código equivocado da
   «El código no es correcto.»; con el correcto se cambia la contraseña.
5. **Entrar con la contraseña nueva:** la anterior ya no funciona y el mismo código tampoco.
6. **Tablero:** con un usuario `operativo` el menú no muestra «Usuarios». Cambia tu `role` a
   `"administrador"` en `data/users.json`, vuelve a entrar y abre «Usuarios»: aparece la tabla,
   y la búsqueda filtra por nombre o correo.

Al terminar, `data/users.json` sigue siendo un JSON válido y no tiene ninguna contraseña ni código
en texto plano.
