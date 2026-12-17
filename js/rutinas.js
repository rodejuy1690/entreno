// Rutinas: editor y guardado
import { uid } from './util.js';
import { letrasSuperserie, juntoDesdeLetras } from './superseries.js';

export default {
    // ---------- Rutinas ----------
    openRutina(r) { this.go('rutinas', r ? r.id : 'nueva'); },
    rutinaForm(r) {
      return r
        ? { id: r.id, nombre: r.nombre, tipo: r.tipo || 'otro', activa: r.activa,
            items: ((list) => list.map((re, k) => ({ key: uid(), ejercicio_id: re.ejercicio_id, series_default: re.series_default, reps_default: re.reps_default, junto: juntoDesdeLetras(list)[k] })))(
              [...(r.rutina_ejercicios || [])].sort((a, b) => a.orden - b.orden)) }
        : { id: null, nombre: '', tipo: 'torso', activa: true, items: [] };
    },
    addToRutina(id) { if (id) this.soltarUltimo(this.editRutina.items), this.editRutina.items.push({ key: uid(), ejercicio_id: id, series_default: 4, reps_default: 10, junto: false }); },
    async saveRutina() {
      const r = this.editRutina;
      if (!r.nombre.trim()) return this.notify('Poné un nombre', 'error');
      this.busy = true;
      try {
        let id = r.id;
        const fields = { nombre: r.nombre.trim(), tipo: r.tipo, activa: r.activa };
        if (id) { const { error } = await this.sb.from('rutinas').update(fields).eq('id', id); if (error) throw error; }
        else {
          const { data, error } = await this.sb.from('rutinas').insert({ ...fields, orden: this.rutinas.length + 1 }).select().single();
          if (error) throw error; id = data.id;
        }
        const { error: ed } = await this.sb.from('rutina_ejercicios').delete().eq('rutina_id', id);
        if (ed) throw ed;
        const letras = letrasSuperserie(r.items);
        if (r.items.length) {
          const { error: ei } = await this.sb.from('rutina_ejercicios').insert(r.items.map((it, i) => ({
            rutina_id: id, ejercicio_id: it.ejercicio_id, orden: i + 1,
            series_default: Math.max(1, it.series_default || 4), reps_default: Math.max(1, it.reps_default || 10), superserie: letras[i],
          })));
          if (ei) throw ei;
        }
        await this.loadCatalog(); this.notify('Rutina guardada'); this.go('rutinas');
      } catch (e) { this.notify('Error: ' + e.message, 'error'); }
      finally { this.busy = false; }
    },
};
