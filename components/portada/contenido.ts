/**
 * Textos de la portada (/). Separados del diseño para poder cambiarlos sin
 * tocar el layout. Solo lo que la app ya hace: nada de funciones que siguen
 * en pendientes (factura SAR, WhatsApp, crédito).
 */

import {
  BrickWall,
  BriefcaseBusiness,
  ChartColumn,
  CupSoda,
  FileSpreadsheet,
  Hammer,
  Link2,
  PackageCheck,
  Pill,
  ShoppingBasket,
  SprayCan,
  Store,
  Sprout,
  Truck,
  Wrench,
  type LucideIcon,
} from "lucide-react";

export type Rubro = {
  id: string;
  nombre: string;
  icono: LucideIcon;
  frase: string;
  comoAyuda: string[];
  ejemplo: { producto: string; unidad: string; cantidad: number }[];
};

export const RUBROS: Rubro[] = [
  {
    id: "consumo",
    nombre: "Consumo masivo",
    icono: ShoppingBasket,
    frase: "Pulperías, minisupers y abarroterías que piden cada semana.",
    comoAyuda: [
      "Pedido sugerido con lo que el cliente compra siempre",
      "Cada cliente pide desde su propio enlace, sin descargar nada",
      "Rutas y días de entrega por zona",
    ],
    ejemplo: [
      { producto: "Arroz 25 lb", unidad: "fardo", cantidad: 4 },
      { producto: "Aceite 1 L", unidad: "caja x12", cantidad: 2 },
      { producto: "Café molido 400 g", unidad: "caja x24", cantidad: 1 },
    ],
  },
  {
    id: "ferreteria",
    nombre: "Ferreterías",
    icono: Hammer,
    frase: "Miles de códigos, medidas y presentaciones.",
    comoAyuda: [
      "Sube tu catálogo en Excel, PDF o Word y la IA lo ordena",
      "Búsqueda por nombre o código y vista por categoría",
      "Despacho por día y ruta",
    ],
    ejemplo: [
      { producto: 'Tornillo gypsum 1"', unidad: "caja x1000", cantidad: 3 },
      { producto: "Cinta métrica 5 m", unidad: "unidad", cantidad: 12 },
      { producto: "Silicón transparente", unidad: "caja x24", cantidad: 1 },
    ],
  },
  {
    id: "farmacia",
    nombre: "Farmacéuticas",
    icono: Pill,
    frase: "Distribución a farmacias y clínicas.",
    comoAyuda: [
      "Cada pedido con su estado: recibido, en preparación, despachado",
      "Historial de cambios en cada pedido",
      "Usuarios con permisos por rol: admin, vendedor, bodega",
    ],
    ejemplo: [
      { producto: "Acetaminofén 500 mg", unidad: "caja x100", cantidad: 10 },
      { producto: "Suero oral", unidad: "caja x24", cantidad: 4 },
      { producto: "Gasas estériles", unidad: "paquete", cantidad: 20 },
    ],
  },
  {
    id: "bebidas",
    nombre: "Bebidas",
    icono: CupSoda,
    frase: "Agua, refrescos y jugos con reparto en ruta.",
    comoAyuda: [
      "El vendedor toma el pedido en el celular, frente al cliente",
      "Cartera de clientes por vendedor",
      "Tablero de despacho por día y ruta",
    ],
    ejemplo: [
      { producto: "Agua 600 ml", unidad: "fardo x24", cantidad: 15 },
      { producto: "Refresco 2 L", unidad: "fardo x6", cantidad: 8 },
      { producto: "Jugo 250 ml", unidad: "caja x24", cantidad: 5 },
    ],
  },
  {
    id: "agro",
    nombre: "Agroveterinarias",
    icono: Sprout,
    frase: "Insumos agrícolas y veterinarios para el campo.",
    comoAyuda: [
      "El cliente elige el día de entrega disponible",
      "Pedidos agrupados por zona para armar el viaje",
      "Cada pedido con su estado al día",
    ],
    ejemplo: [
      { producto: "Fertilizante 18-46-0", unidad: "saco 100 lb", cantidad: 6 },
      { producto: "Concentrado ganado", unidad: "saco 100 lb", cantidad: 10 },
      { producto: "Desparasitante 1 L", unidad: "frasco", cantidad: 4 },
    ],
  },
  {
    id: "construccion",
    nombre: "Construcción",
    icono: BrickWall,
    frase: "Cemento, hierro y bloque para obras y ferreterías.",
    comoAyuda: [
      "Precio del pedido guardado al confirmar",
      "Edición del pedido con registro de cada cambio",
      "Despacho por camión y ruta",
    ],
    ejemplo: [
      { producto: "Cemento gris 42.5 kg", unidad: "bolsa", cantidad: 80 },
      { producto: 'Varilla 3/8"', unidad: "quintal", cantidad: 6 },
      { producto: 'Bloque 6"', unidad: "unidad", cantidad: 500 },
    ],
  },
  {
    id: "limpieza",
    nombre: "Limpieza",
    icono: SprayCan,
    frase: "Químicos, papel y desechables para negocios.",
    comoAyuda: [
      "Pedido sugerido según su historial",
      "Portal con tu logo y tus colores",
      "Dashboard de ventas por cliente y producto",
    ],
    ejemplo: [
      { producto: "Cloro 1 galón", unidad: "caja x4", cantidad: 6 },
      { producto: "Papel higiénico", unidad: "fardo x48", cantidad: 3 },
      { producto: "Desinfectante 1 L", unidad: "caja x12", cantidad: 2 },
    ],
  },
  {
    id: "repuestos",
    nombre: "Repuestos",
    icono: Wrench,
    frase: "Repuestos automotrices y de motocicleta.",
    comoAyuda: [
      "Búsqueda por código o nombre del repuesto",
      "Precios al día en cada pedido",
      "Importación del catálogo desde la lista del proveedor",
    ],
    ejemplo: [
      { producto: "Filtro de aceite", unidad: "unidad", cantidad: 24 },
      { producto: "Pastillas de freno", unidad: "juego", cantidad: 10 },
      { producto: "Aceite 20W-50", unidad: "caja x12", cantidad: 3 },
    ],
  },
];

export const PASOS = [
  {
    titulo: "Sube tu catálogo",
    texto: "Excel, PDF o Word. La IA lo lee por ti.",
    icono: FileSpreadsheet,
  },
  {
    titulo: "Comparte el enlace",
    texto: "Cada cliente pide desde su enlace, sin apps.",
    icono: Link2,
  },
  {
    titulo: "Despacha a tiempo",
    texto: "Todo llega ordenado a tu tablero.",
    icono: Truck,
  },
];

export const PREGUNTAS = [
  {
    pregunta: "¿Mis clientes tienen que instalar algo?",
    respuesta: "No. Piden desde un enlace en el navegador.",
  },
  {
    pregunta: "¿Cómo cargo mis productos?",
    respuesta: "Sube tu Excel, PDF, Word o CSV. La IA lo convierte y tú revisas.",
  },
  {
    pregunta: "¿Sirve con vendedores en la calle?",
    respuesta: "Sí. Cada uno ve su cartera y pide desde el celular.",
  },
  {
    pregunta: "¿Puedo usar mi logo y colores?",
    respuesta: "Sí. Tu panel y tu portal llevan tu marca.",
  },
];

/** Marketing por público: qué gana cada persona que toca un pedido. */
export type Audiencia = {
  id: string;
  quien: string;
  icono: LucideIcon;
  titular: string;
  gancho: string;
  beneficios: { titulo: string; texto: string }[];
  /** Pantalla ilustrativa de lo que esa persona ve en Pedidly. */
  pantalla: { titulo: string; filas: { texto: string; detalle: string }[] };
};

export const AUDIENCIAS: Audiencia[] = [
  {
    id: "vendedores",
    quien: "Tus vendedores",
    icono: BriefcaseBusiness,
    titular: "Menos papeleo, más tiempo para vender",
    gancho:
      "Toma el pedido en el celular, frente al cliente.",
    beneficios: [
      { titulo: "Su cartera en el bolsillo", texto: "Sus clientes y lo que compran." },
      { titulo: "Pedido en segundos", texto: "Con precios al día." },
      { titulo: "Nada que pasar en limpio", texto: "Llega directo a bodega." },
    ],
    pantalla: {
      titulo: "Mis clientes de hoy",
      filas: [
        { texto: "Pulpería La Esquina", detalle: "Último pedido: martes" },
        { texto: "Minisuper Don Beto", detalle: "Pedido sugerido listo" },
        { texto: "Bodega El Centro", detalle: "Visita pendiente" },
      ],
    },
  },
  {
    id: "clientes",
    quien: "Tus clientes",
    icono: Store,
    titular: "Pedirte es tan fácil como mandar un mensaje",
    gancho:
      "Abre su enlace, ajusta y confirma. A cualquier hora.",
    beneficios: [
      { titulo: "Sin contraseñas ni apps", texto: "Un enlace en el celular." },
      { titulo: "Su pedido de siempre, sugerido", texto: "Solo cambia cantidades." },
      { titulo: "Sabe cuándo llega", texto: "Elige el día de entrega." },
    ],
    pantalla: {
      titulo: "Tu pedido sugerido",
      filas: [
        { texto: "Arroz 25 lb × 4", detalle: "Lo pides cada semana" },
        { texto: "Aceite 1 L × 2 cajas", detalle: "Lo pides cada semana" },
        { texto: "Entrega: jueves", detalle: "Día de tu ruta" },
      ],
    },
  },
  {
    id: "bodega",
    quien: "Tu bodega",
    icono: PackageCheck,
    titular: "Prepara sin adivinar ni perseguir a nadie",
    gancho: "Pedidos claros, por día y ruta.",
    beneficios: [
      { titulo: "Tablero del día", texto: "Hoy, vencidos y por ruta." },
      { titulo: "Pedidos legibles", texto: "Producto y cantidad exactos." },
      { titulo: "Deshacer a tiempo", texto: "Un despacho se corrige en 15 min." },
    ],
    pantalla: {
      titulo: "Despacho · hoy",
      filas: [
        { texto: "Ruta Norte", detalle: "7 pedidos por preparar" },
        { texto: "Ruta Centro", detalle: "4 pedidos listos" },
        { texto: "Vencidos", detalle: "1 pedido de ayer" },
      ],
    },
  },
  {
    id: "duenos",
    quien: "Dueños y gerencia",
    icono: ChartColumn,
    titular: "Tu negocio claro, desde el celular",
    gancho: "Qué se vende, quién vende y qué falta.",
    beneficios: [
      { titulo: "Dashboard del negocio", texto: "Ventas por cliente y vendedor." },
      { titulo: "Control con roles", texto: "Cada usuario ve solo lo suyo." },
      { titulo: "Tu marca adelante", texto: "Tu logo y tus colores." },
    ],
    pantalla: {
      titulo: "Resumen del mes",
      filas: [
        { texto: "Producto más vendido", detalle: "Cemento gris 42.5 kg" },
        { texto: "Mejor vendedor", detalle: "Carlos · Ruta Norte" },
        { texto: "Pedidos del mes", detalle: "128 despachados" },
      ],
    },
  },
];

/** Frases cortas de la franja de beneficios (todas verificables en la app). */
export const DATOS_CLAVE = [
  { valor: "24/7", texto: "tus clientes pueden pedir" },
  { valor: "0", texto: "apps que instalar" },
  { valor: "1", texto: "enlace por cliente" },
  { valor: "3", texto: "roles: admin, vendedor y bodega" },
];
