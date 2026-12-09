import './style.css';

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
      <button class="btn-nav activo" id="navRegistro" data-vista="registro">Crear cuenta</button>
    </nav>

    <section id="vistaRegistro" class="vista" data-vista="registro">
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
            <input type="password" id="password" name="password"
              placeholder="Mínimo 8 caracteres" required minlength="8" />
          </div>

          <div class="grupo">
            <label for="confirmPassword">Confirmar contraseña</label>
            <input type="password" id="confirmPassword"
              name="confirmPassword" placeholder="Repite tu contraseña"
              required />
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
