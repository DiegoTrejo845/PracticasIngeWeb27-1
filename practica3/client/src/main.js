import './style.css';
import { conectarSesion } from './sesion.js';
import { conectarRecuperacion } from './recuperar.js';
import { conectarTablero } from './tablero.js';

const API = 'http://localhost:3001/api/users';
const app = document.querySelector('#app');

app.innerHTML = `
  <main class="contenedor-principal">
    <header class="barra-superior">
      <div>
        <h1>SISTEMA DE USUARIOS</h1>
      </div>
    </header>

    <nav class="navegacion">
      <button class="btn-nav" id="navLogin" data-vista="login">Iniciar sesión</button>
      <button class="btn-nav" id="navRegistro" data-vista="registro">Crear cuenta</button>
      <!-- US-06: con sesión abierta se ven estos dos en lugar de los de arriba -->
      <button class="btn-nav oculto" id="navSesion" data-vista="sesion">Mi sesión</button>
      <!-- Tablero: solo se ve con una sesión de administrador -->
      <button class="btn-nav oculto" id="navUsuarios" data-vista="usuarios">Usuarios</button>
      <button class="btn-nav oculto" id="navSalir" type="button">Cerrar sesión</button>
    </nav>

    <!-- US-06: iniciar sesión -->
    <section id="vistaLogin" class="vista" data-vista="login">
      <div class="tarjeta">
        <header class="encabezado">
          <h2>Iniciar sesión</h2>
        </header>

        <form id="formLogin">
          <div class="grupo">
            <label for="loginEmail">Correo electrónico</label>
            <input type="email" id="loginEmail" name="email"
              placeholder="ejemplo@correo.com" required />
          </div>

          <div class="grupo">
            <label for="loginPassword">Contraseña</label>
            <div class="campo-contrasena">
              <input type="password" id="loginPassword" name="password"
                placeholder="Tu contraseña" required />
              <button type="button" class="btn-ver" data-para="loginPassword"
                aria-pressed="false">Ver</button>
            </div>
          </div>

          <button type="submit" class="btn-principal" id="btnLogin">
            Entrar
          </button>
        </form>

        <!-- US-07 -->
        <p class="enlaces">
          <button type="button" class="btn-enlace" id="linkRecuperar">
            ¿Olvidaste tu contraseña?
          </button>
        </p>

        <p class="nota">¿No tienes cuenta? Usa «Crear cuenta» en el menú.</p>
      </div>
    </section>

    <!-- US-07: recuperar la contraseña con un código temporal -->
    <section id="vistaRecuperar" class="vista oculto" data-vista="recuperar">
      <div class="tarjeta">
        <header class="encabezado">
          <h2>Recuperar contraseña</h2>
          <p id="recPaso">Paso 1 de 2: escribe el correo de tu cuenta.</p>
        </header>

        <form id="formCodigo">
          <div class="grupo">
            <label for="recEmail">Correo electrónico</label>
            <input type="email" id="recEmail" name="email"
              placeholder="ejemplo@correo.com" required />
          </div>

          <button type="submit" class="btn-principal" id="btnPedirCodigo">
            Generar código
          </button>
        </form>

        <form id="formCambio" class="oculto">
          <div class="grupo">
            <label for="recCodigo">Código temporal</label>
            <input type="text" id="recCodigo" name="code" inputmode="numeric"
              maxlength="6" autocomplete="one-time-code" required />
            <small id="recVence"></small>
          </div>

          <div class="grupo">
            <label for="recPassword">Contraseña nueva</label>
            <div class="campo-contrasena">
              <input type="password" id="recPassword" name="password"
                placeholder="Mínimo 8 caracteres" required minlength="8" />
              <button type="button" class="btn-ver" data-para="recPassword"
                aria-pressed="false">Ver</button>
            </div>
          </div>

          <div class="grupo">
            <label for="recConfirm">Confirmar contraseña nueva</label>
            <div class="campo-contrasena">
              <input type="password" id="recConfirm" name="confirmPassword"
                placeholder="Repite la contraseña nueva" required />
              <button type="button" class="btn-ver" data-para="recConfirm"
                aria-pressed="false">Ver</button>
            </div>
          </div>

          <button type="submit" class="btn-principal" id="btnCambiar">
            Cambiar contraseña
          </button>
          <button type="button" class="btn-secundario btn-ancho" id="btnOtroCodigo">
            Pedir otro código
          </button>
        </form>

        <p class="enlaces">
          <button type="button" class="btn-enlace" id="recVolver">
            Volver a iniciar sesión
          </button>
        </p>
      </div>
    </section>

    <!-- US-06: la sesión iniciada -->
    <section id="vistaSesion" class="vista oculto" data-vista="sesion">
      <div class="tarjeta">
        <header class="encabezado">
          <h2 id="sesionTitulo">Hola</h2>
          <p>Iniciaste sesión correctamente.</p>
        </header>

        <dl class="datos-sesion">
          <div>
            <dt>Correo</dt>
            <dd id="sesionCorreo"></dd>
          </div>
          <div>
            <dt>Rol</dt>
            <dd id="sesionRol"></dd>
          </div>
          <div>
            <dt>Estado</dt>
            <dd id="sesionEstado"></dd>
          </div>
        </dl>

        <button type="button" class="btn-principal" id="btnCerrarSesion">
          Cerrar sesión
        </button>
      </div>
    </section>

    <!-- Tablero: usuarios registrados, de solo lectura (solo el administrador) -->
    <section id="vistaUsuarios" class="vista oculto" data-vista="usuarios">
      <div class="tarjeta tarjeta-ancha">
        <header class="encabezado">
          <h2>Usuarios registrados</h2>
          <p id="tableroTotal"></p>
        </header>

        <div class="grupo">
          <label for="tableroBuscar">Buscar por nombre o correo</label>
          <input type="search" id="tableroBuscar" placeholder="Escribe para filtrar" />
        </div>

        <div class="tabla-contenedor">
          <table class="tabla-usuarios">
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Correo</th>
                <th>Rol</th>
                <th>Estado</th>
                <th>Registro</th>
              </tr>
            </thead>
            <tbody id="tableroFilas"></tbody>
          </table>
        </div>

        <p class="nota oculto" id="tableroVacio">No hay usuarios que coincidan.</p>
      </div>
    </section>

    <section id="vistaRegistro" class="vista oculto" data-vista="registro">
      <div class="tarjeta">
        <header class="encabezado">
          <h2>Crear cuenta</h2>
        </header>

        <form id="formRegistro">
          <div class="grupo">
            <label for="name">Nombre</label>
            <input type="text" id="name" name="name"
              placeholder="Ingresa tu nombre" required minlength="2" />
          </div>

          <div class="grupo">
            <label for="email">Correo electrónico</label>
            <input type="email" id="email" name="email"
              placeholder="ejemplo@correo.com" required />
          </div>

          <div class="grupo">
            <label for="password">Contraseña</label>
            <div class="campo-contrasena">
              <input type="password" id="password" name="password"
                placeholder="Mínimo 8 caracteres" required minlength="8" />
              <button type="button" class="btn-ver" data-para="password"
                aria-pressed="false">Ver</button>
            </div>
          </div>

          <div class="grupo">
            <label for="confirmPassword">Confirmar contraseña</label>
            <div class="campo-contrasena">
              <input type="password" id="confirmPassword"
                name="confirmPassword" placeholder="Repite tu contraseña"
                required />
              <button type="button" class="btn-ver" data-para="confirmPassword"
                aria-pressed="false">Ver</button>
            </div>
          </div>

          <button type="submit" class="btn-principal" id="btnRegistro">
            Registrarme
          </button>
        </form>

        <p class="nota">Todos los campos son obligatorios.</p>
      </div>
    </section>
  </main>

  <div id="modalFondo" class="modal-fondo oculto">
    <section class="modal" role="dialog" aria-modal="true">
      <h2 id="modalTitulo">Resultado</h2>
      <p id="modalMensaje"></p>
      <button type="button" class="btn-modal" id="btnCerrar">Aceptar</button>
    </section>
  </div>
`;

const $ = (selector) => document.querySelector(selector);

const formRegistro = $('#formRegistro');
const btnRegistro = $('#btnRegistro');

const modalFondo = $('#modalFondo');
const modalTitulo = $('#modalTitulo');
const modalMensaje = $('#modalMensaje');
const btnCerrar = $('#btnCerrar');

function mostrarModal(titulo, mensaje) {
  modalTitulo.textContent = titulo;
  modalMensaje.textContent = mensaje;
  modalFondo.classList.remove('oculto');
}

function cerrarModal() {
  modalFondo.classList.add('oculto');
}

btnCerrar.addEventListener('click', cerrarModal);

// Muestra solo la vista indicada. Cada vista y su botón del menú llevan data-vista con su nombre.
function cambiarVista(vista) {
  document.querySelectorAll('.vista').forEach((seccion) => {
    seccion.classList.toggle('oculto', seccion.dataset.vista !== vista);
  });

  document.querySelectorAll('.btn-nav[data-vista]').forEach((boton) => {
    boton.classList.toggle('activo', boton.dataset.vista === vista);
  });
}

document.querySelectorAll('.btn-nav[data-vista]').forEach((boton) => {
  boton.addEventListener('click', () => cambiarVista(boton.dataset.vista));
});

// US-06: inicio de sesión, «Ver / Ocultar» y la vista de la sesión (sesion.js)
const sesion = conectarSesion({ API, $, mostrarModal, cambiarVista });

// US-07: «¿Olvidaste tu contraseña?» con código temporal (recuperar.js)
conectarRecuperacion({ API, $, mostrarModal, cambiarVista, irALogin: sesion.irALogin });

// Tablero de usuarios para el administrador (tablero.js)
conectarTablero({ API, $, mostrarModal, cambiarVista });

// Al abrir la página: si hay una sesión viva se muestra; si no, el login.
sesion.revisarAlCargar();

formRegistro.addEventListener('submit', async (event) => {
  event.preventDefault();

  const name = $('#name').value.trim();
  const email = $('#email').value.trim();
  const password = $('#password').value;
  const confirmPassword = $('#confirmPassword').value;

  if (!name || !email || !password || !confirmPassword) {
    mostrarModal('Datos incompletos', 'Todos los campos son obligatorios.');
    return;
  }

  if (name.length < 2) {
    mostrarModal('Nombre inválido', 'El nombre debe tener al menos 2 caracteres.');
    return;
  }

  if (password.length < 8) {
    mostrarModal('Contraseña inválida', 'La contraseña debe tener al menos 8 caracteres.');
    return;
  }

  if (password !== confirmPassword) {
    mostrarModal('Contraseñas diferentes', 'Las contraseñas no coinciden.');
    return;
  }

  btnRegistro.disabled = true;
  btnRegistro.textContent = 'Registrando...';

  try {
    const response = await fetch(`${API}/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password, confirmPassword })
    });

    const result = await response.json();

    if (response.status === 201 && result.success) {
      formRegistro.reset();
      mostrarModal('¡Registro exitoso!', result.message);
      sesion.irALogin(email);   // US-06: al login con el correo ya escrito
    } else {
      mostrarModal('No se pudo completar el registro',
        result.message || 'Ocurrió un error al registrar.');
    }
  } catch (error) {
    console.error('Error al registrar:', error);
    mostrarModal('Error de conexión',
      'No fue posible comunicarse con el servidor.');
  } finally {
    btnRegistro.disabled = false;
    btnRegistro.textContent = 'Registrarme';
  }
});
