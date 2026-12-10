/**
 * Ilustración genérica para productos sin foto: un ícono y un color según
 * de qué es el producto (por nombre y categoría). Así el catálogo no muestra
 * huecos en blanco y no se guarda nada en la base: si el producto recibe una
 * foto real, esa gana.
 *
 * Puro (sin React) para poder probarlo; el componente traduce `icono` a un
 * ícono de lucide.
 */

export type IconoIlustracion =
  | "cemento" | "piedra" | "ladrillo" | "acero" | "tuberia" | "electrico" | "luz"
  | "pintura" | "herramienta" | "tornilleria" | "techo" | "madera" | "limpieza"
  | "carne" | "pollo" | "pescado" | "lacteo" | "huevo" | "grano" | "pan" | "fruta"
  | "verdura" | "bebida" | "cafe" | "licor" | "dulce" | "congelado" | "farmacia"
  | "bebe" | "mascota" | "jardin" | "ropa" | "papeleria" | "auto" | "generico";

export type Tono = "azul" | "ambar" | "verde" | "rojo" | "violeta" | "cian" | "gris" | "naranja" | "rosa";

export type Ilustracion = { icono: IconoIlustracion; tono: Tono };

type Regla = { icono: IconoIlustracion; tono: Tono; palabras: string[] };

/** Va primero: "aceite de motor" es de auto aunque "aceite" esté en abarrotes. */
const AUTO: Regla = {
  icono: "auto",
  tono: "gris",
  palabras: ["aceite de motor", "lubricante", "filtro de", "repuesto", "bujia", "refrigerante", "gasolina", "diesel"],
};

/** Reglas en orden: la primera que coincide gana. Palabras sin tildes ni mayúsculas. */
const REGLAS: Regla[] = [
  AUTO,
  { icono: "pintura", tono: "violeta", palabras: ["pintura", "latex", "esmalte", "anticorrosivo", "sellador", "barniz", "thinner", "brocha", "rodillo", "laca"] },
  { icono: "cemento", tono: "gris", palabras: ["cemento", "cal hidratada", "mortero", "concreto premezclado", "pegablock", "repello", "yeso", "estuco"] },
  { icono: "piedra", tono: "ambar", palabras: ["arena", "grava", "piedra", "agregado", "balasto", "selecto"] },
  { icono: "ladrillo", tono: "naranja", palabras: ["bloque", "ladrillo", "adoquin", "teja", "ceramica", "piso", "azulejo", "porcelanato"] },
  { icono: "acero", tono: "gris", palabras: ["varilla", "alambre", "malla", "hierro", "acero", "perfil", "angular", "platina", "viga"] },
  { icono: "tuberia", tono: "cian", palabras: ["tubo", "tuberia", "pvc", "codo", "tee", "llave de paso", "valvula", "plomeria", "grifo", "lavamanos", "inodoro", "sanitario", "ducha", "tanque"] },
  { icono: "luz", tono: "ambar", palabras: ["foco", "bombillo", "lampara", "led", "reflector", "luminaria"] },
  { icono: "electrico", tono: "ambar", palabras: ["cable", "breaker", "tomacorriente", "interruptor", "electric", "thhn", "caja rectangular", "extension", "enchufe", "bateria", "pila"] },
  { icono: "techo", tono: "azul", palabras: ["lamina", "zinc", "techo", "canal", "cumbrera", "aluzinc"] },
  { icono: "tornilleria", tono: "gris", palabras: ["clavo", "tornillo", "perno", "tuerca", "arandela", "remache", "grapa", "bisagra", "candado", "cerradura", "chapa"] },
  { icono: "herramienta", tono: "rojo", palabras: ["martillo", "pala", "carretilla", "nivel", "llave", "alicate", "destornillador", "taladro", "sierra", "serrucho", "cinta metrica", "herramienta", "pico", "machete", "broca", "disco"] },
  { icono: "madera", tono: "naranja", palabras: ["madera", "tabla", "plywood", "triplay", "costanera", "puerta", "mdf"] },
  { icono: "jardin", tono: "verde", palabras: ["manguera", "fertilizante", "abono", "semilla", "maceta", "jardin", "insecticida", "herbicida"] },
  { icono: "limpieza", tono: "cian", palabras: ["detergente", "jabon", "cloro", "desinfectante", "limpiador", "escoba", "trapeador", "suavizante", "papel higienico", "servilleta", "lejia", "shampoo", "champu"] },
  { icono: "pollo", tono: "naranja", palabras: ["pollo", "pechuga", "muslo", "alitas", "pavo", "gallina"] },
  { icono: "carne", tono: "rojo", palabras: ["carne", "res", "costilla", "brisket", "lomo", "bistec", "molida", "cerdo", "chuleta", "jamon", "tocino", "chorizo", "salchicha", "embutido", "mortadela", "salami", "ribeye", "tomahawk", "picanha", "arrachera", "filete"] },
  { icono: "pescado", tono: "cian", palabras: ["pescado", "camaron", "tilapia", "atun", "salmon", "marisco", "langosta", "pulpo", "calamar"] },
  { icono: "lacteo", tono: "azul", palabras: ["leche", "queso", "mantequilla", "crema", "yogur", "quesillo", "cuajada", "lacteo"] },
  { icono: "huevo", tono: "ambar", palabras: ["huevo"] },
  { icono: "congelado", tono: "cian", palabras: ["helado", "congelad", "hielo", "paleta"] },
  { icono: "cafe", tono: "naranja", palabras: ["cafe", "te", "cacao"] },
  { icono: "licor", tono: "violeta", palabras: ["cerveza", "vino", "ron", "whisky", "vodka", "tequila", "aguardiente", "licor", "guaro"] },
  { icono: "bebida", tono: "azul", palabras: ["agua", "refresco", "gaseosa", "soda", "jugo", "bebida", "energizante", "nectar"] },
  { icono: "pan", tono: "ambar", palabras: ["pan", "tortilla", "galleta", "harina", "pastel", "reposteria", "bollo", "baguette"] },
  { icono: "dulce", tono: "rosa", palabras: ["dulce", "caramelo", "chocolate", "chicle", "golosina", "confite", "azucar", "miel", "mermelada"] },
  { icono: "grano", tono: "ambar", palabras: ["arroz", "frijol", "maiz", "avena", "lenteja", "pasta", "espagueti", "cereal", "grano", "trigo", "sal", "aceite", "manteca", "consome", "salsa", "sopa", "enlatad", "lata"] },
  { icono: "fruta", tono: "rosa", palabras: ["manzana", "banano", "platano", "naranja", "limon", "pina", "mango", "uva", "fresa", "sandia", "melon", "papaya", "fruta", "aguacate"] },
  { icono: "verdura", tono: "verde", palabras: ["tomate", "cebolla", "papa", "zanahoria", "chile", "lechuga", "repollo", "pepino", "verdura", "legumbre", "ajo", "cilantro", "yuca", "brocoli"] },
  { icono: "farmacia", tono: "verde", palabras: ["pastilla", "tableta", "jarabe", "medicamento", "farmacia", "vitamina", "acetaminofen", "ibuprofeno", "alcohol", "curita", "gasa", "jeringa"] },
  { icono: "bebe", tono: "rosa", palabras: ["panal", "bebe", "toallita humeda", "biberon", "formula infantil"] },
  { icono: "mascota", tono: "naranja", palabras: ["perro", "gato", "mascota", "concentrado", "croqueta"] },
  { icono: "ropa", tono: "violeta", palabras: ["camisa", "pantalon", "uniforme", "guante", "bota", "zapato", "gorra", "chaleco", "casco"] },
  { icono: "papeleria", tono: "azul", palabras: ["cuaderno", "lapiz", "lapicero", "boligrafo", "papel bond", "resma", "folder", "marcador", "borrador"] },
];

const GENERICO: Ilustracion = { icono: "generico", tono: "azul" };

function normalizar(texto: string): string {
  const limpio = texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  return limpio === "" ? "" : ` ${limpio} `;
}

function coincide(texto: string, palabra: string): boolean {
  // Las palabras cortas (res, ron, te, sal, pan) van sueltas para no
  // encontrarse dentro de otras ("ron" en "rondana", "res" en "fresa").
  if (palabra.length <= 4) {
    return [palabra, `${palabra}s`, `${palabra}es`].some((forma) => texto.includes(` ${forma} `));
  }
  // Las largas, desde el inicio de una palabra ("congelad" → congelados),
  // pero no en medio ("angular" no está en "rectangular").
  return texto.includes(` ${palabra}`);
}

function buscar(texto: string): Ilustracion | null {
  const regla = REGLAS.find((r) => r.palabras.some((p) => coincide(texto, p)));
  return regla ? { icono: regla.icono, tono: regla.tono } : null;
}

/** Busca primero por el nombre y, si no dice nada, por la categoría. */
export function ilustracionDeProducto(nombre: string, categoria?: string | null): Ilustracion {
  for (const fuente of [nombre, categoria ?? ""]) {
    const texto = normalizar(fuente);
    if (texto === "") continue;
    const hallada = buscar(texto);
    if (hallada) return hallada;
  }
  return GENERICO;
}
