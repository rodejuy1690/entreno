# Entreno — app personal de entrenamiento

App personal (un solo usuario) para registrar sesiones de gimnasio. MVP funcional.
La spec completa y el modelo de datos están en el doc "Spec app de entrenamiento".
La idea es que el proyecto sea acumulativo: más módulos con el tiempo (progreso, medidas, alimentación…).

## Stack (restricciones duras)

- **Front:** `index.html` (markup) + `css/estilos.css` + módulos JS nativos en `js/`. Alpine.js 3 (+ collapse) como módulo ESM por CDN, supabase-js v2 por CDN. CSS escrito a mano con tokens propios: **sin Tailwind ni daisyUI**.
- **Sin npm, sin build, sin bundler.** No proponer frameworks ni tooling que requiera compilar. Los módulos usan `import` nativo del navegador.
- **Probar local:** `node servidor.js` → http://localhost:5517. Con doble clic (`file://`) los módulos no cargan.
- **Publicar:** repo público `rodejuy1690/entreno`, GitHub Pages desde `main`. **Antes de cada push que cambie CSS o JS: `node versionar.js`** y commitear el `index.html` resultante. Pages cachea 10 min; sin versión nueva el celular mezcla HTML nuevo con JS viejo. Un módulo nuevo en `js/` entra solo al import map la próxima vez que se corre. Los commits usan el email noreply de GitHub (config local del repo).
- **Base de datos y auth:** Supabase (plan Free). Login con email/contraseña, registros cerrados.
- **Hosting:** GitHub Pages (estático). Uso en celular ("Agregar a pantalla de inicio") y en computadora.

## Archivos

- `index.html` — markup por vistas según `view` (`config`, `login`, `home`, `entrenar`, `session`, `history`, `progreso`, `registro`, `rutinas`, `ejercicios`, `ajustes`).
- `css/estilos.css` — tokens (claro/oscuro) y componentes.
- `js/app.js` — punto de entrada: arma `app()` combinando los módulos y arranca Alpine. Falla si dos módulos definen el mismo nombre.
- `js/nucleo.js` — `estado()` inicial + arranque, rutas, carga de datos y utilidades de formato.
- `js/inicio.js`, `js/sesion.js`, `js/historial.js`, `js/rutinas.js`, `js/ejercicios.js` — métodos de cada vista (`export default { … }`).
- `js/superseries.js`, `js/biblioteca.js` — lógica de superseries y de la referencia de técnica.
- `js/progreso.js` — dashboard: trae todas las sesiones (de a 1000), calcula todo en el navegador y arma los gráficos como HTML (SVG solo para las líneas, que se estira; puntos y textos en HTML para que no se deformen). Los cálculos se memorizan fuera del estado reactivo. Fuerza estimada (Epley) solo para `equipo` barra o mancuerna; el resto usa la mejor serie (peso más alto, a igual peso más reps). Sin "kg movidos" global: el tonelaje solo dentro de cada ejercicio (por lado/por brazo ×2). Series por músculo = promedio por semana entrenada, con franja de referencia 10–20. Constancia desde la primera sesión registrada + racha semanal. Récords: históricos, ordenados por fecha (5 visibles + "Ver todos"); "Primera vez" si la marca es de la primera sesión del ejercicio, "Nuevo" si superó una anterior dentro del período. La rodilla 0 es un dato (comparar con `!= null`, nunca truthy) y es obligatoria al guardar si hubo ejercicios con `carga_rodilla`.
- `js/registros.js` — registro diario (comidas, bebidas, eventos), tabla semanal (una fila por día lunes–domingo, lo cargado del tipo elegido en una sola columna ordenado por hora, flechas entre semanas, nunca privados) y bloqueo con PIN de los eventos privados.
- `js/exportar.js` — exports CSV en formato largo armados en el navegador (`openExport(que)` + hoja con rango): `series` (Historial, una fila por serie con `peso_total_kg`), `registros` (comidas/bebidas, nunca privados) y `eventos` (solo con el PIN abierto). Pagina de a 1000; BOM UTF-8.
- `js/util.js` (localStorage, fechas, rutas), `js/arte.js` (íconos y SVG).
- `servidor.js` — servidor local sin dependencias, solo para probar.
- `versionar.js` — pone `?v=<fecha>` en el CSS, en `js/app.js` y, vía import map, en todos los módulos de `js/` (bloque `<!-- versiones:inicio -->` de `index.html`, no editarlo a mano).
- `schema.sql` — tablas, índices, grants, RLS y la función `ultima_vez`. Idempotente (`if not exists`, `drop policy if exists`).
- `seed.sql` — catálogo de ejercicios y rutinas iniciales (Torso A/B, Pierna A/B, Brazos).
- `README.md` — puesta en marcha y funcionamiento.

## Modelo de datos

`ejercicios` → `rutinas` → `rutina_ejercicios` (plantillas con series/reps por defecto)
`sesiones` → `sesion_ejercicios` (con `reemplaza_ejercicio_id` + `motivo_cambio`) → `series` (`reps`, `peso_kg`, `modo_peso`: total/por_lado/por_brazo, `rir`).
Grupos musculares: lista fija `GRUPOS` (`js/util.js`); se eligen con select (alta y ficha del ejercicio), nunca texto libre. La biblioteca se mapea con `GRUPO_DE`. Motivo de cambio: `plan` / `ocupada` / `molestia` / `otro` o null; sin preselección.
`registros`: tabla única en formato largo para el día a día (`fecha`, `hora`, `tipo`: comida/bebida/habito/novedad/medida, `categoria`, `descripcion`, `cantidad`, `unidad`, `valor` 0–10, `privado`, `nota`). Un tipo nuevo no requiere tocar el esquema. Los eventos (`tipo = novedad`) se guardan con `privado = true`.
Rodilla: `sesiones.rodilla_durante` y `rodilla_dia_siguiente` (0–10). Ejercicios marcan `carga_rodilla`.
Superseries: `rutina_ejercicios.superserie` y `sesion_ejercicios.superserie` (letra A–Z o null). Ejercicios contiguos con la misma letra forman el grupo. En el front cada ítem lleva `junto` (unido al siguiente) y las letras se derivan con `letrasSuperserie()` al guardar; nunca se editan a mano. En una superserie el descanso arranca al marcar el último ejercicio del grupo. El último ítem nunca queda con `junto` (`soltarUltimo()`, aplicado en `persistDraft`, `moveIn` y al agregar); para sacar uno del medio usar `sacarDeSuperserie()`. `moveIn()` respeta los grupos: dentro del grupo reordena dejando las uniones por posición; en el borde mueve el grupo entero como bloque.
Técnica: `ejercicios.imagen` (id de la biblioteca libre free-exercise-db, fotos desde GitHub raw, `REF_BASE`) y `ejercicios.video_url` (se abre afuera). La búsqueda traduce palabras comunes del español con `traducirBusqueda()`.

## Convenciones

- Todo en **español**: nombres de tablas, columnas, variables de dominio y textos de UI (voseo rioplatense).
- **Seguridad:** cada tabla tiene `user_id default auth.uid()` + RLS `solo_propios`. Toda tabla nueva DEBE seguir el mismo patrón (columna, grant a `authenticated`, policy). Nunca usar la clave `service_role` en el front.
- `localStorage`: `entreno.cfg` (URL + clave pública de Supabase), `entreno.draft` (sesión en curso), `entreno.modo` (claro/oscuro), `entreno.pin` (huella del PIN del registro privado).
- La sesión en curso vive en `entreno.draft` y solo sube a Supabase al tocar "Terminar y guardar". Solo se guardan las series marcadas como hechas. Para cerrar la sesión usar `closeDraft()`.
- **Editar una sesión guardada:** `editSession()` (botón en Historial) la abre en la pantalla de sesión como borrador con `draft.edita = <id>` y `retro` siempre en true. Al guardar se inserta la versión nueva y recién después se borra la vieja (cascada): si falla el borrado queda duplicada, nunca perdida. "Última vez" excluye la sesión editada (`p_excluir_sesion`). Los ítems traídos llevan `guardado: true` para que "Última vez" no les cambie el modo de peso.
- **Valores precargados:** cada serie lleva `pr` (reps sin tocar) y `pp` (peso de "Última vez" sin tocar); se ven claros y en cursiva (`.input.pre`) incluso marcados. `cascade()` los apaga en la serie tipeada y en las que recibe el valor. No se guardan en la base.
- **Privacidad del registro:** registrar nunca pide PIN. Las filas `privado = true` solo se consultan después de desbloquear con el PIN (`privPin`) y se borran de memoria al cambiar de vista, al pasar la app a segundo plano o al cerrar sesión (`privBloquear`). El PIN es por dispositivo: huella SHA-256 con sal en `entreno.pin` (nunca el PIN en claro); tras 5 fallos u olvido se recrea confirmando la contraseña de la cuenta. Es un bloqueo de pantalla, no cifrado: lo que protege los datos en la base es login + RLS. Nada privado debe aparecer en inicio, historial, progreso ni exports por defecto. En la UI los eventos son discretos: el formulario solo tiene intensidad + texto y un botón "Ver" que abre la hoja con PIN; sin candados ni textos explicativos.
- **Cascada de series:** al tipear reps o peso en una serie, `cascade()` copia el valor a las siguientes que tenían el mismo valor previo (o vacías); corta en la primera distinta, saltea las marcadas y nunca toca las anteriores.
- **Cargas atrasadas:** en Entrenar se elige Hoy / Ayer / otra fecha (nunca futura); en la sesión la fecha se puede cambiar. `draft.retro` se fija al empezar o al cambiar la fecha, no comparando con hoy (una sesión que cruza la medianoche conserva el cronómetro). Con `retro` no hay cronómetro ni descanso. "Última vez" no filtra por fecha: al cargar un día anterior puede precargar pesos de una sesión posterior.
- **Navegación con hash:** cada vista tiene su dirección (`#/inicio`, `#/historial`, `#/rutinas/<id>`…), definida en `ROUTES`. Navegar siempre con `go(vista, sub?)`, nunca asignando `view` a mano (salvo `config` y `login`, que no tienen ruta). `applyRoute()` lee la URL; así funcionan el botón Atrás, recargar y los accesos directos.
- **Confirmaciones:** nunca `confirm()` del navegador. Usar `await this.ask({ titulo, texto, ok, cancelar })`, que muestra el diálogo propio y devuelve true/false.
- **Gotcha de Alpine:** al salir de un `x-if`, sus expresiones siguen vivas un instante. Un bloque que lee un objeto que después se pone en `null` (como `draft` o `editRutina`) tiene que guardarse una referencia propia: `x-data="{ d: draft }"` y usar `d.` adentro.
- Funciones de base de datos: `security invoker` para que respeten RLS.
- Cambios de esquema: agregarlos a `schema.sql` de forma idempotente (re-ejecutable).
- **Módulos nuevos:** crear `js/<modulo>.js` con `export default { …métodos }` y sumarlo a `partes` en `js/app.js`; su estado inicial va en `estado()` de `nucleo.js`. En el inicio figuran en el array `modules`: los pendientes tienen `pronto: true`; para implementar uno, sacarle el flag, sumar su vista en `index.html` y, si corresponde, su entrada en `navItems`.

## Estética

Basada en un MD de referencia (no usar el nombre de su marca en la app).

- **Escenario oscuro (carbón `#181a1d`)** para lo que se hace: login, hero del inicio, encabezado y cierre de la sesión, barras de navegación. **Lienzo claro (`#f7f7f7`)** con tarjetas blancas para lo que se consulta.
- **Un solo acento cromático: rojo `#df1c2f`**, reservado para acciones principales. Verde y ámbar solo para la escala de rodilla.
- Sin sombras: la profundidad la dan las superficies y bordes finos (`#e4e6e7`).
- Fuente Inter. Títulos grandes en peso 300; nada de negrita en títulos.
- Radios: tarjetas 24px, botones 28px, inputs y botones cuadrados 6px.
- Ilustraciones de los módulos: SVG de línea (trazo 1.5) inline, blanco sobre carbón con un detalle rojo. Sin fotos.
- Responsive: celular con barra superior + barra inferior; desde 1024px, barra lateral oscura y sesión en dos columnas.
- Modo oscuro vía `data-mode="dark"` en `<html>`, redefiniendo los tokens.
