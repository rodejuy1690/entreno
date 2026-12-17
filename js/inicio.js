// Inicio: agenda, estadísticas y módulos
import { isoLocal, today, mondayOf } from './util.js';

export default {
    // ---------- Inicio ----------
    greeting() { const h = new Date(this.now).getHours(); return h < 12 ? 'Buen día' : h < 20 ? 'Buenas tardes' : 'Buenas noches'; },
    longDate() { return new Date().toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' }); },
    heroLine() {
      if (this.draft) return 'Tenés una sesión a medias. Seguís donde la dejaste.';
      const n = this.weekCount();
      if (this.history.some(s => s.fecha === today())) return 'Hoy ya entrenaste. Buen trabajo.';
      if (!n) return 'Arrancá la semana: elegí una rutina y empezá.';
      return `Llevás ${n} ${n === 1 ? 'sesión' : 'sesiones'} esta semana. Última: ${this.relDays(this.history[0].fecha).toLowerCase()}.`;
    },
    weekDays() {
      const mon = new Date(mondayOf(new Date()) + 'T12:00'), hoy = today();
      return Array.from({ length: 7 }, (_, i) => {
        const x = new Date(mon); x.setDate(mon.getDate() + i);
        const iso = isoLocal(x);
        return { iso, hoy: iso === hoy, futuro: iso > hoy };
      });
    },
    agenda() {
      return this.weekDays().map((d, i) => {
        const items = this.history.filter(s => s.fecha === d.iso).map(s => s.rutinas?.nombre || 'Sesión libre');
        let texto = items.join(' · ');
        if (!texto) texto = d.hoy ? (this.draft ? 'En curso: ' + (this.draft.rutina_nombre || 'libre') : 'Hoy') : d.futuro ? '—' : 'Descanso';
        return { ...d, items, texto, num: Number(d.iso.slice(8)), dia: ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'][i] };
      });
    },
    weekCount() { const w = this.weekDays().map(d => d.iso); return new Set(this.history.filter(s => w.includes(s.fecha)).map(s => s.fecha)).size; },
    monthCount() { const m = today().slice(0, 7); return this.history.filter(s => s.fecha.startsWith(m)).length; },
    streak() {
      // Semanas seguidas con al menos una sesión (si esta semana todavía no hay, cuenta desde la anterior)
      const weeks = new Set(this.history.map(s => mondayOf(new Date(s.fecha + 'T12:00'))));
      const d = new Date(mondayOf(new Date()) + 'T12:00');
      if (!weeks.has(isoLocal(d))) d.setDate(d.getDate() - 7);
      let n = 0;
      while (weeks.has(isoLocal(d))) { n++; d.setDate(d.getDate() - 7); }
      return n;
    },
    kneeAvg() {
      const v = this.history.map(s => s.rodilla_durante).filter(x => x != null).slice(0, 5);
      return v.length ? (v.reduce((a, b) => a + b, 0) / v.length).toFixed(1) : '—';
    },
    moduleMeta(m) {
      if (m.desc) return m.desc;
      const act = this.rutinas.filter(r => r.activa).length;
      return {
        entrenar: this.draft ? 'Sesión en curso · ' + this.progressLabel() : act + ' rutinas listas',
        history: this.history.length + ' sesiones registradas',
        rutinas: this.rutinas.length + ' plantillas',
        ejercicios: this.ejercicios.filter(e => e.activo).length + ' en el catálogo',
        ajustes: 'Apariencia y cuenta',
      }[m.id] || '';
    },
    relDays(fecha) {
      const n = Math.round((Date.parse(today()) - Date.parse(fecha)) / 864e5);
      return n <= 0 ? 'Hoy' : n === 1 ? 'Ayer' : `Hace ${n} días`;
    },
    sinceText(r) { const s = this.history.find(h => h.rutina_id === r.id); return s ? this.relDays(s.fecha).toLowerCase() : 'sin registros'; },
};
