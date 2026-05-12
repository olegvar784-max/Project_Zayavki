// Основная логика приложения
let currentFilter = { status: '', priority: '' };
let editingTicketId = null;

// DOM-элементы
const ticketsList = document.getElementById('ticketsList');
const modal = document.getElementById('modal');
const viewModal = document.getElementById('viewModal');
const ticketForm = document.getElementById('ticketForm');
const onlineIndicator = document.getElementById('onlineIndicator');
const onlineText = document.getElementById('onlineText');

// Инициализация
document.addEventListener('DOMContentLoaded', () => {
  updateOnlineStatus();
  renderTickets();
  setupEventListeners();
  window.addEventListener('online', updateOnlineStatus);
  window.addEventListener('offline', updateOnlineStatus);
  setInterval(syncTickets, 30000); // Проверка синхронизации каждые 30 секунд
});

// Обновление индикатора онлайн/офлайн
function updateOnlineStatus() {
  const isOnline = navigator.onLine;
  onlineIndicator.className = `status-indicator ${isOnline ? 'online' : 'offline'}`;
  onlineText.textContent = isOnline ? 'Онлайн' : 'Офлайн';

  if (isOnline) {
    syncTickets();
  }
}

// Рендер списка заявок
function renderTickets() {
  const tickets = DB.getAll();
  const filtered = tickets.filter(t => {
    if (currentFilter.status && t.status !== currentFilter.status) return false;
    if (currentFilter.priority && t.priority !== currentFilter.priority) return false;
    return true;
  });

  if (filtered.length === 0) {
    ticketsList.innerHTML = '<p class="tickets__empty">Заявок пока нет</p>';
    return;
  }

  ticketsList.innerHTML = filtered.map(ticket => `
    <div class="ticket-card" data-id="${ticket.id || ticket.tempId}" onclick="viewTicket('${ticket.id || ticket.tempId}')">
      <div class="ticket-card__info">
        <div class="ticket-card__title">${escapeHtml(ticket.title)}</div>
        <div class="ticket-card__meta">
          <span>${formatDate(ticket.createdAt)}</span>
          ${ticket.address ? `<span>${escapeHtml(ticket.address)}</span>` : ''}
        </div>
      </div>
      <div class="ticket-card__badges">
        <span class="badge badge--${ticket.priority}">${priorityLabel(ticket.priority)}</span>
        <span class="badge badge--${ticket.status}">${statusLabel(ticket.status)}</span>
        ${ticket.synced === false ? '<span class="badge badge--pending">Не синхр.</span>' : ''}
      </div>
    </div>
  `).join('');
}

// Настройка слушателей событий
function setupEventListeners() {
  // Кнопка добавления
  document.getElementById('addBtn').addEventListener('click', () => openModal());

  // Закрытие модалок
  document.getElementById('cancelBtn').addEventListener('click', closeModal);
  document.getElementById('closeViewBtn').addEventListener('click', closeViewModal);
  document.querySelectorAll('.modal__overlay').forEach(overlay => {
    overlay.addEventListener('click', () => {
      closeModal();
      closeViewModal();
    });
  });

  // Отправка формы
  ticketForm.addEventListener('submit', handleSubmit);

  // Кнопка удаления
  document.getElementById('deleteBtn').addEventListener('click', handleDelete);

  // Кнопка редактирования из просмотра
  document.getElementById('editFromViewBtn').addEventListener('click', () => {
    const id = document.getElementById('viewModal').dataset.ticketId;
    closeViewModal();
    openModal(id);
  });

  // Фильтры
  document.getElementById('filterStatus').addEventListener('change', (e) => {
    currentFilter.status = e.target.value;
    renderTickets();
  });
  document.getElementById('filterPriority').addEventListener('change', (e) => {
    currentFilter.priority = e.target.value;
    renderTickets();
  });
}

// Открытие модалки добавления/редактирования
function openModal(id = null) {
  editingTicketId = id;
  const modalTitle = document.getElementById('modalTitle');
  ticketForm.reset();

  if (id) {
    modalTitle.textContent = 'Редактирование заявки';
    const ticket = DB.getById(id);
    if (ticket) {
      document.getElementById('ticketId').value = ticket.id || ticket.tempId;
      document.getElementById('title').value = ticket.title || '';
      document.getElementById('description').value = ticket.description || '';
      document.getElementById('status').value = ticket.status || 'new';
      document.getElementById('priority').value = ticket.priority || 'medium';
      document.getElementById('address').value = ticket.address || '';
    }
  } else {
    modalTitle.textContent = 'Новая заявка';
    document.getElementById('ticketId').value = '';
  }

  modal.classList.add('active');
}

// Закрытие модалок
function closeModal() {
  modal.classList.remove('active');
  editingTicketId = null;
}

function closeViewModal() {
  viewModal.classList.remove('active');
}

// Отправка формы
async function handleSubmit(e) {
  e.preventDefault();

  const title = document.getElementById('title').value.trim();
  const description = document.getElementById('description').value.trim();
  const status = document.getElementById('status').value;
  const priority = document.getElementById('priority').value;
  const address = document.getElementById('address').value.trim();
  const id = document.getElementById('ticketId').value;

  if (!title) return;

  const ticketData = { title, description, status, priority, address };

  if (id) {
    // Редактирование существующей
    const existing = DB.getById(id);
    DB.update(id, ticketData);

    if (navigator.onLine && existing && existing.synced !== false) {
      try {
        await API.update(existing.id, ticketData);
        DB.update(id, { synced: true });
      } catch (err) {
        DB.update(id, { synced: false });
        console.error('Ошибка синхронизации обновления:', err);
      }
    } else {
      DB.update(id, { synced: false });
    }
  } else {
    // Создание новой
    const tempId = 'temp_' + Date.now();
    const newTicket = {
      ...ticketData,
      tempId,
      id: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      synced: false
    };
    DB.add(newTicket);

    if (navigator.onLine) {
      try {
        const serverTicket = await API.create(ticketData);
        DB.markSynced(tempId, serverTicket);
      } catch (err) {
        console.error('Ошибка синхронизации создания:', err);
      }
    }
  }

  closeModal();
  renderTickets();
}

// Просмотр заявки
function viewTicket(id) {
  const ticket = DB.getById(id);
  if (!ticket) return;

  document.getElementById('viewTitle').textContent = ticket.title;
  document.getElementById('viewStatus').textContent = statusLabel(ticket.status);
  document.getElementById('viewPriority').textContent = priorityLabel(ticket.priority);
  document.getElementById('viewAddress').textContent = ticket.address || 'Не указан';
  document.getElementById('viewDescription').textContent = ticket.description || 'Нет описания';
  document.getElementById('viewCreated').textContent = formatDate(ticket.createdAt);
  document.getElementById('viewUpdated').textContent = formatDate(ticket.updatedAt);
  viewModal.dataset.ticketId = id;

  viewModal.classList.add('active');
}

// Удаление заявки
async function handleDelete() {
  const id = viewModal.dataset.ticketId;
  if (!confirm('Удалить заявку?')) return;

  const ticket = DB.getById(id);
  DB.remove(id);

  if (navigator.onLine && ticket && ticket.id) {
    try {
      await API.delete(ticket.id);
    } catch (err) {
      console.error('Ошибка синхронизации удаления:', err);
    }
  }

  closeViewModal();
  renderTickets();
}

// Синхронизация несинхронизированных заявок
async function syncTickets() {
  if (!navigator.onLine) return;

  const unsynced = DB.getUnsynced();
  for (const ticket of unsynced) {
    try {
      if (ticket.id) {
        // Обновление существующей
        await API.update(ticket.id, {
          title: ticket.title,
          description: ticket.description,
          status: ticket.status,
          priority: ticket.priority,
          address: ticket.address
        });
        DB.update(ticket.id, { synced: true });
      } else if (ticket.tempId) {
        // Создание новой
        const serverTicket = await API.create({
          title: ticket.title,
          description: ticket.description,
          status: ticket.status,
          priority: ticket.priority,
          address: ticket.address
        });
        DB.markSynced(ticket.tempId, serverTicket);
      }
    } catch (err) {
      console.error('Sync error:', err);
    }
  }

  // Загружаем свежие данные с сервера
  try {
    const serverTickets = await API.getAll();
    const localTickets = DB.getAll();

    // Объединяем: серверные + несинхронизированные локальные
    const syncedIds = serverTickets.map(t => t.id);
    const unsyncedLocal = localTickets.filter(t => !t.synced);
    const merged = [...serverTickets.map(t => ({ ...t, synced: true })), ...unsyncedLocal];
    DB.saveAll(merged);
  } catch (err) {
    console.error('Ошибка загрузки с сервера:', err);
  }

  renderTickets();
}

// Вспомогательные функции
function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function formatDate(isoString) {
  if (!isoString) return '';
  const d = new Date(isoString);
  return d.toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function statusLabel(status) {
  const map = { new: 'Новая', in_progress: 'В работе', completed: 'Завершена' };
  return map[status] || status;
}

function priorityLabel(priority) {
  const map = { low: 'Низкий', medium: 'Средний', high: 'Высокий' };
  return map[priority] || priority;
}