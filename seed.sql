-- =====================================================================
-- Datos iniciales: catálogo de ejercicios y rutinas plantilla.
-- Ejecutar DESPUÉS de schema.sql y de crear tu usuario en
-- Authentication > Users. Usa el primer usuario creado.
-- Todo es editable después desde la app.
-- =====================================================================
do $$
declare
  u uuid := (select id from auth.users order by created_at limit 1);
  r uuid;
begin
  if u is null then
    raise exception 'Primero creá tu usuario en Authentication > Users';
  end if;

  if exists (select 1 from public.ejercicios where user_id = u) then
    raise exception 'Ya hay ejercicios cargados para este usuario; no se duplican.';
  end if;

  -- -------------------------------------------------------------------
  -- Catálogo
  -- -------------------------------------------------------------------
  insert into public.ejercicios (user_id, nombre, grupo_muscular, equipo, carga_rodilla) values
    -- Torso
    (u, 'Press banca plano',               'pecho',    'barra',         false),
    (u, 'Press inclinado',                 'pecho',    'barra',         false),
    (u, 'Jalón al pecho en máquina',       'espalda',  'maquina',       false),
    (u, 'Remo en máquina (brazos separados)', 'espalda', 'maquina',     false),
    (u, 'Elevación lateral en máquina',    'hombros',  'maquina',       false),
    (u, 'Face pull',                       'hombros',  'polea',         false),
    (u, 'Curl martillo',                   'bíceps',   'mancuerna',     false),
    (u, 'Curl con mancuerna',              'bíceps',   'mancuerna',     false),
    (u, 'Tríceps en polea con soga',       'tríceps',  'polea',         false),
    (u, 'Tríceps sobre la cabeza en polea','tríceps',  'polea',         false),
    (u, 'Plancha',                         'abdomen',  'peso_corporal', false),
    (u, 'Crunch en polea',                 'abdomen',  'polea',         false),
    (u, 'Elevación de piernas',            'abdomen',  'peso_corporal', false),
    -- Piernas
    (u, 'Sentadilla con barra',            'piernas',  'barra',         true),
    (u, 'Prensa',                          'piernas',  'maquina',       true),
    (u, 'Hack squat',                      'piernas',  'maquina',       true),
    (u, 'Sentadilla goblet a cajón',       'piernas',  'mancuerna',     true),
    (u, 'Step-up a cajón',                 'piernas',  'mancuerna',     true),
    (u, 'Extensión de cuádriceps',         'cuádriceps','maquina',      true),
    (u, 'Curl femoral sentado',            'isquios',  'maquina',       false),
    (u, 'Curl femoral de pie',             'isquios',  'maquina',       false),
    (u, 'Peso muerto rumano',              'isquios',  'mancuerna',     false),
    (u, 'Puente de glúteo',                'glúteos',  'peso_corporal', false),
    (u, 'Hip thrust',                      'glúteos',  'barra',         false),
    (u, 'Abducción de cadera',             'glúteos',  'maquina',       false),
    (u, 'Gemelos',                         'gemelos',  'maquina',       false);

  -- -------------------------------------------------------------------
  -- Rutinas plantilla (nombre del ejercicio, orden, series, reps)
  -- -------------------------------------------------------------------
  insert into public.rutinas (user_id, nombre, tipo, orden) values (u, 'Torso A', 'torso', 1) returning id into r;
  insert into public.rutina_ejercicios (user_id, rutina_id, ejercicio_id, orden, series_default, reps_default)
  select u, r, e.id, x.ord, x.s, x.reps
  from (values
    ('Press banca plano', 1, 4, 10),
    ('Jalón al pecho en máquina', 2, 4, 10),
    ('Press inclinado', 3, 4, 10),
    ('Remo en máquina (brazos separados)', 4, 4, 10),
    ('Elevación lateral en máquina', 5, 4, 12),
    ('Face pull', 6, 4, 12)
  ) as x(nombre, ord, s, reps)
  join public.ejercicios e on e.nombre = x.nombre and e.user_id = u;

  insert into public.rutinas (user_id, nombre, tipo, orden) values (u, 'Torso B', 'torso', 2) returning id into r;
  insert into public.rutina_ejercicios (user_id, rutina_id, ejercicio_id, orden, series_default, reps_default)
  select u, r, e.id, x.ord, x.s, x.reps
  from (values
    ('Press inclinado', 1, 4, 10),
    ('Remo en máquina (brazos separados)', 2, 4, 10),
    ('Elevación lateral en máquina', 3, 4, 12),
    ('Face pull', 4, 4, 12),
    ('Curl martillo', 5, 4, 10),
    ('Tríceps en polea con soga', 6, 4, 10)
  ) as x(nombre, ord, s, reps)
  join public.ejercicios e on e.nombre = x.nombre and e.user_id = u;

  -- Piernas: arrancan con la fase 1 del plan de vuelta (livianas, sin prensa ni sentadilla)
  insert into public.rutinas (user_id, nombre, tipo, orden) values (u, 'Pierna A', 'pierna', 3) returning id into r;
  insert into public.rutina_ejercicios (user_id, rutina_id, ejercicio_id, orden, series_default, reps_default)
  select u, r, e.id, x.ord, x.s, x.reps
  from (values
    ('Puente de glúteo', 1, 3, 15),
    ('Abducción de cadera', 2, 3, 15),
    ('Curl femoral sentado', 3, 3, 12),
    ('Extensión de cuádriceps', 4, 3, 15),
    ('Peso muerto rumano', 5, 3, 12),
    ('Gemelos', 6, 3, 15)
  ) as x(nombre, ord, s, reps)
  join public.ejercicios e on e.nombre = x.nombre and e.user_id = u;

  insert into public.rutinas (user_id, nombre, tipo, orden) values (u, 'Pierna B', 'pierna', 4) returning id into r;
  insert into public.rutina_ejercicios (user_id, rutina_id, ejercicio_id, orden, series_default, reps_default)
  select u, r, e.id, x.ord, x.s, x.reps
  from (values
    ('Hip thrust', 1, 3, 12),
    ('Curl femoral de pie', 2, 3, 12),
    ('Abducción de cadera', 3, 3, 15),
    ('Sentadilla goblet a cajón', 4, 3, 10),
    ('Gemelos', 5, 3, 15)
  ) as x(nombre, ord, s, reps)
  join public.ejercicios e on e.nombre = x.nombre and e.user_id = u;

  insert into public.rutinas (user_id, nombre, tipo, orden) values (u, 'Brazos', 'brazos', 5) returning id into r;
  insert into public.rutina_ejercicios (user_id, rutina_id, ejercicio_id, orden, series_default, reps_default)
  select u, r, e.id, x.ord, x.s, x.reps
  from (values
    ('Press banca plano', 1, 4, 10),
    ('Curl martillo', 2, 4, 10),
    ('Tríceps en polea con soga', 3, 4, 10),
    ('Curl con mancuerna', 4, 4, 12),
    ('Tríceps sobre la cabeza en polea', 5, 4, 10)
  ) as x(nombre, ord, s, reps)
  join public.ejercicios e on e.nombre = x.nombre and e.user_id = u;
end $$;
