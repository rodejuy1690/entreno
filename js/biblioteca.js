// Referencia de técnica: biblioteca libre free-exercise-db, búsqueda y ficha

// Biblioteca libre de ejercicios (Unlicense): JSON + 2 fotos por ejercicio, servidas desde GitHub
export const REF_BASE = 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/';
export const norm = (t) => (t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
// La biblioteca está en inglés: se traducen las palabras de gimnasio más comunes
export const FRASES_ES = { 'peso muerto': 'deadlift', 'press militar': 'shoulder press', 'hip thrust': 'hip thrust', 'de pie': 'standing', 'face pull': 'face pull' };
export const PALABRAS_ES = {
  banca: 'bench', banco: 'bench', sentadilla: 'squat', sentadillas: 'squat', remo: 'row', jalon: 'pulldown', prensa: 'leg press',
  vuelos: 'fly', aperturas: 'fly', apertura: 'fly', elevaciones: 'raise', elevacion: 'raise', laterales: 'lateral', frontales: 'front', frontal: 'front',
  extension: 'extension', extensiones: 'extension', femoral: 'hamstrings', femorales: 'hamstrings', cuadriceps: 'quadriceps',
  gemelos: 'calf', gemelo: 'calf', pantorrilla: 'calf', hombro: 'shoulders', hombros: 'shoulders', pecho: 'chest', espalda: 'back',
  gluteo: 'glute', gluteos: 'glute', abdominales: 'abdominals', abdomen: 'abdominals', mancuerna: 'dumbbell', mancuernas: 'dumbbell',
  barra: 'barbell', polea: 'cable', poleas: 'cable', maquina: 'machine', zancada: 'lunge', zancadas: 'lunge', estocada: 'lunge', estocadas: 'lunge',
  plancha: 'plank', dominada: 'pull', dominadas: 'pull', fondos: 'dip', aductor: 'adduct', aductores: 'adduct', abductor: 'abduct', abductores: 'abduct',
  martillo: 'hammer', predicador: 'preacher', inclinado: 'incline', inclinada: 'incline', declinado: 'decline', declinada: 'decline',
  sentado: 'seated', sentada: 'seated', acostado: 'lying', tirada: 'pull', patada: 'kickback', encogimientos: 'shrug', cruce: 'crossover',
};
export const MUSCULOS = {
  chest: 'Pecho', lats: 'Dorsales', 'middle back': 'Espalda media', 'lower back': 'Espalda baja', traps: 'Trapecios',
  shoulders: 'Hombros', biceps: 'Bíceps', triceps: 'Tríceps', forearms: 'Antebrazos', abdominals: 'Abdominales',
  quadriceps: 'Cuádriceps', hamstrings: 'Isquiotibiales', glutes: 'Glúteos', calves: 'Gemelos',
  adductors: 'Aductores', abductors: 'Abductores', neck: 'Cuello',
};
// Músculo de la biblioteca → grupo de la lista fija (GRUPOS)
export const GRUPO_DE = {
  chest: 'pecho', lats: 'espalda', 'middle back': 'espalda', 'lower back': 'espalda', traps: 'espalda',
  shoulders: 'hombros', biceps: 'bíceps', triceps: 'tríceps', forearms: 'antebrazos', abdominals: 'abdomen',
  quadriceps: 'cuádriceps', hamstrings: 'isquios', glutes: 'glúteos', calves: 'gemelos',
  adductors: 'aductores', abductors: 'abductores', neck: 'otros',
};
export const VACIAS = new Set(['de', 'con', 'en', 'a', 'al', 'la', 'el', 'los', 'las', 'y', 'del', 'para']);
export const traducirBusqueda = (q) => {
  let t = norm(q);
  Object.entries(FRASES_ES).forEach(([es, en]) => { t = t.split(es).join(en); });
  return t.split(/[^a-z0-9]+/).filter(w => w && !VACIAS.has(w)).flatMap(w => (PALABRAS_ES[w] || w).split(' '));
};

export default {
    // ---------- Referencia de técnica (free-exercise-db, dominio público) ----------
    tieneRef(id) { const e = this.ejercicios.find(x => x.id === id); return !!(e?.imagen || e?.video_url); },
    refImg(id, n) { return REF_BASE + 'exercises/' + id + '/' + n + '.jpg'; },
    openFicha(id, edit = false) {
      const e = this.ejercicios.find(x => x.id === id); if (!e) return;
      this.ficha = { open: true, id, nombre: e.nombre, imagen: e.imagen || null, video_url: e.video_url || '', edit: false, q: '', explorar: false, musculo: '', limite: 40 };
      if (edit && !e.imagen && !e.video_url) this.editFicha();
    },
    // Ficha para el formulario de nuevo ejercicio: arranca explorando por imagen
    openFichaNuevo() {
      this.ficha = { open: true, id: null, nombre: this.newEx.nombre.trim() || 'Nuevo ejercicio', imagen: this.newEx.imagen, video_url: this.newEx.video_url || '',
        edit: false, q: '', explorar: true, musculo: '', limite: 40 };
      this.editFicha();
    },
    async editFicha() {
      this.ficha.edit = true;
      if (!this.ficha.q && this.ficha.id) this.ficha.q = this.ficha.nombre;
      if (this.refDb.estado === 'ok' || this.refDb.estado === 'cargando') return;
      this.refDb.estado = 'cargando';
      try {
        const r = await fetch(REF_BASE + 'dist/exercises.json');
        if (!r.ok) throw new Error(r.status);
        this.refDb.items = (await r.json()).map(x => ({ id: x.id, name: x.name, equipo: x.equipment, musculos: x.primaryMuscles || [], estira: x.category === 'stretching', hay: norm([x.name, x.equipment, ...(x.primaryMuscles || [])].join(' ')) }));
        this.refDb.estado = 'ok';
      } catch { this.refDb.estado = 'error'; }
    },
    refResults() {
      if (this.refDb.estado !== 'ok') return [];
      if (this.ficha.explorar) return this.refExplorar().slice(0, this.ficha.limite);
      const tokens = traducirBusqueda(this.ficha.q);
      if (!tokens.length) return [];
      // Primero los que tienen todas las palabras; si no hay ninguno, los que tienen más
      // (ej.: "curl camarero" no existe en la biblioteca, pero muestra los curls)
      const puntaje = this.refDb.items.map(x => ({ x, n: tokens.filter(t => x.hay.includes(t)).length })).filter(r => r.n);
      const max = Math.max(0, ...puntaje.map(r => r.n));
      return puntaje.filter(r => r.n === max).map(r => r.x).slice(0, 40);
    },
    // Explorar: toda la biblioteca (sin estiramientos), filtrada por músculo principal
    refExplorar() {
      const m = this.ficha.musculo;
      return this.refDb.items.filter(x => !x.estira && (!m || x.musculos.includes(m)));
    },
    async saveFicha() {
      const v = this.ficha.video_url || null;
      if (v && !/^https?:\/\//.test(v)) return this.notify('El video tiene que ser un link (https://…)', 'error');
      if (!this.ficha.id) return this.usarEnNuevo(v);
      this.busy = true;
      const { error } = await this.sb.from('ejercicios').update({ imagen: this.ficha.imagen, video_url: v }).eq('id', this.ficha.id);
      this.busy = false;
      if (error) return this.notify(error.message, 'error');
      const e = this.ejercicios.find(x => x.id === this.ficha.id);
      if (e) { e.imagen = this.ficha.imagen; e.video_url = v; }
      this.ficha.edit = false; this.notify('Referencia guardada');
    },
    // Pasa la referencia elegida al formulario y completa lo que esté vacío
    usarEnNuevo(v) {
      const n = this.newEx, r = this.refDb.items.find(x => x.id === this.ficha.imagen);
      n.imagen = this.ficha.imagen; n.video_url = v;
      if (r) {
        if (!n.nombre.trim()) n.nombre = r.name;
        if (!n.grupo_muscular && r.musculos[0]) n.grupo_muscular = GRUPO_DE[r.musculos[0]] || 'otros';
        n.equipo = { barbell: 'barra', 'e-z curl bar': 'barra', dumbbell: 'mancuerna', kettlebells: 'mancuerna', cable: 'polea', machine: 'maquina', 'body only': 'peso_corporal' }[r.equipo] || 'otro';
      }
      this.ficha.open = false;
    },
    async toggleExercise(e) {
      const { error } = await this.sb.from('ejercicios').update({ activo: !e.activo }).eq('id', e.id);
      if (error) return this.notify(error.message, 'error');
      e.activo = !e.activo;
    },
};
