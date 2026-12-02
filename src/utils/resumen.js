// DUPT-36 (US 3.1): desglose de la compra con subtotal, envío y total general.
// Regla del equipo: el envío cuesta $99 y es gratis si los productos suman $999 o más.
// Se usa en la vista del carrito y al finalizar la compra, para que siempre sea el mismo total.
export const COSTO_ENVIO = 99;
export const ENVIO_GRATIS_DESDE = 999;

export function calcularResumen(cart) {
  const subtotal = cart.getTotal();
  const envio = subtotal === 0 || subtotal >= ENVIO_GRATIS_DESDE ? 0 : COSTO_ENVIO;

  return { subtotal, envio, total: subtotal + envio };
}
