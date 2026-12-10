import { z } from "zod";

import { TIPOS_CLIENTE, UNIDADES } from "@/lib/validation/admin";
import { escribirFilaCsv, leerCsv, leerNumero, normalizarEncabezado } from "./csv";

/**
 * Qué se puede cargar por CSV, qué columnas lleva cada archivo y cómo se
 * convierte cada fila. Lo usan la vista previa (navegador) y las acciones
 * (servidor), que vuelven a validar cada fila con el schema: nunca confían en
 * lo que mandó el navegador.
 */

export type TipoImportacion = "usuarios" | "productos" | "clientes";

export type Columna = {
  clave: string;
  etiqueta: string;
  requerida: boolean;
  /** Otros encabezados que se aceptan (ya normalizados: minúsculas, sin tildes, con _). */
  alias: string[];
  ejemplo: string;
  ayuda?: string;
};

// ---------------------------------------------------------------------------
// Filas ya convertidas (lo que viaja al servidor)
// ---------------------------------------------------------------------------

const texto = (max: number) => z.string().trim().min(1, "Requerido").max(max, `Máximo ${max} caracteres`);
const textoOpcional = (max: number) => z.string().trim().max(max, `Máximo ${max} caracteres`).nullable();
const monto = z.number().finite().min(0, "No puede ser negativo").max(1_000_000_000, "Demasiado grande");

export const filaProductoSchema = z.object({
  sku: texto(64),
  nombre: texto(200),
  categoria: textoOpcional(100),
  unidad_medida: z.enum(UNIDADES),
  precio: monto,
  /** null = celda vacía: al guardar se conserva el valor que ya tenía el producto. */
  costo: monto.nullable(),
  stock_minimo: monto.nullable(),
  stock: monto.nullable(),
  /** Enlace https a la foto. null = sin foto en el archivo: se conserva la que ya tenía. */
  imagen_url: z
    .url({ protocol: /^https$/, message: "La foto tiene que ser un enlace https" })
    .max(2000)
    .nullable()
    .default(null),
});
export type FilaProducto = z.infer<typeof filaProductoSchema>;

/**
 * Completa costo y stock mínimo vacíos con los del producto que ya existe con
 * ese SKU (o 0 si es nuevo). Así reimportar una lista sin costos —por
 * ejemplo un PDF de precios— no borra los costos cargados antes.
 */
export function completarConExistentes(
  filas: FilaProducto[],
  existentes: Map<string, { costo: number; stock_minimo: number }>,
): FilaProducto[] {
  return filas.map((f) => {
    const actual = existentes.get(f.sku);
    return {
      ...f,
      costo: f.costo ?? actual?.costo ?? 0,
      stock_minimo: f.stock_minimo ?? actual?.stock_minimo ?? 0,
    };
  });
}

export const filaClienteSchema = z.object({
  nombre_negocio: texto(200),
  nombre_contacto: textoOpcional(200),
  telefono: textoOpcional(40),
  direccion: textoOpcional(400),
  zona: textoOpcional(100),
  tipo_cliente: textoOpcional(40),
  vendedor_email: z.email("Correo del vendedor inválido").nullable(),
  notas: textoOpcional(1000),
});
export type FilaCliente = z.infer<typeof filaClienteSchema>;

/** Roles que se pueden dar de alta por CSV (el portal del cliente no usa usuario). */
export const ROLES_IMPORTABLES = ["admin", "vendedor", "despacho", "operador_bodega"] as const;

export const filaUsuarioSchema = z
  .object({
    nombre: texto(200),
    email: z.email("Correo inválido").nullable(),
    rol: z.enum(ROLES_IMPORTABLES),
    telefono: textoOpcional(40),
    contrasena: z.string().min(8, "La contraseña necesita 8 caracteres o más").max(72).nullable(),
    pin: z.string().regex(/^\d{4,6}$/, "El PIN es de 4 a 6 dígitos").nullable(),
  })
  .refine((f) => f.rol === "operador_bodega" || f.email !== null, {
    message: "Este rol entra con correo: escríbelo",
    path: ["email"],
  })
  .refine((f) => f.rol !== "operador_bodega" || f.email !== null || f.pin !== null, {
    message: "El operador de bodega necesita correo o PIN para entrar",
    path: ["pin"],
  });
export type FilaUsuario = z.infer<typeof filaUsuarioSchema>;

export type FilaDe<T extends TipoImportacion> = T extends "productos"
  ? FilaProducto
  : T extends "clientes"
    ? FilaCliente
    : FilaUsuario;

// ---------------------------------------------------------------------------
// Conversión de texto del CSV a fila
// ---------------------------------------------------------------------------

type Valores = Record<string, string>;
type Conversion<F> = { fila: F | null; errores: string[] };

/**
 * Lo que en un archivo (o en la respuesta de la IA) quiere decir "no hay dato".
 * Sin esto, el texto "null" terminaba guardado y se veía tal cual en pantalla.
 */
const MARCAS_DE_VACIO = new Set(["null", "undefined", "none", "nan", "n/a", "na", "-", "--", "s/n"]);

export function esVacio(v: string | null | undefined): boolean {
  const s = (v ?? "").trim();
  return s === "" || MARCAS_DE_VACIO.has(s.toLowerCase());
}

const vacioANull = (v: string | undefined) => (esVacio(v) ? null : (v ?? "").trim());

const sinTildes = (v: string) =>
  v
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();

const ALIAS_UNIDAD: Record<string, (typeof UNIDADES)[number]> = {
  unidad: "unidad", unidades: "unidad", und: "unidad", unid: "unidad", u: "unidad", pieza: "unidad", piezas: "unidad",
  caja: "caja", cajas: "caja", cj: "caja",
  saco: "saco", sacos: "saco", quintal: "saco", quintales: "saco",
  libra: "libra", libras: "libra", lb: "libra", lbs: "libra",
  kg: "kg", kilo: "kg", kilos: "kg", kilogramo: "kg", kilogramos: "kg",
  litro: "litro", litros: "litro", lt: "litro", l: "litro",
  docena: "docena", docenas: "docena", dz: "docena",
};

const ALIAS_ROL: Record<string, (typeof ROLES_IMPORTABLES)[number]> = {
  admin: "admin", administrador: "admin",
  vendedor: "vendedor", ventas: "vendedor", preventa: "vendedor",
  despacho: "despacho", despachador: "despacho",
  operador_bodega: "operador_bodega", bodega: "operador_bodega", bodeguero: "operador_bodega", operador: "operador_bodega",
};

function numero(valores: Valores, clave: string, etiqueta: string, errores: string[]): number | null {
  const n = leerNumero(valores[clave] ?? "");
  if (Number.isNaN(n)) {
    errores.push(`${etiqueta}: "${valores[clave]}" no es un número`);
    return null;
  }
  return n;
}

/** "sku" → "SKU", para que los errores usen el nombre que ve el usuario. */
function etiquetaDe(clave: string): string {
  for (const def of Object.values(DEFINICIONES)) {
    const col = def.columnas.find((c) => c.clave === clave);
    if (col) return col.etiqueta;
  }
  return clave;
}

function validar<F>(schema: z.ZodType<F>, datos: unknown, errores: string[]): Conversion<F> {
  if (errores.length > 0) return { fila: null, errores };
  const r = schema.safeParse(datos);
  if (r.success) return { fila: r.data, errores };
  return {
    fila: null,
    errores: r.error.issues.map((i) => (i.path.length ? `${etiquetaDe(String(i.path[0]))}: ${i.message}` : i.message)),
  };
}

function convertirProducto(v: Valores): Conversion<FilaProducto> {
  const errores: string[] = [];
  const unidadTexto = sinTildes(v.unidad_medida ?? "");
  const unidad = unidadTexto === "" ? "unidad" : ALIAS_UNIDAD[unidadTexto];
  if (!unidad) errores.push(`Unidad "${v.unidad_medida}" no reconocida. Usa: ${UNIDADES.join(", ")}`);
  const precio = numero(v, "precio", "Precio", errores);
  const costo = numero(v, "costo", "Costo", errores);
  const stockMinimo = numero(v, "stock_minimo", "Stock mínimo", errores);
  const stock = numero(v, "stock", "Stock", errores);
  if (precio === null && !errores.some((e) => e.startsWith("Precio"))) errores.push("Precio: requerido");
  return validar(
    filaProductoSchema,
    {
      sku: (v.sku ?? "").trim(),
      nombre: (v.nombre ?? "").trim(),
      categoria: vacioANull(v.categoria),
      unidad_medida: unidad,
      precio: precio ?? 0,
      costo,
      stock_minimo: stockMinimo,
      stock,
      imagen_url: vacioANull(v.imagen_url),
    },
    errores,
  );
}

function convertirCliente(v: Valores): Conversion<FilaCliente> {
  const tipo = vacioANull(v.tipo_cliente);
  const tipoConocido = tipo && TIPOS_CLIENTE.find((t) => t === sinTildes(tipo));
  return validar(
    filaClienteSchema,
    {
      nombre_negocio: (v.nombre_negocio ?? "").trim(),
      nombre_contacto: vacioANull(v.nombre_contacto),
      telefono: vacioANull(v.telefono),
      direccion: vacioANull(v.direccion),
      zona: vacioANull(v.zona),
      tipo_cliente: tipoConocido || tipo,
      vendedor_email: vacioANull(v.vendedor_email)?.toLowerCase() ?? null,
      notas: vacioANull(v.notas),
    },
    [],
  );
}

function convertirUsuario(v: Valores): Conversion<FilaUsuario> {
  const errores: string[] = [];
  const rolTexto = normalizarEncabezado(v.rol ?? "");
  const rol = ALIAS_ROL[rolTexto];
  if (!rol) errores.push(`Rol "${v.rol ?? ""}" no reconocido. Usa: admin, vendedor, despacho o bodega`);
  return validar(
    filaUsuarioSchema,
    {
      nombre: (v.nombre ?? "").trim(),
      email: vacioANull(v.email)?.toLowerCase() ?? null,
      rol,
      telefono: vacioANull(v.telefono),
      contrasena: vacioANull(v.contrasena),
      pin: vacioANull(v.pin),
    },
    errores,
  );
}

// ---------------------------------------------------------------------------
// Definición de cada tipo
// ---------------------------------------------------------------------------

type Definicion<F> = {
  titulo: string;
  descripcion: string;
  archivoPlantilla: string;
  maxFilas: number;
  columnas: Columna[];
  convertir: (v: Valores) => Conversion<F>;
  /** Clave para detectar filas repetidas dentro del mismo archivo. */
  clave: (fila: F) => string;
  nombreClave: string;
  schema: z.ZodType<F>;
};

export const DEFINICIONES: { [T in TipoImportacion]: Definicion<FilaDe<T>> } = {
  usuarios: {
    titulo: "Equipo",
    descripcion:
      "Las personas que van a usar Pedidly. Quien no tenga contraseña en el archivo recibe una generada, que verás una sola vez al terminar.",
    archivoPlantilla: "plantilla-equipo.csv",
    maxFilas: 200,
    columnas: [
      { clave: "nombre", etiqueta: "Nombre", requerida: true, alias: ["nombre_completo"], ejemplo: "Ana López" },
      { clave: "email", etiqueta: "Correo", requerida: false, alias: ["correo", "correo_electronico", "e_mail", "mail"], ejemplo: "ana@miempresa.com", ayuda: "Obligatorio menos para bodega" },
      { clave: "rol", etiqueta: "Rol", requerida: true, alias: ["puesto", "cargo"], ejemplo: "vendedor", ayuda: "admin, vendedor, despacho o bodega" },
      { clave: "telefono", etiqueta: "Teléfono", requerida: false, alias: ["celular", "tel", "whatsapp"], ejemplo: "9999-0000" },
      { clave: "contrasena", etiqueta: "Contraseña", requerida: false, alias: ["password", "clave"], ejemplo: "", ayuda: "Mínimo 8 caracteres. Vacía = se genera" },
      { clave: "pin", etiqueta: "PIN", requerida: false, alias: [], ejemplo: "", ayuda: "4 a 6 dígitos, para bodega" },
    ],
    convertir: convertirUsuario,
    clave: (f) => f.email ?? `sin-correo:${f.nombre.toLowerCase()}`,
    nombreClave: "correo",
    schema: filaUsuarioSchema,
  },
  productos: {
    titulo: "Catálogo de productos",
    descripcion:
      "Un producto por fila. Si el SKU ya existe se actualiza. Las categorías que no existan se crean solas.",
    archivoPlantilla: "plantilla-productos.csv",
    maxFilas: 5000,
    columnas: [
      { clave: "sku", etiqueta: "SKU", requerida: true, alias: ["codigo", "cod", "codigo_producto", "referencia"], ejemplo: "ARZ-001" },
      { clave: "nombre", etiqueta: "Nombre", requerida: true, alias: ["producto", "descripcion", "nombre_producto"], ejemplo: "Arroz 1 lb" },
      { clave: "categoria", etiqueta: "Categoría", requerida: false, alias: ["familia", "linea", "grupo"], ejemplo: "Granos" },
      { clave: "unidad_medida", etiqueta: "Unidad", requerida: false, alias: ["unidad", "um", "presentacion"], ejemplo: "unidad", ayuda: UNIDADES.join(", ") + ". Vacía = unidad" },
      { clave: "precio", etiqueta: "Precio", requerida: true, alias: ["precio_venta", "pvp"], ejemplo: "25.50" },
      { clave: "costo", etiqueta: "Costo", requerida: false, alias: ["precio_costo", "costo_unitario"], ejemplo: "18.00" },
      { clave: "stock", etiqueta: "Stock inicial", requerida: false, alias: ["stock_inicial", "existencia", "existencias", "inventario", "cantidad"], ejemplo: "120", ayuda: "Queda como ajuste por conteo" },
      { clave: "stock_minimo", etiqueta: "Stock mínimo", requerida: false, alias: ["minimo", "stock_min"], ejemplo: "20" },
      { clave: "imagen_url", etiqueta: "Foto", requerida: false, alias: ["imagen", "foto", "url_imagen", "url_foto", "image"], ejemplo: "", ayuda: "Enlace https a la foto (opcional)" },
    ],
    convertir: convertirProducto,
    clave: (f) => f.sku.toLowerCase(),
    nombreClave: "SKU",
    schema: filaProductoSchema,
  },
  clientes: {
    titulo: "Cartera de clientes",
    descripcion:
      "Un negocio por fila. Si ya hay un cliente con el mismo nombre se actualiza. Las zonas se crean solas; el vendedor se busca por su correo.",
    archivoPlantilla: "plantilla-clientes.csv",
    maxFilas: 5000,
    columnas: [
      { clave: "nombre_negocio", etiqueta: "Negocio", requerida: true, alias: ["negocio", "cliente", "nombre", "razon_social", "nombre_cliente"], ejemplo: "Pulpería La Esperanza" },
      { clave: "nombre_contacto", etiqueta: "Contacto", requerida: false, alias: ["contacto", "dueno", "propietario", "encargado"], ejemplo: "María Pérez" },
      { clave: "telefono", etiqueta: "Teléfono", requerida: false, alias: ["celular", "tel", "whatsapp"], ejemplo: "9999-1111" },
      { clave: "direccion", etiqueta: "Dirección", requerida: false, alias: ["domicilio", "ubicacion"], ejemplo: "Col. Kennedy, 3a calle" },
      { clave: "zona", etiqueta: "Zona", requerida: false, alias: ["ruta", "sector", "zona_reparto"], ejemplo: "Tegucigalpa Norte" },
      { clave: "tipo_cliente", etiqueta: "Tipo", requerida: false, alias: ["tipo", "canal"], ejemplo: "pulperia", ayuda: TIPOS_CLIENTE.join(", ") },
      { clave: "vendedor_email", etiqueta: "Correo del vendedor", requerida: false, alias: ["vendedor", "correo_vendedor", "email_vendedor"], ejemplo: "ana@miempresa.com" },
      { clave: "notas", etiqueta: "Notas", requerida: false, alias: ["observaciones", "comentarios"], ejemplo: "" },
    ],
    convertir: convertirCliente,
    clave: (f) => f.nombre_negocio.trim().toLowerCase(),
    nombreClave: "nombre del negocio",
    schema: filaClienteSchema,
  },
} as { [T in TipoImportacion]: Definicion<FilaDe<T>> };

/** CSV de ejemplo con los encabezados y una fila, para descargar. */
export function plantillaCsv(tipo: TipoImportacion): string {
  const { columnas } = DEFINICIONES[tipo];
  return [escribirFilaCsv(columnas.map((c) => c.clave)), escribirFilaCsv(columnas.map((c) => c.ejemplo))].join(
    "\r\n",
  );
}

// ---------------------------------------------------------------------------
// Vista previa: del texto del archivo a filas listas y errores
// ---------------------------------------------------------------------------

export type ErrorDeFila = {
  linea: number;
  mensajes: string[];
  /** Lo que traía la fila, por columna, para mostrarla tal cual en la vista previa. */
  valores: Record<string, string>;
};

export type Preparacion<F> = {
  filas: F[];
  errores: ErrorDeFila[];
  columnasFaltantes: string[];
  columnasIgnoradas: string[];
  totalFilas: number;
  /** Error que impide leer el archivo entero (vacío, demasiado grande...). */
  errorGeneral: string | null;
};

/**
 * Para pasar del índice de una fila de datos (desde 0) al número de fila que
 * ve el usuario en Excel: +1 por el encabezado y +1 porque Excel cuenta desde 1.
 */
const FILAS_ANTES_DE_LOS_DATOS = 2;

type MapaDeEncabezados = {
  /** Clave de columna → posición de la celda en cada fila. */
  indice: Map<string, number>;
  /** Encabezados que no corresponden a ninguna columna (o repetidos). */
  ignoradas: string[];
};

/** Empareja cada encabezado del archivo con su columna, por clave o alias. */
function mapearEncabezados(encabezados: string[], columnas: Columna[]): MapaDeEncabezados {
  const indice = new Map<string, number>();
  const ignoradas: string[] = [];
  encabezados.forEach((encabezado, i) => {
    const norm = normalizarEncabezado(encabezado);
    const col = columnas.find((c) => c.clave === norm || c.alias.includes(norm));
    if (col && !indice.has(col.clave)) indice.set(col.clave, i);
    else if (encabezado.trim() !== "") ignoradas.push(encabezado.trim());
  });
  return { indice, ignoradas };
}

/**
 * Convierte cada fila de datos con la definición del tipo. Las que fallan o
 * repiten la clave de una fila anterior pasan a errores, con su número de fila.
 */
function convertirFilasDeDatos<F>(
  datos: string[][],
  indice: Map<string, number>,
  def: Definicion<F>,
): { filas: F[]; errores: ErrorDeFila[] } {
  const filas: F[] = [];
  const errores: ErrorDeFila[] = [];
  const vistas = new Map<string, number>();

  datos.forEach((celdas, i) => {
    const linea = i + FILAS_ANTES_DE_LOS_DATOS;
    const valores: Valores = {};
    for (const [clave, col] of indice) valores[clave] = celdas[col] ?? "";
    const { fila, errores: mensajes } = def.convertir(valores);
    if (!fila) {
      errores.push({ linea, mensajes, valores });
      return;
    }
    const clave = def.clave(fila);
    const anterior = vistas.get(clave);
    if (anterior !== undefined) {
      errores.push({ linea, mensajes: [`Repite el ${def.nombreClave} de la fila ${anterior}`], valores });
      return;
    }
    vistas.set(clave, linea);
    filas.push(fila);
  });

  return { filas, errores };
}

/**
 * Qué es un CSV según sus encabezados: el tipo que tiene todas sus columnas
 * obligatorias y reconoce más columnas. null si no se parece a ninguno o si
 * empata (entonces lo decide la IA).
 */
export function detectarTipoCsv(textoArchivo: string): TipoImportacion | null {
  const encabezados = leerCsv(textoArchivo)[0];
  if (!encabezados) return null;

  const candidatos = (Object.keys(DEFINICIONES) as TipoImportacion[])
    .map((tipo) => {
      const { columnas } = DEFINICIONES[tipo];
      const { indice } = mapearEncabezados(encabezados, columnas);
      const completo = columnas.every((c) => !c.requerida || indice.has(c.clave));
      return { tipo, puntaje: completo ? indice.size : 0 };
    })
    .filter((c) => c.puntaje > 0)
    .sort((a, b) => b.puntaje - a.puntaje);

  if (candidatos.length === 0) return null;
  if (candidatos.length > 1 && candidatos[0].puntaje === candidatos[1].puntaje) return null;
  return candidatos[0].tipo;
}

export function prepararImportacion<T extends TipoImportacion>(
  tipo: T,
  textoArchivo: string,
): Preparacion<FilaDe<T>> {
  const def = DEFINICIONES[tipo] as Definicion<FilaDe<T>>;
  const vacia: Preparacion<FilaDe<T>> = {
    filas: [],
    errores: [],
    columnasFaltantes: [],
    columnasIgnoradas: [],
    totalFilas: 0,
    errorGeneral: null,
  };

  const matriz = leerCsv(textoArchivo);
  if (matriz.length < 2) {
    return { ...vacia, errorGeneral: "El archivo no tiene filas de datos debajo de los encabezados." };
  }

  const { indice, ignoradas } = mapearEncabezados(matriz[0], def.columnas);

  const faltantes = def.columnas.filter((c) => c.requerida && !indice.has(c.clave)).map((c) => c.etiqueta);
  if (faltantes.length > 0) {
    return { ...vacia, columnasFaltantes: faltantes, columnasIgnoradas: ignoradas, totalFilas: matriz.length - 1 };
  }

  const datos = matriz.slice(1);
  if (datos.length > def.maxFilas) {
    return {
      ...vacia,
      totalFilas: datos.length,
      errorGeneral: `El archivo tiene ${datos.length} filas; el máximo por carga es ${def.maxFilas}. Divídelo en varios.`,
    };
  }

  const { filas, errores } = convertirFilasDeDatos(datos, indice, def);

  return {
    filas,
    errores,
    columnasFaltantes: [],
    columnasIgnoradas: ignoradas,
    totalFilas: datos.length,
    errorGeneral: null,
  };
}

/**
 * Validación del lado del servidor: mismas reglas que la vista previa sobre
 * las filas ya convertidas. Devuelve el mensaje de error o las filas limpias.
 */
export function validarFilas<T extends TipoImportacion>(
  tipo: T,
  filas: unknown,
): { ok: true; filas: FilaDe<T>[] } | { ok: false; error: string } {
  const def = DEFINICIONES[tipo] as Definicion<FilaDe<T>>;
  const r = z.array(def.schema).min(1, "No hay filas para importar.").max(def.maxFilas).safeParse(filas);
  if (!r.success) {
    const issue = r.error.issues[0];
    const fila = typeof issue.path[0] === "number" ? ` (fila ${issue.path[0] + FILAS_ANTES_DE_LOS_DATOS})` : "";
    return { ok: false, error: `Datos inválidos${fila}: ${issue.message}` };
  }
  const claves = new Set<string>();
  for (const f of r.data) {
    const k = def.clave(f);
    if (claves.has(k)) return { ok: false, error: `Hay filas repetidas por ${def.nombreClave}.` };
    claves.add(k);
  }
  return { ok: true, filas: r.data };
}
