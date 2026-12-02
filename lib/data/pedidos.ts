// Movidos al dominio (lib/domain/pedido.ts); se re-exportan para no romper a
// quienes ya importan de acá.
export { FLUJO_ESTADOS, siguienteEstado, type EstadoPedido } from "@/lib/domain/pedido";
