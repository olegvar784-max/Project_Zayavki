const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

const DATA_FILE = path.join(__dirname, '..', 'data', 'tickets.json');

// Инициализация файла данных
function initDataFile() {
  const dir = path.dirname(DATA_FILE);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify([]), 'utf8');
  }
}

// Чтение заявок
function readTickets() {
  initDataFile();
  const data = fs.readFileSync(DATA_FILE, 'utf8');
  return JSON.parse(data);
}

// Запись заявок
function writeTickets(tickets) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(tickets, null, 2), 'utf8');
}

// Валидация заявки
function validateTicket(body, isUpdate = false) {
  const errors = [];
  
  if (!isUpdate || body.title !== undefined) {
    if (!body.title || typeof body.title !== 'string') {
      errors.push('Заголовок обязателен и должен быть строкой');
    } else if (body.title.length < 3 || body.title.length > 200) {
      errors.push('Заголовок должен быть от 3 до 200 символов');
    }
  }
  
  if (body.description !== undefined && typeof body.description !== 'string') {
    errors.push('Описание должно быть строкой');
  } else if (body.description && body.description.length > 1000) {
    errors.push('Описание не должно превышать 1000 символов');
  }
  
  if (body.status !== undefined) {
    const validStatuses = ['new', 'in_progress', 'completed'];
    if (!validStatuses.includes(body.status)) {
      errors.push(`Статус должен быть одним из: ${validStatuses.join(', ')}`);
    }
  }
  
  if (body.priority !== undefined) {
    const validPriorities = ['low', 'medium', 'high'];
    if (!validPriorities.includes(body.priority)) {
      errors.push(`Приоритет должен быть одним из: ${validPriorities.join(', ')}`);
    }
  }
  
  return errors;
}

// GET /api/tickets - получение всех заявок
router.get('/', (req, res) => {
  try {
    const tickets = readTickets();
    
    // Фильтрация по статусу
    let filtered = tickets;
    if (req.query.status) {
      filtered = filtered.filter(t => t.status === req.query.status);
    }
    
    // Фильтрация по приоритету
    if (req.query.priority) {
      filtered = filtered.filter(t => t.priority === req.query.priority);
    }
    
    // Сортировка по дате создания (новые сначала)
    filtered.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    
    res.json(filtered);
  } catch (error) {
    console.error('Ошибка при чтении заявок:', error);
    res.status(500).json({ error: 'Ошибка при получении заявок' });
  }
});

// GET /api/tickets/:id - получение одной заявки
router.get('/:id', (req, res) => {
  try {
    const tickets = readTickets();
    const ticket = tickets.find(t => t.id === req.params.id);
    
    if (!ticket) {
      return res.status(404).json({ error: 'Заявка не найдена' });
    }
    
    res.json(ticket);
  } catch (error) {
    console.error('Ошибка при чтении заявки:', error);
    res.status(500).json({ error: 'Ошибка при получении заявки' });
  }
});

// POST /api/tickets - создание новой заявки
router.post('/', (req, res) => {
  try {
    const errors = validateTicket(req.body);
    if (errors.length > 0) {
      return res.status(400).json({ errors });
    }
    
    const tickets = readTickets();
    const newTicket = {
      id: uuidv4(),
      title: req.body.title,
      description: req.body.description || '',
      status: req.body.status || 'new',
      priority: req.body.priority || 'medium',
      address: req.body.address || '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    
    tickets.push(newTicket);
    writeTickets(tickets);
    
    res.status(201).json(newTicket);
  } catch (error) {
    console.error('Ошибка при создании заявки:', error);
    res.status(500).json({ error: 'Ошибка при создании заявки' });
  }
});

// PATCH /api/tickets/:id - обновление заявки
router.patch('/:id', (req, res) => {
  try {
    const errors = validateTicket(req.body, true);
    if (errors.length > 0) {
      return res.status(400).json({ errors });
    }
    
    const tickets = readTickets();
    const index = tickets.findIndex(t => t.id === req.params.id);
    
    if (index === -1) {
      return res.status(404).json({ error: 'Заявка не найдена' });
    }
    
    const updatedTicket = {
      ...tickets[index],
      ...req.body,
      id: tickets[index].id, // ID не меняем
      updatedAt: new Date().toISOString()
    };
    
    tickets[index] = updatedTicket;
    writeTickets(tickets);
    
    res.json(updatedTicket);
  } catch (error) {
    console.error('Ошибка при обновлении заявки:', error);
    res.status(500).json({ error: 'Ошибка при обновлении заявки' });
  }
});

// DELETE /api/tickets/:id - удаление заявки
router.delete('/:id', (req, res) => {
  try {
    const tickets = readTickets();
    const index = tickets.findIndex(t => t.id === req.params.id);
    
    if (index === -1) {
      return res.status(404).json({ error: 'Заявка не найдена' });
    }
    
    tickets.splice(index, 1);
    writeTickets(tickets);
    
    res.status(204).send();
  } catch (error) {
    console.error('Ошибка при удалении заявки:', error);
    res.status(500).json({ error: 'Ошибка при удалении заявки' });
  }
});

module.exports = router;