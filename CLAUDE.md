# Entreno — app personal de entrenamiento

App personal (un solo usuario) para registrar sesiones de gimnasio. MVP funcional.
La spec completa y el modelo de datos están en el doc "Spec app de entrenamiento".
La idea es que el proyecto sea acumulativo: más módulos con el tiempo (progreso, medidas, alimentación…).

## Stack (restricciones duras)

- **Front:** un solo `index.html` con Alpine.js 3 (+ plugin collapse) y supabase-js v2 por CDN. CSS escrito a mano con tokens propios: **sin Tailwind ni daisyUI**.
- **Sin npm, sin build, sin bundler.** No proponer frameworks ni tooling que requiera compilar. Si el archivo crece, partir en módulos JS con `import` nativo del navegador.
- **Base de datos y auth:** Supabase (plan Free). Login con email/contraseña, registros cerrados.
- **Hosting:** GitHub Pages (estático). Uso en celular ("Agregar a pantalla de inicio") y en computadora.

## Archivos

- `index.html` — toda la app: CSS (tokens + componentes), markup por vistas según `view` (`config`, `login`, `home`, `entrenar`, `session`, `history`, `rutinas`, `ejercicios`, `ajustes`) y la función `app()` de Alpine al final.
- `schema.sql` — tablas, índices, grants, RLS y la función `ultima_vez`. Idempotente (`if not exists`, `drop policy if exists`).
- `seed.sql` — catálogo de ejercicios y rutinas iniciales (Torso A/B, Pierna A/B, Brazos).
- `README.md` — puesta en marcha y funcionamiento.

## Modelo de datos

`ejercicios` → `rutinas` → `rutina_ejercicios` (plantillas con series/reps por defecto)
`sesiones` → `sesion_ejercicios` (con `reemplaza_ejercicio_id` + `motivo_cambio`) → `series` (`reps`, `peso_kg`, `modo_peso`: total/por_lado/por_brazo, `rir`).
Rodilla: `sesiones.rodilla_durante` y `rodilla_dia_siguiente` (0–10). Ejercicios marcan `carga_rodilla`.
Superseries: `rutina_ejercicios.superserie` y `sesion_ejercicios.superserie` (letra A–Z o null). Ejercicios contiguos con la misma letra forman el grupo. En el front cada ítem lleva `junto` (unido al siguiente) y las letras se derivan con `letrasSuperserie()` al guardar; nunca se editan a mano. En una superserie el descanso arranca al marcar el último ejercicio del grupo. El último ítem nunca queda con `junto` (`soltarUltimo()`, aplicado en `persistDraft`, `moveIn` y al agregar); para sacar uno del medio usar `sacarDeSuperserie()`. `moveIn()` respeta los grupos: dentro del grupo reordena dejando las uniones por posición; en el borde mueve el grupo entero como bloque.
Técnica: `ejercicios.imagen` (id de la biblioteca libre free-exercise-db, fotos desde GitHub raw, `REF_BASE`) y `ejercicios.video_url` (se abre afuera). La búsqueda traduce palabras comunes del español con `traducirBusqueda()`.

## Convenciones

- Todo en **español**: nombres de tablas, columnas, variables de dominio y textos de UI (voseo rioplatense).
- **Seguridad:** cada tabla tiene `user_id default auth.uid()` + RLS `solo_propios`. Toda tabla nueva DEBE seguir el mismo patrón (columna, grant a `authenticated`, policy). Nunca usar la clave `service_role` en el front.
- `localStorage`: `entreno.cfg` (URL + clave pública de Supabase), `entreno.draft` (sesión en curso), `entreno.modo` (claro/oscuro).
- La sesión en curso vive en `entreno.draft` y solo sube a Supabase al tocar "Terminar y guardar". Solo se guardan las series marcadas como hechas. Para cerrar la sesión usar `closeDraft()`.
- **Cascada de series:** al tipear reps o peso en una serie, `cascade()` copia el valor a las siguientes que tenían el mismo valor previo (o vacías); corta en la primera distinta, saltea las marcadas y nunca toca las anteriores.
- **Cargas atrasadas:** en Entrenar se elige Hoy / Ayer / otra fecha (nunca futura); en la sesión la fecha se puede cambiar. `draft.retro` se fija al empezar o al cambiar la fecha, no comparando con hoy (una sesión que cruza la medianoche conserva el cronómetro). Con `retro` no hay cronómetro ni descanso. "Última vez" no filtra por fecha: al cargar un día anterior puede precargar pesos de una sesión posterior.
- **Navegación con hash:** cada vista tiene su dirección (`#/inicio`, `#/historial`, `#/rutinas/<id>`…), definida en `ROUTES`. Navegar siempre con `go(vista, sub?)`, nunca asignando `view` a mano (salvo `config` y `login`, que no tienen ruta). `applyRoute()` lee la URL; así funcionan el botón Atrás, recargar y los accesos directos.
- **Confirmaciones:** nunca `confirm()` del navegador. Usar `await this.ask({ titulo, texto, ok, cancelar })`, que muestra el diálogo propio y devuelve true/false.
- **Gotcha de Alpine:** al salir de un `x-if`, sus expresiones siguen vivas un instante. Un bloque que lee un objeto que después se pone en `null` (como `draft` o `editRutina`) tiene que guardarse una referencia propia: `x-data="{ d: draft }"` y usar `d.` adentro.
- Funciones de base de datos: `security invoker` para que respeten RLS.
- Cambios de esquema: agregarlos a `schema.sql` de forma idempotente (re-ejecutable).
- **Módulos nuevos:** están en el array `modules` de `app()`. Los pendientes tienen `pronto: true`; para implementar uno, sacarle el flag, sumar su vista y, si corresponde, su entrada en `navItems`.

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
