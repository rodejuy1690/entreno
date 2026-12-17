# Entreno — app personal de entrenamiento

App personal (un solo usuario) para registrar sesiones de gimnasio. MVP funcional.
La spec completa y el modelo de datos están en el doc "Spec app de entrenamiento".

## Stack (restricciones duras)

- **Front:** un solo `index.html` con Alpine.js 3 + Tailwind (Play CDN) + daisyUI 4 + supabase-js v2, **todo por CDN**.
- **Sin npm, sin build, sin bundler.** No proponer frameworks ni tooling que requiera compilar.
- **Base de datos y auth:** Supabase (plan Free). Login con email/contraseña, registros cerrados.
- **Hosting:** GitHub Pages (estático). Uso principal: celular, "Agregar a pantalla de inicio".

## Archivos

- `index.html` — toda la app: markup con vistas por `view` (`config`, `login`, `home`, `session`, `history`, `rutinas`, `ejercicios`, `ajustes`) y la función `app()` de Alpine al final.
- `schema.sql` — tablas, índices, grants, RLS y la función `ultima_vez`. Idempotente (`if not exists`, `drop policy if exists`).
- `seed.sql` — catálogo de ejercicios y rutinas iniciales (Torso A/B, Pierna A/B, Brazos).
- `README.md` — puesta en marcha y funcionamiento.

## Modelo de datos

`ejercicios` → `rutinas` → `rutina_ejercicios` (plantillas con series/reps por defecto)
`sesiones` → `sesion_ejercicios` (con `reemplaza_ejercicio_id` + `motivo_cambio`) → `series` (`reps`, `peso_kg`, `modo_peso`: total/por_lado/por_brazo, `rir`).
Rodilla: `sesiones.rodilla_durante` y `rodilla_dia_siguiente` (0–10). Ejercicios marcan `carga_rodilla`.

## Convenciones

- Todo en **español**: nombres de tablas, columnas, variables de dominio y textos de UI (voseo rioplatense).
- **Seguridad:** cada tabla tiene `user_id default auth.uid()` + RLS `solo_propios`. Toda tabla nueva DEBE seguir el mismo patrón (columna, grant a `authenticated`, policy). Nunca usar la clave `service_role` en el front.
- La config de Supabase (URL + clave pública) vive en `localStorage` (`entreno.cfg`), no en el código.
- La sesión en curso se guarda en `localStorage` (`entreno.draft`) y solo sube a Supabase al tocar "Terminar y guardar". Solo se guardan las series marcadas como hechas.
- Funciones de base de datos: `security invoker` para que respeten RLS.
- Cambios de esquema: agregarlos a `schema.sql` de forma idempotente (re-ejecutable).
