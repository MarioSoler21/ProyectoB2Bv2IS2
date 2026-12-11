# Reflexión final

> **Borrador.** Estructura y hechos del proyecto armados con ayuda de la IA.
> Antes de entregarla, reescribila con tus palabras y completá lo marcado con
> ✍️. La reflexión tiene que ser tuya (principio 12).

## 1. Qué construí y para quién

Pedidly es un sistema de pedidos B2B para distribuidoras. Reemplaza los
pedidos por WhatsApp y papel por un link personal para cada cliente, una
cartera por vendedor, un tablero de despacho y un inventario que se descuenta
solo. Está en producción en https://www.pedidly.app.

✍️ *Contá en dos o tres frases cómo conociste el problema de la distribuidora
y qué te dijeron cuando lo vieron funcionando.*

## 2. Lo que más aprendí, módulo por módulo

- **Clean Code (M1).** Separar `prepararImportacion` en funciones con nombre
  (`1a8d20d`) me mostró que una función larga no se puede probar por partes.
- **Git (M2).** Trabajar con ramas y PR hizo que cada cambio fuera
  revisable y reversible. El error que cometí fue hacer algunos commits
  directo a `main` al principio. Lo corregí activando la protección de la
  rama.
- **SOLID (M3).** Inyectar el repositorio en `crearPedido` permitió probar la
  regla de negocio sin base de datos, con un repositorio en memoria.
- **Tests (M4).** Cada error que encontré con datos reales ("4.500" leído como
  4,5) quedó con un test para que no vuelva. Llegué a 125 tests y 94,9 % de
  cobertura.
- **Arquitectura (M6-M7).** Empezar como monolito modular y sacar solo la
  lectura con IA a un microservicio cuando dolió fue más simple que diseñar
  microservicios desde el principio.
- **DevOps (M8).** El pipeline y SonarCloud encontraron problemas (8
  vulnerabilidades) que yo no había visto.
- **IA (M9).** ✍️ *Tu conclusión sobre trabajar con un agente de IA.*

## 3. Dónde la IA ayudó y dónde se equivocó

La IA aceleró el código repetitivo, los tests y la documentación. También
propuso soluciones que funcionaban en el caso feliz y fallaban con datos
reales:

- Leía `"4.500"` como 4,5 porque generalizó el formato de EE. UU. (`e467aff`).
- En la búsqueda, una coincidencia por categoría pesaba igual que una por
  nombre: "cemnto" mostraba primero Arena y Cal (`10cd9f2`).
- Aceptaba abreviaturas repartidas entre palabras: "arena" traía "COSTILLA
  BRISKET INDIANA" (`550576b`).
- En el microservicio armaba una URL con datos del cliente (riesgo de SSRF).

En todos los casos la corrección vino de probar con datos reales y de leer el
diff antes de aceptarlo. La lección: **la IA propone, el ingeniero dispone**.

## 4. Qué haría distinto

- Activar la protección de `main` desde el primer día.
- Escribir el README y los ADRs al principio y no al final.
- Commits más chicos y repartidos: hubo días con más de 25 commits.
- Mencionar en el mensaje del commit cuando corrijo algo que propuso la IA.
- ✍️ *Algo más que cambiarías.*

## 5. Qué sigue

Probar con un ERP real, activar el envío de SMS con Twilio, agregar un test E2E
del flujo de pedido y los índices pendientes para que el sistema siga rápido
cuando crezcan los datos.
