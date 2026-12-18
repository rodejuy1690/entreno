// Catálogo de ejercicios

export default {
    // ---------- Ejercicios ----------
    activeExercises() { return this.ejercicios.filter(e => e.activo); },
    exName(id) { return this.ejercicios.find(e => e.id === id)?.nombre || '…'; },
    exerciseGroups() {
      const g = {};
      this.ejercicios.forEach(e => { (g[e.grupo_muscular || 'otros'] ||= []).push(e); });
      const pos = (k) => { const i = this.GRUPOS.indexOf(k); return i < 0 ? 99 : i; };
      return Object.keys(g).sort((a, b) => pos(a) - pos(b) || a.localeCompare(b)).map(k => ({ grupo: k, items: g[k] }));
    },
    // Grupo y equipo de un ejercicio ya cargado (desde su ficha)
    async setExerciseField(id, campo, valor) {
      const e = this.ejercicios.find(x => x.id === id); if (!e) return;
      const { error } = await this.sb.from('ejercicios').update({ [campo]: valor }).eq('id', id);
      if (error) return this.notify(error.message, 'error');
      e[campo] = valor; this.notify('Guardado');
    },
    async addExercise() {
      if (!this.newEx.nombre.trim()) return this.notify('Poné un nombre', 'error');
      if (!this.newEx.grupo_muscular) return this.notify('Elegí el grupo muscular', 'error');
      const { error } = await this.sb.from('ejercicios').insert({ ...this.newEx, nombre: this.newEx.nombre.trim() });
      if (error) return this.notify(error.message, 'error');
      this.newEx = { nombre: '', grupo_muscular: '', equipo: 'maquina', carga_rodilla: false, imagen: null, video_url: null };
      await this.loadCatalog(); this.notify('Ejercicio agregado');
    },
};
