/* Todo App Pro — bundle clásico generado por scripts/bundle.mjs (no editar a mano). */
(function () {
  "use strict";

  /* ===================== CAPA DE DATOS ===================== */
  const MAX_TODO_TEXT_LENGTH = 200;
  const FILTER_VALUES = ['all', 'pending', 'completed'];

  function isFilterType(value) {
    return typeof value === 'string' && FILTER_VALUES.includes(value);
  }

  function isTodo(value) {
    if (typeof value !== 'object' || value === null) return false;
    const c = value;
    return (
      typeof c.id === 'string' && c.id.length > 0 &&
      typeof c.text === 'string' &&
      typeof c.completed === 'boolean' &&
      typeof c.createdAt === 'number' && Number.isFinite(c.createdAt)
    );
  }

  /* ===================== CAPA DE LÓGICA ===================== */
  class TodoService {
    static STORAGE_KEY = 'todo-app-pro.todos.v1';

    constructor(storage = TodoService.resolveDefaultStorage()) {
      this.storage = (storage !== null && TodoService.isStorageOperational(storage)) ? storage : null;
      this.todos = this.loadInitialTodos();
    }

    getAll() { return this.todos.map((t) => ({ ...t })); }

    getFiltered(filter) {
      const all = this.getAll();
      switch (filter) {
        case 'pending': return all.filter((t) => !t.completed);
        case 'completed': return all.filter((t) => t.completed);
        case 'all': return all;
      }
    }

    getPendingCount() { return this.todos.filter((t) => !t.completed).length; }
    getCompletedCount() { return this.todos.filter((t) => t.completed).length; }
    isPersistenceAvailable() { return this.storage !== null; }

    add(rawText) {
      const text = TodoService.normalizeText(rawText);
      if (!TodoService.isValidText(text)) return null;
      const todo = { id: TodoService.createId(), text, completed: false, createdAt: Date.now() };
      this.todos.push(todo);
      this.persist();
      return { ...todo };
    }

    toggle(id) {
      const todo = this.findById(id);
      if (todo === undefined) return false;
      todo.completed = !todo.completed;
      this.persist();
      return true;
    }

    updateText(id, rawText) {
      const todo = this.findById(id);
      if (todo === undefined) return false;
      const text = TodoService.normalizeText(rawText);
      if (!TodoService.isValidText(text)) return false;
      if (text === todo.text) return true;
      todo.text = text;
      this.persist();
      return true;
    }

    remove(id) {
      const i = this.todos.findIndex((t) => t.id === id);
      if (i === -1) return false;
      this.todos.splice(i, 1);
      this.persist();
      return true;
    }

    clearCompleted() {
      const before = this.todos.length;
      this.todos = this.todos.filter((t) => !t.completed);
      const removed = before - this.todos.length;
      if (removed > 0) this.persist();
      return removed;
    }

    findById(id) { return this.todos.find((t) => t.id === id); }

    static normalizeText(raw) { return raw.trim().replace(/\s+/g, ' '); }
    static isValidText(text) { return text.length > 0 && text.length <= MAX_TODO_TEXT_LENGTH; }

    static createId() {
      const c = globalThis.crypto;
      if (c && typeof c.randomUUID === 'function') return c.randomUUID();
      return 't-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
    }

    static resolveDefaultStorage() {
      try { return globalThis.localStorage; } catch { return null; }
    }

    static isStorageOperational(storage) {
      try {
        const k = '__todo_app_pro_probe__';
        storage.setItem(k, 'ok'); storage.removeItem(k);
        return true;
      } catch { return false; }
    }

    persist(todos = this.todos) {
      if (this.storage === null) return;
      try { this.storage.setItem(TodoService.STORAGE_KEY, JSON.stringify(todos)); }
      catch (e) { console.warn('[TodoService] No se pudo persistir el estado.', e); }
    }

    loadInitialTodos() {
      if (this.storage === null) return TodoService.createSeedTodos();
      let raw = null;
      try { raw = this.storage.getItem(TodoService.STORAGE_KEY); }
      catch (e) { console.warn('[TodoService] No se pudo leer localStorage.', e); return TodoService.createSeedTodos(); }
      if (raw === null) { const s = TodoService.createSeedTodos(); this.persist(s); return s; }
      try {
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) throw new Error('El estado guardado no es un array.');
        return parsed.filter(isTodo)
          .map((t) => ({ id: t.id, text: TodoService.normalizeText(t.text), completed: t.completed, createdAt: t.createdAt }))
          .filter((t) => TodoService.isValidText(t.text));
      } catch (e) {
        console.warn('[TodoService] Estado corrupto: se restauran las tareas de ejemplo.', e);
        const s = TodoService.createSeedTodos(); this.persist(s); return s;
      }
    }

    static createSeedTodos() {
      const now = Date.now();
      return [
        { id: TodoService.createId(), text: 'Añadir mi primera tarea desde el formulario ⬆️', completed: false, createdAt: now },
        { id: TodoService.createId(), text: 'Hacer doble clic sobre una tarea para editarla ✏️', completed: false, createdAt: now + 1 },
        { id: TodoService.createId(), text: 'Marcar una tarea como completada ✅', completed: true, createdAt: now + 2 },
      ];
    }
  }

  /* ===================== CAPA VISUAL ===================== */
  const FILTER_LABELS = { all: 'Todas', pending: 'Pendientes', completed: 'Completadas' };
  const EMPTY_MESSAGES = {
    all: 'No hay tareas todavía. ¡Añade la primera! 🌱',
    pending: 'No hay tareas pendientes. ¡Todo al día! 🎉',
    completed: 'Aún no has completado ninguna tarea. ¡Ánimo! 💪',
  };
  const FOCUS_SELECTORS = { toggle: '.todo-toggle', text: '.todo-text', edit: '.todo-edit', delete: '.todo-delete' };

  class TodoUI {
    constructor(service, root = document) {
      this.service = service;
      this.filter = 'all';
      this.editingId = null;
      this.form = TodoUI.requireElement(root, '#todo-form', HTMLFormElement);
      this.input = TodoUI.requireElement(root, '#new-todo', HTMLInputElement);
      this.formError = TodoUI.requireElement(root, '#form-error', HTMLParagraphElement);
      this.storageWarning = TodoUI.requireElement(root, '#storage-warning', HTMLParagraphElement);
      this.filterGroup = TodoUI.requireElement(root, '#filter-group', HTMLFieldSetElement);
      this.list = TodoUI.requireElement(root, '#todo-list', HTMLUListElement);
      this.emptyState = TodoUI.requireElement(root, '#empty-state', HTMLParagraphElement);
      this.pendingCount = TodoUI.requireElement(root, '#pending-count', HTMLSpanElement);
      this.pendingLabel = TodoUI.requireElement(root, '#pending-label', HTMLSpanElement);
      this.clearButton = TodoUI.requireElement(root, '#clear-completed', HTMLButtonElement);
      this.srStatus = TodoUI.requireElement(root, '#sr-status', HTMLParagraphElement);
      this.bindEvents();
      this.storageWarning.hidden = this.service.isPersistenceAvailable();
      this.render();
    }

    handleSubmit = (event) => {
      event.preventDefault();
      const created = this.service.add(this.input.value);
      if (created === null) {
        this.formError.textContent = 'Escribe una tarea de entre 1 y ' + MAX_TODO_TEXT_LENGTH + ' caracteres.';
        this.formError.hidden = false; this.input.focus(); return;
      }
      this.formError.hidden = true; this.input.value = ''; this.input.focus();
      if (this.filter === 'completed') { this.filter = 'all'; this.syncFilterRadios(); }
      this.render();
      this.announce('Tarea añadida: ' + created.text);
    };

    handleInput = () => { this.formError.hidden = true; };

    handleFilterChange = (event) => {
      const t = event.target;
      if (!(t instanceof HTMLInputElement) || t.name !== 'filter') return;
      if (!isFilterType(t.value)) return;
      this.filter = t.value; this.render();
      this.announce('Filtro aplicado: ' + FILTER_LABELS[this.filter] + '.');
    };

    handleClearCompleted = () => {
      const removed = this.service.clearCompleted();
      if (removed === 0) return;
      this.render();
      this.announce(removed === 1 ? 'Se eliminó 1 tarea completada.' : 'Se eliminaron ' + removed + ' tareas completadas.');
    };

    handleListChange = (event) => {
      const t = event.target;
      if (!(t instanceof HTMLInputElement) || !t.classList.contains('todo-toggle')) return;
      const id = TodoUI.itemIdFrom(t); if (id === null) return;
      this.service.toggle(id); this.render();
      this.announce(t.checked ? 'Tarea marcada como completada.' : 'Tarea marcada como pendiente.');
    };

    handleListClick = (event) => {
      const t = event.target;
      if (!(t instanceof Element)) return;
      if (t.closest('.todo-delete') !== null) {
        const id = TodoUI.itemIdFrom(t); if (id === null) return;
        const todo = this.service.getAll().find((c) => c.id === id);
        this.service.remove(id); this.render();
        this.announce(todo !== undefined ? 'Tarea eliminada: ' + todo.text : 'Tarea eliminada.');
        return;
      }
      if (t.closest('.todo-edit') !== null) {
        const id = TodoUI.itemIdFrom(t); if (id !== null) this.beginEdit(id);
      }
    };

    handleListDoubleClick = (event) => {
      const t = event.target;
      if (!(t instanceof HTMLElement) || !t.classList.contains('todo-text')) return;
      const id = TodoUI.itemIdFrom(t); if (id !== null) this.beginEdit(id);
    };

    handleListKeyDown = (event) => {
      if (event.key !== 'Enter' && event.key !== 'F2') return;
      const t = event.target;
      if (!(t instanceof HTMLElement) || !t.classList.contains('todo-text')) return;
      event.preventDefault();
      const id = TodoUI.itemIdFrom(t); if (id !== null) this.beginEdit(id);
    };

    bindEvents() {
      this.form.addEventListener('submit', this.handleSubmit);
      this.input.addEventListener('input', this.handleInput);
      this.filterGroup.addEventListener('change', this.handleFilterChange);
      this.clearButton.addEventListener('click', this.handleClearCompleted);
      this.list.addEventListener('change', this.handleListChange);
      this.list.addEventListener('click', this.handleListClick);
      this.list.addEventListener('dblclick', this.handleListDoubleClick);
      this.list.addEventListener('keydown', this.handleListKeyDown);
    }

    beginEdit(id) {
      if (this.editingId !== null) return;
      const todo = this.service.getAll().find((c) => c.id === id);
      const item = this.findItem(id);
      if (todo === undefined || item === null) return;
      const textElement = item.querySelector('.todo-text');
      if (!(textElement instanceof HTMLSpanElement)) return;
      this.editingId = id;
      const editor = document.createElement('input');
      editor.type = 'text'; editor.className = 'todo-editor';
      editor.value = todo.text; editor.maxLength = MAX_TODO_TEXT_LENGTH;
      editor.setAttribute('aria-label', 'Editar texto de la tarea');
      let settled = false;
      const finish = (commit) => {
        if (settled) return;
        settled = true; this.editingId = null;
        if (commit) {
          const ok = this.service.updateText(id, editor.value);
          this.announce(ok ? 'Tarea actualizada.' : 'Edición descartada: el texto no es válido.');
        } else { this.announce('Edición cancelada.'); }
        this.render(); this.focusTodoText(id);
      };
      editor.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); finish(true); }
        else if (e.key === 'Escape') { e.preventDefault(); finish(false); }
      });
      editor.addEventListener('blur', () => finish(true));
      textElement.replaceWith(editor); editor.focus(); editor.select();
    }

    render() {
      const todos = this.service.getFiltered(this.filter);
      this.renderList(todos); this.renderStatus(); this.renderEmptyState(todos.length);
    }

    renderList(todos) {
      const focus = this.captureFocus();
      const frag = document.createDocumentFragment();
      for (const todo of todos) frag.append(this.createTodoElement(todo));
      this.list.replaceChildren(frag);
      this.restoreFocus(focus);
    }

    createTodoElement(todo) {
      const item = document.createElement('li');
      item.className = 'todo-item';
      if (todo.completed) item.classList.add('is-completed');
      item.dataset.id = todo.id;
      const toggle = document.createElement('input');
      toggle.type = 'checkbox'; toggle.className = 'todo-toggle'; toggle.checked = todo.completed;
      toggle.setAttribute('aria-label', 'Marcar «' + todo.text + '» como ' + (todo.completed ? 'pendiente' : 'completada'));
      const text = document.createElement('span');
      text.className = 'todo-text'; text.textContent = todo.text; text.tabIndex = 0;
      text.title = 'Doble clic (o Enter) para editar';
      const edit = document.createElement('button');
      edit.type = 'button'; edit.className = 'icon-button todo-edit';
      edit.setAttribute('aria-label', 'Editar «' + todo.text + '»'); edit.textContent = '✏️';
      const del = document.createElement('button');
      del.type = 'button'; del.className = 'icon-button todo-delete';
      del.setAttribute('aria-label', 'Eliminar «' + todo.text + '»'); del.textContent = '🗑️';
      item.append(toggle, text, edit, del);
      return item;
    }

    renderStatus() {
      const pending = this.service.getPendingCount();
      const completed = this.service.getCompletedCount();
      this.pendingCount.textContent = String(pending);
      this.pendingLabel.textContent = pending === 1 ? 'tarea pendiente' : 'tareas pendientes';
      this.clearButton.disabled = completed === 0;
      this.clearButton.textContent = completed > 0 ? 'Limpiar completadas (' + completed + ')' : 'Limpiar completadas';
    }

    renderEmptyState(count) {
      if (count > 0) { this.emptyState.hidden = true; return; }
      this.emptyState.textContent = EMPTY_MESSAGES[this.filter];
      this.emptyState.hidden = false;
    }

    captureFocus() {
      const a = document.activeElement;
      if (!(a instanceof HTMLElement) || !this.list.contains(a)) return null;
      const id = TodoUI.itemIdFrom(a); if (id === null) return null;
      if (a.classList.contains('todo-toggle')) return { id, control: 'toggle' };
      if (a.classList.contains('todo-text')) return { id, control: 'text' };
      if (a.classList.contains('todo-edit')) return { id, control: 'edit' };
      if (a.classList.contains('todo-delete')) return { id, control: 'delete' };
      return null;
    }

    restoreFocus(focus) {
      if (focus === null) return;
      const item = this.findItem(focus.id); if (item === null) return;
      const t = item.querySelector(FOCUS_SELECTORS[focus.control]);
      if (t instanceof HTMLElement) t.focus();
    }

    focusTodoText(id) {
      const item = this.findItem(id); if (item === null) return;
      const t = item.querySelector('.todo-text'); if (t instanceof HTMLElement) t.focus();
    }

    syncFilterRadios() {
      for (const r of this.filterGroup.querySelectorAll('input[name="filter"]')) {
        if (r instanceof HTMLInputElement) r.checked = r.value === this.filter;
      }
    }

    findItem(id) {
      const item = this.list.querySelector('li[data-id="' + CSS.escape(id) + '"]');
      return item instanceof HTMLLIElement ? item : null;
    }

    static itemIdFrom(target) {
      const item = target.closest('li[data-id]');
      if (!(item instanceof HTMLLIElement)) return null;
      const id = item.dataset.id;
      return typeof id === 'string' && id.length > 0 ? id : null;
    }

    announce(msg) { this.srStatus.textContent = msg; }

    static requireElement(root, selector, ctor) {
      const el = root.querySelector(selector);
      if (!(el instanceof ctor)) throw new Error('[TodoUI] Elemento obligatorio no encontrado o inválido: ' + selector);
      return el;
    }
  }

  /* ===================== PUNTO DE ENTRADA ===================== */
  function bootstrap() {
    const service = new TodoService();
    new TodoUI(service);
    document.documentElement.dataset.appReady = '1';
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap, { once: true });
  } else {
    bootstrap();
  }
})();
