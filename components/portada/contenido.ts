/**
 * Textos de la portada (/). Separados del diseño para poder cambiarlos sin
 * tocar el layout. Solo lo que la app ya hace: nada de funciones que siguen
 * en pendientes (factura SAR, WhatsApp, crédito).
 */

import {
  BrickWall,
  BriefcaseBusiness,
  ChartColumn,
  ClipboardList,
  CupSoda,
  FileSpreadsheet,
  Hammer,
  Link2,
  PackageCheck,
  Palette,
  Pill,
  Route,
  ShoppingBasket,
  Smartphone,
  SprayCan,
  Store,
  Sprout,
  Truck,
  Users,
  Warehouse,
  Wrench,
  type LucideIcon,
} from "lucide-react";

export type Rubro = {
  id: string;
  nombre: string;
  icono: LucideIcon;
  frase: string;
  reto: string;
  comoAyuda: string[];
  ejemplo: { producto: string; unidad: string; cantidad: number }[];
};

export const RUBROS: Rubro[] = [
  {
    id: "consumo",
    nombre: "Consumo masivo",
    icono: ShoppingBasket,
    frase: "Pulperías, minisupers y abarroterías que piden cada semana.",
    reto: "Cientos de clientes pequeños que repiten casi el mismo pedido y lo mandan por mensaje o llamada.",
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
    reto: "Catálogos enormes en Excel o PDF que nadie quiere volver a digitar.",
    comoAyuda: [
      "Sube tu catálogo en Excel, PDF o Word y la IA lo ordena",
      "Búsqueda por nombre o código y vista por categoría",
      "Stock que baja solo al despachar",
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
    reto: "Pedidos urgentes que no pueden perderse entre mensajes y hojas sueltas.",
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
    reto: "Vendedores en ruta que toman pedidos en papel y los pasan tarde a la oficina.",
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
    reto: "Clientes lejos, pedidos por temporada y entregas que hay que planificar.",
    comoAyuda: [
      "El cliente elige el día de entrega disponible",
      "Pedidos agrupados por zona para armar el viaje",
      "Inventario con alertas de stock mínimo",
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
    reto: "Pedidos grandes con precios que cambian y entregas en camión.",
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
    reto: "Clientes recurrentes que piden lo mismo cada quince días.",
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
    reto: "Códigos difíciles de recordar y talleres que necesitan saber si hay existencia.",
    comoAyuda: [
      "Búsqueda por código o nombre del repuesto",
      "Existencias al día en cada pedido",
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
    texto: "Arrastra tu Excel, PDF o Word. La IA lee productos, precios y unidades y te muestra todo para revisar antes de guardar.",
    icono: FileSpreadsheet,
  },
  {
    titulo: "Comparte el enlace",
    texto: "Cada cliente recibe su enlace al portal de pedidos con tu marca. Pide desde el celular, sin contraseñas ni apps.",
    icono: Link2,
  },
  {
    titulo: "Despacha a tiempo",
    texto: "Los pedidos llegan ordenados al tablero de despacho. Al despachar, el inventario se actualiza solo.",
    icono: Truck,
  },
];

export const FUNCIONES = [
  {
    titulo: "Portal de pedidos",
    texto: "Tus clientes ven tu catálogo, eligen el día de entrega y confirman en minutos.",
    icono: Smartphone,
  },
  {
    titulo: "Vendedores en ruta",
    texto: "Cada vendedor tiene su cartera y toma pedidos desde el celular.",
    icono: Route,
  },
  {
    titulo: "Tablero de despacho",
    texto: "Pedidos de hoy, vencidos y por ruta, listos para preparar.",
    icono: ClipboardList,
  },
  {
    titulo: "Inventario automático",
    texto: "Salidas al despachar, entradas, ajustes y alertas de stock mínimo.",
    icono: Warehouse,
  },
  {
    titulo: "Dashboard del negocio",
    texto: "Ventas por cliente, producto y vendedor para decidir con datos.",
    icono: ChartColumn,
  },
  {
    titulo: "Tu marca",
    texto: "Tu logo y tus colores en el panel y en el portal de tus clientes.",
    icono: Palette,
  },
  {
    titulo: "Equipo con roles",
    texto: "Admin, vendedor y bodega: cada quien ve solo lo que necesita.",
    icono: Users,
  },
  {
    titulo: "Catálogo con IA",
    texto: "De tu lista de precios a productos listos para vender, sin digitar.",
    icono: FileSpreadsheet,
  },
];

export const PREGUNTAS = [
  {
    pregunta: "¿Mis clientes tienen que instalar algo?",
    respuesta:
      "No. Cada cliente recibe un enlace y pide desde el navegador del celular o la computadora. Si quiere, puede agregarlo a su pantalla de inicio como una app.",
  },
  {
    pregunta: "¿Cómo cargo mis productos?",
    respuesta:
      "Sube el catálogo que ya tienes en Excel (.xlsx), PDF, Word (.docx) o CSV. La IA lo convierte en productos con precio y unidad, y tú revisas antes de guardar. También puedes usar la plantilla CSV.",
  },
  {
    pregunta: "¿Sirve si tengo vendedores en la calle?",
    respuesta:
      "Sí. Cada vendedor entra con su usuario, ve su cartera de clientes y registra pedidos desde el celular. Los pedidos llegan al mismo tablero de despacho.",
  },
  {
    pregunta: "¿Puedo usar mi logo y mis colores?",
    respuesta:
      "Sí. Tu panel y el portal de tus clientes llevan tu nombre, tu logo y tus colores. Pedidly solo aparece como una firma discreta.",
  },
  {
    pregunta: "¿Cuánto cuesta?",
    respuesta:
      "Hay tres planes mensuales según el tamaño de tu equipo, y puedes cambiar de plan cuando quieras.",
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
      "Tu vendedor deja de ser digitador. Toma el pedido en el celular frente al cliente y sigue con la próxima visita.",
    beneficios: [
      { titulo: "Su cartera en el bolsillo", texto: "Ve sus clientes, lo que compran siempre y su último pedido." },
      { titulo: "Pedido en segundos", texto: "Busca por nombre o código, con precios y existencias al día." },
      { titulo: "Nada que pasar en limpio", texto: "El pedido llega directo a bodega; no hay que digitarlo al volver." },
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
      "Cada cliente tiene su enlace con tu marca. Abre, revisa su pedido sugerido, ajusta y confirma. A cualquier hora.",
    beneficios: [
      { titulo: "Sin contraseñas ni apps", texto: "Un enlace propio que abre en el navegador del celular." },
      { titulo: "Su pedido de siempre, sugerido", texto: "Parte de lo que compra seguido y solo cambia cantidades." },
      { titulo: "Sabe cuándo llega", texto: "Elige el día de entrega y ve el estado de sus pedidos." },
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
    gancho: "Los pedidos llegan claros y ordenados por día y ruta. Se marca despachado y el stock se actualiza solo.",
    beneficios: [
      { titulo: "Tablero del día", texto: "Pedidos de hoy, vencidos y por ruta en una sola pantalla." },
      { titulo: "Pedidos legibles", texto: "Producto, unidad y cantidad exactos, sin letra difícil de leer." },
      { titulo: "Inventario al día", texto: "Cada despacho descuenta existencias; se puede deshacer si hubo error." },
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
    gancho: "Sabes qué se vende, quién vende y qué falta en bodega sin pedir reportes a nadie.",
    beneficios: [
      { titulo: "Dashboard del negocio", texto: "Ventas por cliente, producto y vendedor." },
      { titulo: "Control con roles", texto: "Cada usuario ve solo lo suyo; los cambios en pedidos quedan registrados." },
      { titulo: "Tu marca adelante", texto: "Tus clientes ven tu logo y tus colores, no los nuestros." },
    ],
    pantalla: {
      titulo: "Resumen del mes",
      filas: [
        { texto: "Producto más vendido", detalle: "Cemento gris 42.5 kg" },
        { texto: "Mejor vendedor", detalle: "Carlos · Ruta Norte" },
        { texto: "Stock bajo", detalle: "3 productos" },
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
