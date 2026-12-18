-- =====================================================================
-- App de entrenamiento - Esquema para Supabase (PostgreSQL)
-- Ejecutar en: Supabase > SQL Editor > New query > Run
-- Paso 1: este archivo completo (tablas, seguridad y funciones).
-- Paso 2: crear tu usuario en Authentication > Users > Add user.
-- Paso 3: ejecutar seed.sql (catálogo de ejercicios y rutinas).
-- =====================================================================

-- ---------------------------------------------------------------------
-- Catálogo de ejercicios
-- ---------------------------------------------------------------------
create table if not exists public.ejercicios (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nombre          text not null,
  grupo_muscular  text,
  equipo          text check (equipo in ('maquina','barra','mancuerna','polea','peso_corporal','otro')),
  carga_rodilla   boolean not null default false,
  activo          boolean not null default true,
  notas           text,
  created_at      timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Rutinas plantilla (Torso A, Torso B, Pierna A, ...)
-- ---------------------------------------------------------------------
create table if not exists public.rutinas (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nombre      text not null,
  tipo        text check (tipo in ('torso','pierna','brazos','otro')),
  orden       int not null default 0,
  activa      boolean not null default true,
  created_at  timestamptz not null default now()
);

-- Ejercicios de cada plantilla, con series y repeticiones por defecto
create table if not exists public.rutina_ejercicios (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users(id) on delete cascade,
  rutina_id       uuid not null references public.rutinas(id) on delete cascade,
  ejercicio_id    uuid not null references public.ejercicios(id) on delete restrict,
  orden           int not null default 0,
  series_default  int not null default 4 check (series_default between 1 and 20),
  reps_default    int not null default 10 check (reps_default between 1 and 100),
  notas           text
);

-- ---------------------------------------------------------------------
-- Sesiones: lo que realmente pasó cada día
-- ---------------------------------------------------------------------
create table if not exists public.sesiones (
  id                     uuid primary key default gen_random_uuid(),
  user_id                uuid not null default auth.uid() references auth.users(id) on delete cascade,
  fecha                  date not null default current_date,
  rutina_id              uuid references public.rutinas(id) on delete set null,
  rodilla_durante        smallint check (rodilla_durante between 0 and 10),
  rodilla_dia_siguiente  smallint check (rodilla_dia_siguiente between 0 and 10),
  notas                  text,
  created_at             timestamptz not null default now()
);

create table if not exists public.sesion_ejercicios (
  id                      uuid primary key default gen_random_uuid(),
  user_id                 uuid not null default auth.uid() references auth.users(id) on delete cascade,
  sesion_id               uuid not null references public.sesiones(id) on delete cascade,
  ejercicio_id            uuid not null references public.ejercicios(id) on delete restrict,
  orden                   int not null default 0,
  reemplaza_ejercicio_id  uuid references public.ejercicios(id) on delete set null,
  motivo_cambio           text check (motivo_cambio in ('plan','ocupada','molestia','otro')),
  notas                   text
);

create table if not exists public.series (
  id                   uuid primary key default gen_random_uuid(),
  user_id              uuid not null default auth.uid() references auth.users(id) on delete cascade,
  sesion_ejercicio_id  uuid not null references public.sesion_ejercicios(id) on delete cascade,
  numero               int not null,
  reps                 int check (reps >= 0),
  peso_kg              numeric(6,2) check (peso_kg >= 0),
  modo_peso            text not null default 'total' check (modo_peso in ('total','por_lado','por_brazo')),
  rir                  smallint check (rir between 0 and 10),
  nota                 text
);

-- ---------------------------------------------------------------------
-- Superseries: ejercicios contiguos con la misma letra (A, B…) se hacen
-- alternados, sin descanso entre ellos. null = ejercicio suelto.
-- Se puede ejecutar sobre una base existente: no toca los datos.
-- ---------------------------------------------------------------------
alter table public.rutina_ejercicios add column if not exists superserie text check (superserie ~ '^[A-Z]$');
alter table public.sesion_ejercicios add column if not exists superserie text check (superserie ~ '^[A-Z]$');

-- ---------------------------------------------------------------------
-- Referencia de técnica por ejercicio:
--   imagen    = id de la biblioteca libre free-exercise-db (github.com/yuhonas/free-exercise-db)
--   video_url = link a un video (YouTube u otro), se abre afuera de la app
-- ---------------------------------------------------------------------
alter table public.ejercicios add column if not exists imagen text;
alter table public.ejercicios add column if not exists video_url text check (video_url ~ '^https?://');

-- ---------------------------------------------------------------------
-- Índices
-- ---------------------------------------------------------------------
create index if not exists idx_rutina_ejercicios_rutina on public.rutina_ejercicios (rutina_id);
create index if not exists idx_sesiones_fecha on public.sesiones (user_id, fecha desc);
create index if not exists idx_sesion_ejercicios_sesion on public.sesion_ejercicios (sesion_id);
create index if not exists idx_sesion_ejercicios_ejercicio on public.sesion_ejercicios (ejercicio_id);
create index if not exists idx_series_sesion_ejercicio on public.series (sesion_ejercicio_id);

-- ---------------------------------------------------------------------
-- Acceso a la API: solo usuarios logueados (rol authenticated).
-- Necesario si el proyecto se creó sin "Grant API access to new tables
-- automatically". El rol anon (sin login) no recibe ningún permiso.
-- ---------------------------------------------------------------------
revoke all on public.ejercicios, public.rutinas, public.rutina_ejercicios,
              public.sesiones, public.sesion_ejercicios, public.series from anon;
grant select, insert, update, delete on public.ejercicios, public.rutinas, public.rutina_ejercicios,
              public.sesiones, public.sesion_ejercicios, public.series to authenticated;

-- ---------------------------------------------------------------------
-- Seguridad: Row Level Security en todas las tablas.
-- Cada usuario solo ve y modifica sus propias filas.
-- ---------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array['ejercicios','rutinas','rutina_ejercicios','sesiones','sesion_ejercicios','series']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "solo_propios" on public.%I', t);
    execute format(
      'create policy "solo_propios" on public.%I for all to authenticated
         using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- Última vez: series de la sesión más reciente con un ejercicio.
-- Es SECURITY INVOKER, así que respeta las políticas de arriba.
-- ---------------------------------------------------------------------
create or replace function public.ultima_vez(p_ejercicio uuid, p_excluir_sesion uuid default null)
returns table (fecha date, numero int, reps int, peso_kg numeric, modo_peso text, rir smallint)
language sql
stable
security invoker
set search_path = public
as $$
  with ult as (
    select se.id, s.fecha
    from public.sesion_ejercicios se
    join public.sesiones s on s.id = se.sesion_id
    where se.ejercicio_id = p_ejercicio
      and (p_excluir_sesion is null or se.sesion_id <> p_excluir_sesion)
      and exists (select 1 from public.series sr where sr.sesion_ejercicio_id = se.id)
    order by s.fecha desc, s.created_at desc
    limit 1
  )
  select u.fecha, sr.numero, sr.reps, sr.peso_kg, sr.modo_peso, sr.rir
  from ult u
  join public.series sr on sr.sesion_ejercicio_id = u.id
  order by sr.numero;
$$;

revoke all on function public.ultima_vez(uuid, uuid) from public, anon;
grant execute on function public.ultima_vez(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------
-- Motivo de cambio "plan" (variante prevista, no por máquina ocupada)
-- ---------------------------------------------------------------------
alter table public.sesion_ejercicios drop constraint if exists sesion_ejercicios_motivo_cambio_check;
alter table public.sesion_ejercicios add constraint sesion_ejercicios_motivo_cambio_check
  check (motivo_cambio in ('plan','ocupada','molestia','otro'));

-- ---------------------------------------------------------------------
-- Grupos musculares normalizados a la lista fija del front (GRUPOS en js/util.js).
-- Idempotente: lo que ya está normalizado queda igual.
-- ---------------------------------------------------------------------
update public.ejercicios set grupo_muscular = case lower(trim(grupo_muscular))
    when 'piernas' then 'cuádriceps' when 'pierna' then 'cuádriceps' when 'cuadriceps' then 'cuádriceps'
    when 'isquiotibiales' then 'isquios' when 'isquio' then 'isquios' when 'femorales' then 'isquios' when 'femoral' then 'isquios'
    when 'gluteos' then 'glúteos' when 'glúteo' then 'glúteos' when 'gluteo' then 'glúteos'
    when 'abdominales' then 'abdomen' when 'abdominal' then 'abdomen' when 'abs' then 'abdomen' when 'core' then 'abdomen'
    when 'dorsales' then 'espalda' when 'dorsal' then 'espalda' when 'espalda media' then 'espalda' when 'espalda baja' then 'espalda'
    when 'trapecios' then 'espalda' when 'trapecio' then 'espalda'
    when 'hombro' then 'hombros' when 'deltoides' then 'hombros'
    when 'biceps' then 'bíceps' when 'triceps' then 'tríceps' when 'antebrazo' then 'antebrazos'
    when 'gemelo' then 'gemelos' when 'pantorrillas' then 'gemelos'
    when 'aductor' then 'aductores' when 'abductor' then 'abductores' when 'cuello' then 'otros'
    else lower(trim(grupo_muscular)) end
where grupo_muscular is not null;

notify pgrst, 'reload schema';

-- ---------------------------------------------------------------------
-- Registro diario: una sola tabla flexible (formato "largo") para comidas,
-- bebidas, eventos y lo que venga. Agregar un tipo nuevo no toca el esquema.
-- privado = true: el front solo lo descarga después de pedir el PIN.
-- ---------------------------------------------------------------------
create table if not exists public.registros (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  fecha        date not null default current_date,
  hora         time,
  tipo         text not null check (tipo in ('comida','bebida','habito','novedad','medida')),
  categoria    text,
  descripcion  text,
  cantidad     numeric,
  unidad       text,
  valor        smallint check (valor between 0 and 10),
  privado      boolean not null default false,
  nota         text,
  created_at   timestamptz not null default now()
);
create index if not exists registros_user_fecha on public.registros (user_id, fecha desc);

revoke all on public.registros from anon;
grant select, insert, update, delete on public.registros to authenticated;
alter table public.registros enable row level security;
drop policy if exists "solo_propios" on public.registros;
create policy "solo_propios" on public.registros for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

notify pgrst, 'reload schema';
