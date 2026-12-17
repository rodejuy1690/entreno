// Catálogo de ejercicios

export default {
    // ---------- Ejercicios ----------
    activeExercises() { return this.ejercicios.filter(e => e.activo); },
    exName(id) { return this.ejercicios.find(e => e.id === id)?.nombre || '…'; },
    exerciseGroups() {
      const g = {};
      this.ejercicios.forEach(e => { (g[e.grupo_muscular || 'otros'] ||= []).push(e); });
      return Object.keys(g).sort().map(k => ({ grupo: k, items: g[k] }));
    },
    async addExercise() {
      if (!this.newEx.nombre.trim()) return this.notify('Poné un nombre', 'error');
      const { error } = await this.sb.from('ejercicios').insert({ ...this.newEx, nombre: this.newEx.nombre.trim(), grupo_muscular: this.newEx.grupo_muscular.trim().toLowerCase() || null });
      if (error) return this.notify(error.message, 'error');
      this.newEx = { nombre: '', grupo_muscular: '', equipo: 'maquina', carga_rodilla: false, imagen: null, video_url: null };
      await this.loadCatalog(); this.notify('Ejercicio agregado');
    },
};
