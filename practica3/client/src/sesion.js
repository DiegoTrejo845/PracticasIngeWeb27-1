// US-06 (DUPT-68): iniciar sesión, «Ver / Ocultar» la contraseña y la vista «Hola, nombre».
// El token que regresa el servidor se guarda en sessionStorage: se borra al cerrar la pestaña.
// main.js le pasa lo que comparten todas las vistas: la URL del API, $, el modal y cambiarVista.

export function conectarSesion({ API, $, mostrarModal, cambiarVista }) {
  const formLogin = $('#formLogin');
  const btnLogin = $('#btnLogin');

  // DUPT-84: «Ver / Ocultar» en todas las contraseñas. Un solo escuchador en el documento
  // atiende a todos los botones .btn-ver; cada uno dice en data-para qué campo controla.
  document.addEventListener('click', (event) => {
    const boton = event.target.closest('.btn-ver');

    if (!boton) {
      return;
    }

    const campo = document.getElementById(boton.dataset.para);
    const mostrar = campo.type === 'password';

    campo.type = mostrar ? 'text' : 'password';
    boton.textContent = mostrar ? 'Ocultar' : 'Ver';
    boton.setAttribute('aria-pressed', String(mostrar));
  });

  // Vuelve a tapar todas las contraseñas (después de entrar, registrarse o salir).
  function ocultarContrasenas() {
    document.querySelectorAll('.btn-ver').forEach((boton) => {
      document.getElementById(boton.dataset.para).type = 'password';
      boton.textContent = 'Ver';
      boton.setAttribute('aria-pressed', 'false');
    });
  }

  // Menú: con sesión se ven «Hola, nombre» y «Cerrar sesión»; sin sesión,
  // «Iniciar sesión» y «Crear cuenta». «Usuarios» solo para el administrador.
  function actualizarMenu(user) {
    $('#navLogin').classList.toggle('oculto', Boolean(user));
    $('#navRegistro').classList.toggle('oculto', Boolean(user));
    $('#navSesion').classList.toggle('oculto', !user);
    $('#navUsuarios').classList.toggle('oculto', user?.role !== 'administrador');
    $('#navSalir').classList.toggle('oculto', !user);

    if (user) {
      $('#navSesion').textContent = `Hola, ${user.name}`;
    }
  }

  // DUPT-84: vista de la sesión. textContent: el nombre nunca se interpreta como HTML.
  function mostrarSesion(user) {
    $('#sesionTitulo').textContent = `Hola, ${user.name}`;
    $('#sesionCorreo').textContent = user.email;
    $('#sesionRol').textContent = user.role;
    $('#sesionEstado').textContent = user.status;

    actualizarMenu(user);
    cambiarVista('sesion');
  }

  // US-08 (DUPT-87): cerrar sesión en el servidor y en el navegador. Si el servidor no
  // contesta, la sesión se borra igual en el navegador.
  async function cerrarSesion() {
    const token = sessionStorage.getItem('token');

    if (token) {
      try {
        await fetch(`${API}/logout`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` }
        });
      } catch (error) {
        console.error('Error al cerrar la sesión en el servidor:', error);
      }
    }

    sessionStorage.removeItem('token');
    actualizarMenu(null);
    formLogin.reset();
    ocultarContrasenas();
    cambiarVista('login');
  }

  // Pregunta al servidor si el token guardado sigue vivo. Regresa el usuario o null.
  async function verificarSesion() {
    const token = sessionStorage.getItem('token');

    if (!token) {
      actualizarMenu(null);
      return null;
    }

    try {
      const response = await fetch(`${API}/session`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      const result = await response.json();

      if (response.ok && result.success) {
        return result.user;
      }

      // 401: venció o el servidor se reinició
      sessionStorage.removeItem('token');
    } catch (error) {
      console.error('Error al revisar la sesión:', error);
    }

    actualizarMenu(null);
    return null;
  }

  formLogin.addEventListener('submit', async (event) => {
    event.preventDefault();

    const email = $('#loginEmail').value.trim();
    const password = $('#loginPassword').value;

    if (!email || !password) {
      mostrarModal('Datos incompletos', 'Escribe tu correo y tu contraseña.');
      return;
    }

    btnLogin.disabled = true;
    btnLogin.textContent = 'Entrando...';

    try {
      const response = await fetch(`${API}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });

      const result = await response.json();

      if (response.ok && result.success) {
        sessionStorage.setItem('token', result.token);
        formLogin.reset();
        ocultarContrasenas();
        mostrarSesion(result.user);
      } else {
        // 401 correo o contraseña incorrectos, 403 cuenta inactiva, 429 bloqueado
        $('#loginPassword').value = '';

        const titulos = {
          403: 'Cuenta inactiva',
          429: 'Acceso bloqueado'
        };

        mostrarModal(titulos[response.status] || 'No se pudo iniciar sesión',
          result.message || 'Ocurrió un error al iniciar sesión.');
      }
    } catch (error) {
      console.error('Error al iniciar sesión:', error);
      mostrarModal('Error de conexión',
        'No fue posible comunicarse con el servidor.');
    } finally {
      btnLogin.disabled = false;
      btnLogin.textContent = 'Entrar';
    }
  });

  $('#btnCerrarSesion').addEventListener('click', cerrarSesion);
  $('#navSalir').addEventListener('click', cerrarSesion);

  return {
    // Después de registrarse: al login con el correo ya escrito.
    irALogin(email) {
      ocultarContrasenas();
      $('#loginEmail').value = email;
      cambiarVista('login');
    },

    // Al abrir la página: si hay una sesión viva se muestra; si no, el login.
    async revisarAlCargar() {
      const user = await verificarSesion();

      if (user) {
        mostrarSesion(user);
      } else {
        cambiarVista('login');
      }
    }
  };
}
