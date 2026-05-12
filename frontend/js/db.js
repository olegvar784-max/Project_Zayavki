// Работа с localStorage
const DB = {
  STORAGE_KEY: 'offline_tickets',

  // Получить все заявки
  getAll() {
    const data = localStorage.getItem(this.STORAGE_KEY);
    return data ? JSON.parse(data) : [];
  },

  // Сохранить все заявки
  saveAll(tickets) {
    localStorage.setItem(this.STORAGE_KEY, JSON.stringify(tickets));
  },

  // Получить одну заявку
  getById(id) {
    const tickets = this.getAll();
    return tickets.find(t => t.id === id || t.tempId === id);
  },

  // Добавить заявку
  add(ticket) {
    const tickets = this.getAll();
    tickets.push(ticket);
    this.saveAll(tickets);
    return ticket;
  },

  // Обновить заявку
  update(id, data) {
    const tickets = this.getAll();
    const index = tickets.findIndex(t => t.id === id || t.tempId === id);
    if (index !== -1) {
      tickets[index] = { ...tickets[index], ...data, updatedAt: new Date().toISOString() };
      this.saveAll(tickets);
      return tickets[index];
    }
    return null;
  },

  // Удалить заявку
  remove(id) {
    const tickets = this.getAll();
    const filtered = tickets.filter(t => t.id !== id && t.tempId !== id);
    this.saveAll(filtered);
  },

  // Получить несинхронизированные заявки
  getUnsynced() {
    return this.getAll().filter(t => !t.synced);
  },

  // Пометить как синхронизированную
  markSynced(tempId, serverData) {
    const tickets = this.getAll();
    const index = tickets.findIndex(t => t.tempId === tempId);
    if (index !== -1) {
      tickets[index] = {
        ...tickets[index],
        ...serverData,
        id: serverData.id,
        synced: true
      };
      this.saveAll(tickets);
      return tickets[index];
    }
    return null;
  }
};