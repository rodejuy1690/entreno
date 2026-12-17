// Historial agrupado por mes

export default {
    // ---------- Historial ----------
    historyByMonth() {
      const groups = [];
      this.history.forEach(s => {
        const key = s.fecha.slice(0, 7);
        let g = groups.find(x => x.key === key);
        if (!g) {
          const [y, m] = key.split('-').map(Number);
          g = { key, label: new Date(y, m - 1, 1).toLocaleDateString('es-AR', { month: 'long', year: 'numeric' }), items: [] };
          groups.push(g);
        }
        g.items.push(s);
      });
      return groups;
    },
    weekdayShort(f) { return new Date(f + 'T12:00').toLocaleDateString('es-AR', { weekday: 'short' }).replace('.', ''); },
};
