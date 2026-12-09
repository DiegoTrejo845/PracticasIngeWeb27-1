// US-07 (DUPT-69): «¿Olvidaste tu contraseña?» con un código temporal, en dos pasos.
//  1. Se escribe el correo y el servidor genera un código de 6 dígitos que vence en 15 minutos.
//     Como pidió el profesor, el código no se manda por correo: se muestra en la ventana modal.
//  2. El formulario ya trae el código escrito; con la contraseña nueva se cambia.

export function conectarRecuperacion({ API, $, mostrarModal, cambiarVista, irALogin }) {
  const formCodigo = $('#formCodigo');
  const formCambio = $('#formCambio');
  const btnPedirCodigo = $('#btnPedirCodigo');
  const btnCambiar = $('#btnCambiar');

  // El correo del paso 1, para mandarlo junto con el código en el paso 2.
  let correo = '';

  // Hora en formato de México, por ejemplo 18:45.
  function formatearHora(iso) {
    return new Date(iso).toLocaleTimeString('es-MX', {
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  function irAlPaso(numero) {
    formCodigo.classList.toggle('oculto', numero !== 1);
    formCambio.classList.toggle('oculto', numero !== 2);

    $('#recPaso').textContent = numero === 1
      ? 'Paso 1 de 2: escribe el correo de tu cuenta.'
      : 'Paso 2 de 2: escribe tu contraseña nueva.';
  }

  function limpiarPaso2() {
    formCambio.reset();
    $('#recVence').textContent = '';
  }

  function abrir() {
    correo = '';
    formCodigo.reset();
    limpiarPaso2();
    irAlPaso(1);
    cambiarVista('recuperar');
  }

  // DUPT-86, paso 1: pedir el código.
  formCodigo.addEventListener('submit', async (event) => {
    event.preventDefault();

    const email = $('#recEmail').value.trim();

    if (!email) {
      mostrarModal('Datos incompletos', 'Escribe el correo de tu cuenta.');
      return;
    }

    btnPedirCodigo.disabled = true;
    btnPedirCodigo.textContent = 'Generando...';

    try {
      const response = await fetch(`${API}/recovery/request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
      });

      const result = await response.json();

      if (response.ok && result.success) {
        correo = email;
        const hora = formatearHora(result.expiresAt);

        limpiarPaso2();
        $('#recCodigo').value = result.code;   // el formulario ya lleva el código escrito
        $('#recVence').textContent = `Vence a las ${hora}`;
        irAlPaso(2);

        mostrarModal('Código temporal',
          `Tu código es ${result.code}. Vence en ${result.minutes} minutos (a las ${hora}). ` +
          'Ya está escrito en el formulario: solo falta tu contraseña nueva.');
      } else {
        // 404 no hay cuenta con ese correo, 403 cuenta inactiva
        mostrarModal('No se pudo generar el código',
          result.message || 'Ocurrió un error al generar el código.');
      }
    } catch (error) {
      console.error('Error al pedir el código:', error);
      mostrarModal('Error de conexión',
        'No fue posible comunicarse con el servidor.');
    } finally {
      btnPedirCodigo.disabled = false;
      btnPedirCodigo.textContent = 'Generar código';
    }
  });

  // DUPT-86, paso 2: código y contraseña nueva.
  formCambio.addEventListener('submit', async (event) => {
    event.preventDefault();

    const code = $('#recCodigo').value.trim();
    const password = $('#recPassword').value;
    const confirmPassword = $('#recConfirm').value;

    if (!/^\d{6}$/.test(code)) {
      mostrarModal('Código inválido', 'El código tiene 6 dígitos.');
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

    btnCambiar.disabled = true;
    btnCambiar.textContent = 'Cambiando...';

    try {
      const response = await fetch(`${API}/recovery/reset`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: correo, code, password, confirmPassword })
      });

      const result = await response.json();

      if (response.ok && result.success) {
        limpiarPaso2();
        mostrarModal('Contraseña actualizada', result.message);
        irALogin(correo);
      } else {
        // 401 código incorrecto o vencido, 400 sin código pedido, 429 demasiados intentos
        mostrarModal('No se pudo cambiar la contraseña',
          result.message || 'Ocurrió un error al cambiar la contraseña.');
      }
    } catch (error) {
      console.error('Error al cambiar la contraseña:', error);
      mostrarModal('Error de conexión',
        'No fue posible comunicarse con el servidor.');
    } finally {
      btnCambiar.disabled = false;
      btnCambiar.textContent = 'Cambiar contraseña';
    }
  });

  // Si el código venció: regresar al paso 1 para pedir otro.
  $('#btnOtroCodigo').addEventListener('click', () => {
    limpiarPaso2();
    irAlPaso(1);
  });

  $('#recVolver').addEventListener('click', () => cambiarVista('login'));
  $('#linkRecuperar').addEventListener('click', abrir);
}
