// ===== STATE =====
let tasks = JSON.parse(localStorage.getItem('taskflow_tasks') || '[]');
let currentFilter = 'all';
let currentSort = 'newest';
let searchQuery = '';
let selectedPriority = 'low';
let editingId = null;
let editingModalPriority = 'low';

// ===== DOM REFS =====
const taskInput       = document.getElementById('taskInput');
const addBtn          = document.getElementById('addBtn');
const taskList        = document.getElementById('taskList');
const emptyState      = document.getElementById('emptyState');
const searchInput     = document.getElementById('searchInput');
const searchClear     = document.getElementById('searchClear');
const filterTabs      = document.getElementById('filterTabs');
const sortSelect      = document.getElementById('sortSelect');
const categorySelect  = document.getElementById('categorySelect');
const dueDateInput    = document.getElementById('dueDateInput');
const themeToggle     = document.getElementById('themeToggle');
const themeIcon       = document.getElementById('themeIcon');
const clearCompletedBtn = document.getElementById('clearCompletedBtn');
const dateChip        = document.getElementById('dateChip');
const progressFill    = document.getElementById('progressFill');
const progressPct     = document.getElementById('progressPct');
const modalOverlay    = document.getElementById('modalOverlay');
const modalClose      = document.getElementById('modalClose');
const modalCancel     = document.getElementById('modalCancel');
const modalSave       = document.getElementById('modalSave');
const modalInput      = document.getElementById('modalInput');
const modalCategory   = document.getElementById('modalCategory');
const modalDueDate    = document.getElementById('modalDueDate');
const modalNotes      = document.getElementById('modalNotes');
const modalPriorityPills = document.getElementById('modalPriorityPills');
const toast           = document.getElementById('toast');

// ===== INIT =====
function init() {
  loadTheme();
  setDateChip();
  render();
  bindEvents();
}

// ===== DATE CHIP =====
function setDateChip() {
  const now = new Date();
  const opts = { weekday: 'short', month: 'short', day: 'numeric' };
  dateChip.textContent = now.toLocaleDateString('en-US', opts);
}

// ===== THEME =====
function loadTheme() {
  const saved = localStorage.getItem('taskflow_theme') || 'light';
  applyTheme(saved);
}
function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  themeIcon.textContent = theme === 'dark' ? '☽' : '☀';
  localStorage.setItem('taskflow_theme', theme);
}
themeToggle.addEventListener('click', () => {
  const cur = document.documentElement.getAttribute('data-theme');
  applyTheme(cur === 'dark' ? 'light' : 'dark');
  showToast(cur === 'dark' ? '☀ Light mode' : '☽ Dark mode');
});

// ===== SAVE =====
function save() {
  localStorage.setItem('taskflow_tasks', JSON.stringify(tasks));
}

// ===== ID =====
function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

// ===== ADD TASK =====
function addTask() {
  const text = taskInput.value.trim();
  if (!text) { taskInput.focus(); taskInput.classList.add('shake'); setTimeout(() => taskInput.classList.remove('shake'), 400); return; }

  const task = {
    id: uid(),
    text,
    completed: false,
    priority: selectedPriority,
    category: categorySelect.value,
    dueDate: dueDateInput.value || null,
    notes: '',
    pinned: false,
    createdAt: Date.now()
  };

  tasks.unshift(task);
  save();
  render();
  taskInput.value = '';
  dueDateInput.value = '';
  showToast('✦ Task added!');

  // Reset priority to low
  setActivePriority('low', document.querySelector('.priority-pills'));
}

addBtn.addEventListener('click', addTask);
taskInput.addEventListener('keydown', e => { if (e.key === 'Enter') addTask(); });

// ===== PRIORITY PILLS =====
document.querySelector('.input-card .priority-pills').addEventListener('click', e => {
  const pill = e.target.closest('.pill');
  if (!pill) return;
  selectedPriority = pill.dataset.priority;
  setActivePriority(selectedPriority, document.querySelector('.input-card .priority-pills'));
});

function setActivePriority(priority, container) {
  container.querySelectorAll('.pill').forEach(p => {
    p.classList.remove('active-pill');
    if (p.dataset.priority === priority) p.classList.add('active-pill');
  });
}

// ===== FILTER TABS =====
filterTabs.addEventListener('click', e => {
  const tab = e.target.closest('.tab');
  if (!tab) return;
  currentFilter = tab.dataset.filter;
  filterTabs.querySelectorAll('.tab').forEach(t => t.classList.remove('active-tab'));
  tab.classList.add('active-tab');
  render();
});

// ===== SORT =====
sortSelect.addEventListener('change', () => {
  currentSort = sortSelect.value;
  render();
});

// ===== SEARCH =====
searchInput.addEventListener('input', () => {
  searchQuery = searchInput.value.toLowerCase();
  searchClear.classList.toggle('visible', searchQuery.length > 0);
  render();
});
searchClear.addEventListener('click', () => {
  searchInput.value = '';
  searchQuery = '';
  searchClear.classList.remove('visible');
  render();
});

// ===== CLEAR COMPLETED =====
clearCompletedBtn.addEventListener('click', () => {
  const count = tasks.filter(t => t.completed).length;
  if (!count) { showToast('No completed tasks'); return; }
  tasks = tasks.filter(t => !t.completed);
  save();
  render();
  showToast(`🗑 Cleared ${count} task${count > 1 ? 's' : ''}`);
});

// ===== FILTER & SORT TASKS =====
function getFilteredSorted() {
  let list = [...tasks];

  // Filter
  const today = new Date().toISOString().slice(0,10);
  if (currentFilter === 'active')    list = list.filter(t => !t.completed);
  if (currentFilter === 'completed') list = list.filter(t => t.completed);
  if (currentFilter === 'high')      list = list.filter(t => t.priority === 'high');
  if (currentFilter === 'today')     list = list.filter(t => t.dueDate === today);

  // Search
  if (searchQuery) list = list.filter(t =>
    t.text.toLowerCase().includes(searchQuery) ||
    (t.notes && t.notes.toLowerCase().includes(searchQuery)) ||
    t.category.toLowerCase().includes(searchQuery)
  );

  // Sort — pinned always first
  const pinOrder = (t) => t.pinned ? -1 : 1;
  const prioMap = { high: 0, medium: 1, low: 2 };

  list.sort((a, b) => {
    const pinDiff = pinOrder(a) - pinOrder(b);
    if (pinDiff !== 0) return pinDiff;
    if (currentSort === 'newest')   return b.createdAt - a.createdAt;
    if (currentSort === 'oldest')   return a.createdAt - b.createdAt;
    if (currentSort === 'priority') return prioMap[a.priority] - prioMap[b.priority];
    if (currentSort === 'az')       return a.text.localeCompare(b.text);
    if (currentSort === 'duedate') {
      if (!a.dueDate && !b.dueDate) return 0;
      if (!a.dueDate) return 1;
      if (!b.dueDate) return -1;
      return a.dueDate.localeCompare(b.dueDate);
    }
    return 0;
  });

  return list;
}

// ===== DUE DATE LABEL =====
function dueDateLabel(dateStr) {
  if (!dateStr) return null;
  const today = new Date().toISOString().slice(0,10);
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0,10);
  if (dateStr < today)    return { label: '⚠ Overdue', cls: 'overdue' };
  if (dateStr === today)  return { label: '📅 Today', cls: 'due-today' };
  if (dateStr === tomorrow) return { label: '📅 Tomorrow', cls: '' };
  const d = new Date(dateStr);
  return { label: '📅 ' + d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }), cls: '' };
}

// ===== CATEGORY EMOJI =====
const catEmoji = { general:'📋', work:'💼', personal:'🏠', health:'💪', shopping:'🛒', study:'📚' };

// ===== RENDER =====
function render() {
  const list = getFilteredSorted();

  // Update stats
  const total = tasks.length;
  const done  = tasks.filter(t => t.completed).length;
  const active = total - done;
  const high  = tasks.filter(t => t.priority === 'high' && !t.completed).length;

  document.querySelector('#statTotal .stat-num').textContent  = total;
  document.querySelector('#statActive .stat-num').textContent = active;
  document.querySelector('#statDone .stat-num').textContent   = done;
  document.querySelector('#statHigh .stat-num').textContent   = high;

  // Progress
  const pct = total === 0 ? 0 : Math.round((done / total) * 100);
  progressFill.style.width = pct + '%';
  progressPct.textContent  = pct + '%';

  // Render tasks
  taskList.innerHTML = '';

  if (list.length === 0) {
    emptyState.classList.add('visible');
  } else {
    emptyState.classList.remove('visible');
    list.forEach((task, i) => {
      const el = createTaskEl(task, i);
      taskList.appendChild(el);
    });
  }
}

// ===== CREATE TASK ELEMENT =====
function createTaskEl(task, index) {
  const div = document.createElement('div');
  div.className = `task-item${task.completed ? ' completed' : ''}${task.pinned ? ' pinned' : ''}`;
  div.dataset.id = task.id;
  div.dataset.priority = task.priority;
  div.style.animationDelay = (index * 0.04) + 's';

  const due = dueDateLabel(task.dueDate);

  div.innerHTML = `
    <div class="task-check ${task.completed ? 'checked' : ''}" data-action="toggle"></div>
    <div class="task-content">
      <div class="task-top">
        <span class="task-text">${escHtml(task.text)}</span>
        <div class="task-actions">
          <button class="task-action-btn btn-pin" data-action="pin" title="${task.pinned ? 'Unpin' : 'Pin'}">📌</button>
          <button class="task-action-btn btn-edit" data-action="edit" title="Edit">✎</button>
          <button class="task-action-btn btn-delete" data-action="delete" title="Delete">✕</button>
        </div>
      </div>
      <div class="task-meta">
        <span class="task-badge badge-${task.priority}">${task.priority.charAt(0).toUpperCase() + task.priority.slice(1)}</span>
        <span class="task-badge badge-cat">${catEmoji[task.category] || '📋'} ${task.category.charAt(0).toUpperCase() + task.category.slice(1)}</span>
        ${due ? `<span class="task-badge badge-due ${due.cls}">${due.label}</span>` : ''}
        ${task.pinned ? `<span class="task-pinned-tag">📌 Pinned</span>` : ''}
      </div>
      ${task.notes ? `<div class="task-notes">${escHtml(task.notes)}</div>` : ''}
    </div>
  `;

  // Events
  div.addEventListener('click', e => {
    const action = e.target.closest('[data-action]')?.dataset.action;
    if (!action) return;
    if (action === 'toggle') toggleTask(task.id);
    if (action === 'delete') deleteTask(task.id, div);
    if (action === 'edit')   openModal(task.id);
    if (action === 'pin')    pinTask(task.id);
  });

  return div;
}

// ===== TOGGLE =====
function toggleTask(id) {
  const task = tasks.find(t => t.id === id);
  if (!task) return;
  task.completed = !task.completed;
  save();
  render();
  showToast(task.completed ? '✓ Task completed!' : '↩ Marked active');
}

// ===== DELETE =====
function deleteTask(id, el) {
  el.classList.add('removing');
  setTimeout(() => {
    tasks = tasks.filter(t => t.id !== id);
    save();
    render();
  }, 280);
  showToast('🗑 Task deleted');
}

// ===== PIN =====
function pinTask(id) {
  const task = tasks.find(t => t.id === id);
  if (!task) return;
  task.pinned = !task.pinned;
  save();
  render();
  showToast(task.pinned ? '📌 Task pinned' : 'Unpinned');
}

// ===== MODAL =====
function openModal(id) {
  const task = tasks.find(t => t.id === id);
  if (!task) return;
  editingId = id;
  editingModalPriority = task.priority;

  modalInput.value    = task.text;
  modalCategory.value = task.category;
  modalDueDate.value  = task.dueDate || '';
  modalNotes.value    = task.notes || '';

  setActivePriority(task.priority, modalPriorityPills);
  modalOverlay.classList.add('open');
  setTimeout(() => modalInput.focus(), 200);
}

function closeModal() {
  modalOverlay.classList.remove('open');
  editingId = null;
}

modalClose.addEventListener('click', closeModal);
modalCancel.addEventListener('click', closeModal);
modalOverlay.addEventListener('click', e => { if (e.target === modalOverlay) closeModal(); });

modalPriorityPills.addEventListener('click', e => {
  const pill = e.target.closest('.pill');
  if (!pill) return;
  editingModalPriority = pill.dataset.priority;
  setActivePriority(editingModalPriority, modalPriorityPills);
});

modalSave.addEventListener('click', () => {
  const text = modalInput.value.trim();
  if (!text) return;
  const task = tasks.find(t => t.id === editingId);
  if (!task) return;

  task.text     = text;
  task.priority = editingModalPriority;
  task.category = modalCategory.value;
  task.dueDate  = modalDueDate.value || null;
  task.notes    = modalNotes.value.trim();

  save();
  render();
  closeModal();
  showToast('✦ Task updated!');
});

// Escape to close modal
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && modalOverlay.classList.contains('open')) closeModal();
});

// ===== TOAST =====
let toastTimer;
function showToast(msg) {
  clearTimeout(toastTimer);
  toast.textContent = msg;
  toast.classList.add('show');
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2500);
}

// ===== UTILS =====
function escHtml(str) {
  return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

// ===== KEYBOARD SHORTCUTS =====
document.addEventListener('keydown', e => {
  // Ctrl/Cmd + K = focus search
  if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
    e.preventDefault();
    searchInput.focus();
    searchInput.select();
  }
  // Ctrl/Cmd + N = focus new task
  if ((e.ctrlKey || e.metaKey) && e.key === 'n') {
    e.preventDefault();
    taskInput.focus();
  }
});

// ===== START =====
init();
