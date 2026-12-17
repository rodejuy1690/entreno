# Entreno — app personal de entrenamiento (MVP)

Front estático (`index.html` + `css/` + módulos JS nativos en `js/`; Alpine.js y supabase-js por CDN, sin npm ni build) y base de datos en Supabase. Publicada en https://rodejuy1690.github.io/entreno/.

## Puesta en marcha

1. **Crear el proyecto** en [supabase.com](https://supabase.com) (plan Free).
2. **Esquema:** Supabase › SQL Editor › New query › pegar `schema.sql` › Run.
3. **Usuario:** Authentication › Users › Add user › Create new user (email y contraseña, con *Auto Confirm User* tildado).
4. **Cerrar registros:** Authentication › Sign In / Providers › desactivar *Allow new users to sign up*.
5. **Datos iniciales:** SQL Editor › pegar `seed.sql` › Run (crea el catálogo y las rutinas Torso A, Torso B, Pierna A, Pierna B y Brazos).
6. **Probar local:** `node servidor.js` y abrir http://localhost:5517 (con doble clic en `index.html` los módulos no cargan). La primera vez pide la *Project URL* y la clave pública (Project Settings › API). Se guardan solo en ese navegador.
7. **Publicar gratis:** correr `node versionar.js` (evita que el navegador mezcle archivos viejos y nuevos) y subir la carpeta a un repo de GitHub y activar GitHub Pages (Settings › Pages › Deploy from branch), o arrastrarla a Netlify Drop. En el celular, "Agregar a pantalla de inicio".

## Seguridad

- La clave del front es pública por diseño; la protección está en **RLS**: cada tabla solo deja leer y escribir filas con `user_id = auth.uid()`.
- Nunca pongas la clave `service_role` en el front.

## Cómo funciona una sesión

- Elegís una rutina; se copian sus ejercicios con las series y repeticiones por defecto.
- Cada ejercicio muestra la **última vez** y precarga esos pesos.
- Podés cambiar un ejercicio (motivo: ocupada, molestia, otro), agregar o quitar ejercicios y series.
- Marcás con ✓ cada serie hecha. Solo se guardan las series marcadas.
- La sesión en curso se guarda en el teléfono mientras entrenás: si se corta la señal o se cierra la página, no se pierde. Se sube a Supabase al tocar **Terminar y guardar**.
- Al día siguiente, Inicio te pregunta cómo amaneció la rodilla.
