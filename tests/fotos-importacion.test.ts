import assert from "node:assert/strict";
import { test } from "node:test";

import { idsDeFotos, ponerUrlsDeFotos } from "../lib/importacion/fotos";
import { prepararImportacion } from "../lib/importacion/tipos";

const csv = [
  "sku,nombre,precio,imagen_url",
  "A,Arroz,10,img-1",
  "B,Frijol,20,img-1",
  "C,Aceite,30,img-2",
  "D,Café,40,https://cdn.ejemplo.com/cafe.webp",
  'E,"Jabón, barra",50,',
].join("\r\n");

test("idsDeFotos: los ids que hay que subir, sin repetir y sin los enlaces", () => {
  assert.deepEqual([...idsDeFotos(csv)], ["img-1", "img-2"]);
  assert.deepEqual([...idsDeFotos("sku,nombre\r\nA,Arroz")], []);
});

test("ponerUrlsDeFotos: cambia cada id por su URL; si la foto no se subió, queda vacía", () => {
  const url = "https://x.supabase.co/storage/v1/object/public/productos/tenant-1/a.webp";
  const r = ponerUrlsDeFotos(csv, new Map([["img-1", url]]));
  const prep = prepararImportacion("productos", r);

  assert.deepEqual(prep.errores, []);
  assert.deepEqual(
    prep.filas.map((f) => [f.sku, f.imagen_url]),
    [
      ["A", url],
      ["B", url],
      ["C", null],
      ["D", "https://cdn.ejemplo.com/cafe.webp"],
      ["E", null],
    ],
  );
  assert.equal(prep.filas[4].nombre, "Jabón, barra");
});

test("una foto que no es https no pasa la validación", () => {
  const prep = prepararImportacion("productos", "sku,nombre,precio,foto\r\nA,Arroz,10,http://inseguro.com/a.jpg");
  assert.equal(prep.filas.length, 0);
  assert.match(prep.errores[0].mensajes.join(" "), /https/);
});
