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
      <button class="btn-nav activo" id="navRegistro">Crear cuenta</button>
      <button class="btn-nav" id="navUsuarios">Administrar usuarios</button>
    </nav>

    <section id="vistaRegistro" class="vista">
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

    <section id="vistaUsuarios" class="vista oculto">
      <div class="panel-usuarios">
        <div class="encabezado-panel">
          <div>
            <h2>Usuarios registrados</h2>
            <p>Busca y selecciona un usuario para consultar o editar sus datos.</p>
          </div>
          <button type="button" class="btn-secundario" id="btnRecargar">
            Actualizar lista
          </button>
        </div>

        <div class="busqueda">
          <label for="buscarUsuario">Buscar usuario</label>
          <input type="search" id="buscarUsuario"
            placeholder="Nombre, correo o ID..." />
        </div>

        <div id="mensajeLista" class="mensaje-lista">
          Cargando usuarios...
        </div>

        <div class="tabla-contenedor">
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Nombre</th>
                <th>Correo</th>
                <th>Rol</th>
                <th>Estado</th>
                <th>Acción</th>
              </tr>
            </thead>
            <tbody id="tablaUsuarios"></tbody>
          </table>
        </div>
      </div>

      <div id="panelEdicion" class="tarjeta tarjeta-edicion oculto">
        <header class="encabezado">
          <span class="etiqueta">ACTUALIZACIÓN</span>
          <h2>Editar usuario</h2>
          <p>Modifica la información del usuario seleccionado.</p>
        </header>

        <form id="formEdicion">
          <input type="hidden" id="editId" />

          <div class="grupo">
            <label for="editName">Nombre</label>
            <input type="text" id="editName" required minlength="2" />
          </div>

          <div class="grupo">
            <label for="editEmail">Correo electrónico</label>
            <input type="email" id="editEmail" required />
          </div>

          <div class="separador">
            <h3>Cambiar contraseña</h3>
            <p>Deja estos campos vacíos si deseas conservar la contraseña actual.</p>
          </div>

          <div class="grupo">
            <label for="editPassword">Nueva contraseña</label>
            <input type="password" id="editPassword"
              placeholder="Mínimo 8 caracteres" minlength="8" />
          </div>

          <div class="grupo">
            <label for="editConfirmPassword">Confirmar nueva contraseña</label>
            <input type="password" id="editConfirmPassword"
              placeholder="Repite la nueva contraseña" />
          </div>

          <div class="separador">
            <h3>Pregunta secreta</h3>
          </div>

          <div class="grupo">
            <label for="editSecretQuestion">Pregunta secreta</label>
            <input type="text" id="editSecretQuestion"
              placeholder="Escribe una pregunta secreta" />
          </div>

          <div class="grupo">
            <label for="editSecretAnswer">Nueva respuesta secreta</label>
            <input type="password" id="editSecretAnswer"
              placeholder="Deja vacío para conservar la respuesta actual" />
            <small>La respuesta actual nunca se muestra por seguridad.</small>
          </div>

          <div class="acciones-formulario">
            <button type="submit" class="btn-principal" id="btnGuardar">
              Guardar cambios
            </button>
            <button type="button" class="btn-secundario" id="btnCancelar">
              Cancelar
            </button>
          </div>
        </form>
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

const navRegistro = $('#navRegistro');
const navUsuarios = $('#navUsuarios');
const vistaRegistro = $('#vistaRegistro');
const vistaUsuarios = $('#vistaUsuarios');

const formRegistro = $('#formRegistro');
const btnRegistro = $('#btnRegistro');

const tablaUsuarios = $('#tablaUsuarios');
const buscarUsuario = $('#buscarUsuario');
const mensajeLista = $('#mensajeLista');
const btnRecargar = $('#btnRecargar');

const panelEdicion = $('#panelEdicion');
const formEdicion = $('#formEdicion');
const btnGuardar = $('#btnGuardar');
const btnCancelar = $('#btnCancelar');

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

function cambiarVista(vista) {
  const mostrarRegistro = vista === 'registro';

  vistaRegistro.classList.toggle('oculto', !mostrarRegistro);
  vistaUsuarios.classList.toggle('oculto', mostrarRegistro);

  navRegistro.classList.toggle('activo', mostrarRegistro);
  navUsuarios.classList.toggle('activo', !mostrarRegistro);

  if (!mostrarRegistro) {
    cargarUsuarios();
  }
}

navRegistro.addEventListener('click', () => cambiarVista('registro'));
navUsuarios.addEventListener('click', () => cambiarVista('usuarios'));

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

// Consultar usuarios.
async function cargarUsuarios(termino = '') {
  mensajeLista.textContent = 'Cargando usuarios...';
  tablaUsuarios.innerHTML = '';

  try {
    const url = termino.trim()
      ? `${API}/search?q=${encodeURIComponent(termino.trim())}`
      : API;

    const response = await fetch(url);
    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.message || 'No fue posible consultar los usuarios.');
    }

    mostrarUsuarios(result.users || []);
  } catch (error) {
    console.error('Error al consultar usuarios:', error);
    mensajeLista.textContent = error.message || 'Error de conexión con el servidor.';
  }
}

function mostrarUsuarios(users) {
  tablaUsuarios.innerHTML = '';

  if (users.length === 0) {
    mensajeLista.textContent = 'No se encontraron usuarios.';
    return;
  }

  mensajeLista.textContent = `Se encontraron ${users.length} usuario(s).`;

  users.forEach((user) => {
    const fila = document.createElement('tr');

    const valores = [
      user.id,
      user.name,
      user.email,
      user.role || 'Sin rol',
      user.status || 'Sin estado'
    ];

    valores.forEach((valor) => {
      const celda = document.createElement('td');
      celda.textContent = String(valor ?? '');
      fila.appendChild(celda);
    });

    const celdaAccion = document.createElement('td');
    const boton = document.createElement('button');

    boton.type = 'button';
    boton.className = 'btn-editar';
    boton.textContent = 'Editar';
    boton.addEventListener('click', () => seleccionarUsuario(user.id));

    celdaAccion.appendChild(boton);
    fila.appendChild(celdaAccion);
    tablaUsuarios.appendChild(fila);
  });
}

let temporizadorBusqueda;

buscarUsuario.addEventListener('input', () => {
  clearTimeout(temporizadorBusqueda);

  temporizadorBusqueda = setTimeout(() => {
    cargarUsuarios(buscarUsuario.value);
  }, 300);
});

btnRecargar.addEventListener('click', () => {
  buscarUsuario.value = '';
  cargarUsuarios();
});

// Consultar un usuario específico y cargar sus datos.
async function seleccionarUsuario(id) {
  try {
    const response = await fetch(`${API}/${encodeURIComponent(id)}`);
    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.message || 'No fue posible consultar al usuario.');
    }

    const user = result.user;

    $('#editId').value = user.id;
    $('#editName').value = user.name || '';
    $('#editEmail').value = user.email || '';
    $('#editPassword').value = '';
    $('#editConfirmPassword').value = '';
    $('#editSecretQuestion').value = user.secretQuestion || '';
    $('#editSecretAnswer').value = '';

    panelEdicion.classList.remove('oculto');
    panelEdicion.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (error) {
    console.error('Error al seleccionar usuario:', error);
    mostrarModal('No se pudo cargar el usuario', error.message);
  }
}

// Actualizar información del usuario.
formEdicion.addEventListener('submit', async (event) => {
  event.preventDefault();

  const id = $('#editId').value;
  const name = $('#editName').value.trim();
  const email = $('#editEmail').value.trim();
  const password = $('#editPassword').value;
  const confirmPassword = $('#editConfirmPassword').value;
  const secretQuestion = $('#editSecretQuestion').value.trim();
  const secretAnswer = $('#editSecretAnswer').value;

  if (!name || !email) {
    mostrarModal('Datos incompletos', 'El nombre y el correo son obligatorios.');
    return;
  }

  if (name.length < 2) {
    mostrarModal('Nombre inválido', 'El nombre debe tener al menos 2 caracteres.');
    return;
  }

  if (password || confirmPassword) {
    if (password.length < 8) {
      mostrarModal('Contraseña inválida',
        'La contraseña debe tener al menos 8 caracteres.');
      return;
    }

    if (password !== confirmPassword) {
      mostrarModal('Contraseñas diferentes', 'Las contraseñas no coinciden.');
      return;
    }
  }

  if (secretAnswer && secretAnswer.trim().length < 2) {
    mostrarModal('Respuesta inválida',
      'La respuesta secreta debe tener al menos 2 caracteres.');
    return;
  }

  const data = { name, email, secretQuestion };

  if (password) {
    data.password = password;
    data.confirmPassword = confirmPassword;
  }

  if (secretAnswer.trim()) {
    data.secretAnswer = secretAnswer;
  }

  btnGuardar.disabled = true;
  btnGuardar.textContent = 'Guardando...';

  try {
    const response = await fetch(`${API}/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.message || 'No fue posible actualizar el usuario.');
    }

    formEdicion.reset();
    panelEdicion.classList.add('oculto');

    buscarUsuario.value = '';
    await cargarUsuarios();

    mostrarModal('¡Actualización exitosa!',
      result.message || 'Los datos del usuario se actualizaron correctamente.');
  } catch (error) {
    console.error('Error al actualizar usuario:', error);
    mostrarModal('No se pudo actualizar', error.message);
  } finally {
    btnGuardar.disabled = false;
    btnGuardar.textContent = 'Guardar cambios';
  }
});

function cancelarEdicion() {
  formEdicion.reset();
  panelEdicion.classList.add('oculto');
}

btnCancelar.addEventListener('click', cancelarEdicion);

