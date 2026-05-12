// Работа с сервером
const API = {
  BASE_URL: 'http://localhost:3000/api',

  // Получить все заявки с сервера
  async getAll() {
    const response = await fetch(`${this.BASE_URL}/tickets`);
    if (!response.ok) throw new Error('Ошибка получения заявок');
    return await response.json();
  },

  // Создать заявку на сервере
  async create(ticket) {
    const response = await fetch(`${this.BASE_URL}/tickets`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(ticket)
    });
    if (!response.ok) {
      const err = await response.json();
      throw new Error(err.errors ? err.errors.join(', ') : 'Ошибка создания');
    }
    return await response.json();
  },

  // Обновить заявку на сервере
  async update(id, ticket) {
    const response = await fetch(`${this.BASE_URL}/tickets/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(ticket)
    });
    if (!response.ok) {
      const err = await response.json();
      throw new Error(err.errors ? err.errors.join(', ') : 'Ошибка обновления');
    }
    return await response.json();
  },

  // Удалить заявку на сервере
  async delete(id) {
    const response = await fetch(`${this.BASE_URL}/tickets/${id}`, {
      method: 'DELETE'
    });
    if (!response.ok) throw new Error('Ошибка удаления');
  }
};