// Tablero: tabla de solo lectura con los usuarios registrados (lo pidió el profesor el 2 de
// diciembre). Solo la ve el administrador: el menú esconde el botón a los demás y, aunque
// alguien llame la ruta a mano, el servidor responde 401 sin sesión y 403 si su rol no puede.
const ROLES = { administrador: 'Administrador', operativo: 'Operativo' };

export function conectarTablero({ API, $, mostrarModal, cambiarVista }) {
  const filas = $('#tableroFilas');
  const buscador = $('#tableroBuscar');

  // Los usuarios que regresó el servidor; la búsqueda filtra aquí, sin volver a pedirlos.
  let usuarios = [];

  // Fecha corta en formato de México, por ejemplo 9/12/2026.
  function formatearFecha(iso) {
    return iso ? new Date(iso).toLocaleDateString('es-MX') : '—';
  }

  // Cada celda se llena con textContent: un nombre nunca se interpreta como HTML.
  function celda(texto) {
    const td = document.createElement('td');
    td.textContent = texto;
    return td;
  }

  function pintar() {
    const texto = buscador.value.trim().toLowerCase();

    const visibles = usuarios.filter((user) =>
      user.name.toLowerCase().includes(texto) ||
      user.email.toLowerCase().includes(texto)
    );

    filas.replaceChildren(...visibles.map((user) => {
      const fila = document.createElement('tr');

      fila.append(
        celda(user.name),
        celda(user.email),
        celda(ROLES[user.role] ?? user.role),
        celda(user.status),
        celda(formatearFecha(user.createdAt))
      );

      return fila;
    }));

    $('#tableroTotal').textContent = `${visibles.length} de ${usuarios.length} usuarios`;
    $('#tableroVacio').classList.toggle('oculto', visibles.length > 0);
  }

  async function cargar() {
    usuarios = [];
    buscador.value = '';
    pintar();

    try {
      const response = await fetch(API, {
        headers: { Authorization: `Bearer ${sessionStorage.getItem('token') ?? ''}` }
      });

      const result = await response.json();

      if (response.ok && result.success) {
        usuarios = result.users;
        pintar();
        return;
      }

      // 401 sin sesión, 403 su rol no tiene permiso
      mostrarModal('No se pueden ver los usuarios',
        result.message || 'Ocurrió un error al cargar los usuarios.');
      cambiarVista(response.status === 401 ? 'login' : 'sesion');
    } catch (error) {
      console.error('Error al cargar los usuarios:', error);
      mostrarModal('Error de conexión',
        'No fue posible comunicarse con el servidor.');
    }
  }

  $('#navUsuarios').addEventListener('click', cargar);
  buscador.addEventListener('input', pintar);
}
