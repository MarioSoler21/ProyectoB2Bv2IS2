/** Deja las rutas de coverage/lcov.info con "/" (en Windows Node escribe "\"). */
import { readFileSync, writeFileSync } from "node:fs";

const archivo = "coverage/lcov.info";
const texto = readFileSync(archivo, "utf8");
writeFileSync(archivo, texto.replace(/^SF:.*$/gm, (linea) => linea.replaceAll("\\", "/")));
