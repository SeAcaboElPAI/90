/**
 * ============================================================================
 * CAPA VISUAL ("Comedor") — TodoUI
 * ============================================================================
 * Única capa que toca el DOM. Conecta los eventos con TodoService y renderiza
 * el estado. Todo el contenido dinámico se inserta con `textContent` y
 * `createElement` (jamás `innerHTML`), lo que neutraliza ataques XSS.
 * Incluye gestión de foco, anuncios para lectores de pantalla y edición
 * inline (doble clic / Enter / F2 · Enter guarda · Escape cancela · blur guarda).
 */
import type { Todo, FilterType } from '../types/todo.types.js';
import { isFilterType, MAX_TODO_TEXT_LENGTH } from '../types/todo.types.js';
import type { TodoService } from '../services/todo.service.js';

/** Control de una fila que puede tener el foco antes de re-renderizar. */
type FocusControl = 'toggle' | 'text' | 'edit' | 'delete';

interface ListFocus {
  readonly id: string;
  readonly control: FocusControl;
}

const FILTER_LABELS: Record<FilterType, string> = {
  all: 'Todas',
  pending: 'Pendientes',
  completed: 'Completadas',
};

const EMPTY_MESSAGES: Record<FilterType, string> = {
  all: 'No hay tareas todavía. ¡Añade la primera! 🌱',
  pending: 'No hay tareas pendientes. ¡Todo al día! 🎉',
  completed: 'Aún no has completado ninguna tarea. ¡Ánimo! 💪',
};

const FOCUS_SELECTORS: Record<FocusControl, string> = {
  toggle: '.todo-toggle',
  text: '.todo-text',
  edit: '.todo-edit',
  delete: '.todo-delete',
};

export class TodoUI {
  private readonly form: HTMLFormElement;
  private readonly input: HTMLInputElement;
  private readonly formError: HTMLParagraphElement;
  private readonly storageWarning: HTMLParagraphElement;
  private readonly filterGroup: HTMLFieldSetElement;
  private readonly list: HTMLUListElement;
  private readonly emptyState: HTMLParagraphElement;
  private readonly pendingCount: HTMLSpanElement;
  private readonly pendingLabel: HTMLSpanElement;
  private readonly clearButton: HTMLButtonElement;
  private readonly srStatus: HTMLParagraphElement;

  private filter: FilterType = 'all';
  private editingId: string | null = null;

  constructor(
    private readonly service: TodoService,
    root: ParentNode = document,
  ) {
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

  /* ----------------------------------------------------------------------- */
  /* Suscripción de eventos (delegación en la lista)                          */
  /* ----------------------------------------------------------------------- */

  private bindEvents(): void {
    this.form.addEventListener('submit', this.handleSubmit);
    this.input.addEventListener('input', this.handleInput);
    this.filterGroup.addEventListener('change', this.handleFilterChange);
    this.clearButton.addEventListener('click', this.handleClearCompleted);
    this.list.addEventListener('change', this.handleListChange);
    this.list.addEventListener('click', this.handleListClick);
    this.list.addEventListener('dblclick', this.handleListDoubleClick);
    this.list.addEventListener('keydown', this.handleListKeyDown);
  }

  private readonly handleSubmit = (event: SubmitEvent): void => {
    event.preventDefault();
    const created = this.service.add(this.input.value);
    if (created === null) {
      this.formError.textContent =
        `Escribe una tarea de entre 1 y ${MAX_TODO_TEXT_LENGTH} caracteres.`;
      this.formError.hidden = false;
      this.input.focus();
      return;
    }
    this.formError.hidden = true;
    this.input.value = '';
    this.input.focus();
    // Si el filtro actual oculta las pendientes, volvemos a "Todas" para
    // que la tarea recién creada sea visible inmediatamente.
    if (this.filter === 'completed') {
      this.filter = 'all';
      this.syncFilterRadios();
    }
    this.render();
    this.announce(`Tarea añadida: ${created.text}`);
  };

  private readonly handleInput = (): void => {
    this.formError.hidden = true;
  };

  private readonly handleFilterChange = (event: Event): void => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement) || target.name !== 'filter') {
      return;
    }
    if (!isFilterType(target.value)) {
      return;
    }
    this.filter = target.value;
    this.render();
    this.announce(`Filtro aplicado: ${FILTER_LABELS[this.filter]}.`);
  };

  private readonly handleClearCompleted = (): void => {
    const removed = this.service.clearCompleted();
    if (removed === 0) {
      return;
    }
    this.render();
    this.announce(
      removed === 1
        ? 'Se eliminó 1 tarea completada.'
        : `Se eliminaron ${removed} tareas completadas.`,
    );
  };

  private readonly handleListChange = (event: Event): void => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement) || !target.classList.contains('todo-toggle')) {
      return;
    }
    const id = TodoUI.itemIdFrom(target);
    if (id === null) {
      return;
    }
    this.service.toggle(id);
    this.render();
    this.announce(
      target.checked ? 'Tarea marcada como completada.' : 'Tarea marcada como pendiente.',
    );
  };

  private readonly handleListClick = (event: MouseEvent): void => {
    const target = event.target;
    if (!(target instanceof Element)) {
      return;
    }
    if (target.closest('.todo-delete') !== null) {
      const id = TodoUI.itemIdFrom(target);
      if (id === null) {
        return;
      }
      const todo = this.service.getAll().find((candidate) => candidate.id === id);
      this.service.remove(id);
      this.render();
      this.announce(todo !== undefined ? `Tarea eliminada: ${todo.text}` : 'Tarea eliminada.');
      return;
    }
    if (target.closest('.todo-edit') !== null) {
      const id = TodoUI.itemIdFrom(target);
      if (id !== null) {
        this.beginEdit(id);
      }
    }
  };

  private readonly handleListDoubleClick = (event: MouseEvent): void => {
    const target = event.target;
    if (!(target instanceof HTMLElement) || !target.classList.contains('todo-text')) {
      return;
    }
    const id = TodoUI.itemIdFrom(target);
    if (id !== null) {
      this.beginEdit(id);
    }
  };

  private readonly handleListKeyDown = (event: KeyboardEvent): void => {
    if (event.key !== 'Enter' && event.key !== 'F2') {
      return;
    }
    const target = event.target;
    if (!(target instanceof HTMLElement) || !target.classList.contains('todo-text')) {
      return;
    }
    event.preventDefault();
    const id = TodoUI.itemIdFrom(target);
    if (id !== null) {
      this.beginEdit(id);
    }
  };

  /* ----------------------------------------------------------------------- */
  /* Edición inline                                                           */
  /* ----------------------------------------------------------------------- */

  /**
   * Sustituye el texto por un <input>. Enter o blur guardan; Escape cancela.
   * La bandera `settled` evita el doble guardado típico Enter→blur.
   */
  private beginEdit(id: string): void {
    if (this.editingId !== null) {
      return;
    }
    const todo = this.service.getAll().find((candidate) => candidate.id === id);
    const item = this.findItem(id);
    if (todo === undefined || item === null) {
      return;
    }
    const textElement = item.querySelector('.todo-text');
    if (!(textElement instanceof HTMLSpanElement)) {
      return;
    }

    this.editingId = id;
    const editor = document.createElement('input');
    editor.type = 'text';
    editor.className = 'todo-editor';
    editor.value = todo.text;
    editor.maxLength = MAX_TODO_TEXT_LENGTH;
    editor.setAttribute('aria-label', 'Editar texto de la tarea');

    let settled = false;
    const finish = (commit: boolean): void => {
      if (settled) {
        return;
      }
      settled = true;
      this.editingId = null;
      if (commit) {
        const updated = this.service.updateText(id, editor.value);
        this.announce(
          updated ? 'Tarea actualizada.' : 'Edición descartada: el texto no es válido.',
        );
      } else {
        this.announce('Edición cancelada.');
      }
      this.render();
      this.focusTodoText(id);
    };

    editor.addEventListener('keydown', (event: KeyboardEvent) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        finish(true);
      } else if (event.key === 'Escape') {
        event.preventDefault();
        finish(false);
      }
    });
    editor.addEventListener('blur', () => {
      finish(true);
    });

    textElement.replaceWith(editor);
    editor.focus();
    editor.select();
  }

  /* ----------------------------------------------------------------------- */
  /* Renderizado                                                              */
  /* ----------------------------------------------------------------------- */

  private render(): void {
    const todos = this.service.getFiltered(this.filter);
    this.renderList(todos);
    this.renderStatus();
    this.renderEmptyState(todos.length);
  }

  private renderList(todos: readonly Todo[]): void {
    const focus = this.captureFocus();
    const fragment = document.createDocumentFragment();
    for (const todo of todos) {
      fragment.append(this.createTodoElement(todo));
    }
    this.list.replaceChildren(fragment);
    this.restoreFocus(focus);
  }

  /** Construye una fila completa con APIs seguras (sin innerHTML). */
  private createTodoElement(todo: Todo): HTMLLIElement {
    const item = document.createElement('li');
    item.className = 'todo-item';
    if (todo.completed) {
      item.classList.add('is-completed');
    }
    item.dataset['id'] = todo.id;

    const toggle = document.createElement('input');
    toggle.type = 'checkbox';
    toggle.className = 'todo-toggle';
    toggle.checked = todo.completed;
    toggle.setAttribute(
      'aria-label',
      `Marcar «${todo.text}» como ${todo.completed ? 'pendiente' : 'completada'}`,
    );

    const text = document.createElement('span');
    text.className = 'todo-text';
    text.textContent = todo.text; // ← seguro frente a XSS
    text.tabIndex = 0;
    text.title = 'Doble clic (o Enter) para editar';

    const editButton = document.createElement('button');
    editButton.type = 'button';
    editButton.className = 'icon-button todo-edit';
    editButton.setAttribute('aria-label', `Editar «${todo.text}»`);
    editButton.textContent = '✏️';

    const deleteButton = document.createElement('button');
    deleteButton.type = 'button';
    deleteButton.className = 'icon-button todo-delete';
    deleteButton.setAttribute('aria-label', `Eliminar «${todo.text}»`);
    deleteButton.textContent = '🗑️';

    item.append(toggle, text, editButton, deleteButton);
    return item;
  }

  private renderStatus(): void {
    const pending = this.service.getPendingCount();
    const completed = this.service.getCompletedCount();
    this.pendingCount.textContent = String(pending);
    this.pendingLabel.textContent = pending === 1 ? 'tarea pendiente' : 'tareas pendientes';
    this.clearButton.disabled = completed === 0;
    this.clearButton.textContent =
      completed > 0 ? `Limpiar completadas (${completed})` : 'Limpiar completadas';
  }

  private renderEmptyState(visibleCount: number): void {
    if (visibleCount > 0) {
      this.emptyState.hidden = true;
      return;
    }
    this.emptyState.textContent = EMPTY_MESSAGES[this.filter];
    this.emptyState.hidden = false;
  }

  /* ----------------------------------------------------------------------- */
  /* Utilidades de foco, anuncios y acceso al DOM                             */
  /* ----------------------------------------------------------------------- */

  /** Recuerda qué control tenía el foco para restaurarlo tras re-renderizar. */
  private captureFocus(): ListFocus | null {
    const active = document.activeElement;
    if (!(active instanceof HTMLElement) || !this.list.contains(active)) {
      return null;
    }
    const id = TodoUI.itemIdFrom(active);
    if (id === null) {
      return null;
    }
    if (active.classList.contains('todo-toggle')) return { id, control: 'toggle' };
    if (active.classList.contains('todo-text')) return { id, control: 'text' };
    if (active.classList.contains('todo-edit')) return { id, control: 'edit' };
    if (active.classList.contains('todo-delete')) return { id, control: 'delete' };
    return null;
  }

  private restoreFocus(focus: ListFocus | null): void {
    if (focus === null) {
      return;
    }
    const item = this.findItem(focus.id);
    if (item === null) {
      return;
    }
    const target = item.querySelector(FOCUS_SELECTORS[focus.control]);
    if (target instanceof HTMLElement) {
      target.focus();
    }
  }

  private focusTodoText(id: string): void {
    const item = this.findItem(id);
    if (item === null) {
      return;
    }
    const text = item.querySelector('.todo-text');
    if (text instanceof HTMLElement) {
      text.focus();
    }
  }

  private syncFilterRadios(): void {
    const radios = this.filterGroup.querySelectorAll('input[name="filter"]');
    for (const radio of radios) {
      if (radio instanceof HTMLInputElement) {
        radio.checked = radio.value === this.filter;
      }
    }
  }

  private findItem(id: string): HTMLLIElement | null {
    const item = this.list.querySelector(`li[data-id="${CSS.escape(id)}"]`);
    return item instanceof HTMLLIElement ? item : null;
  }

  private static itemIdFrom(target: Element): string | null {
    const item = target.closest('li[data-id]');
    if (!(item instanceof HTMLLIElement)) {
      return null;
    }
    const id = item.dataset['id'];
    return typeof id === 'string' && id.length > 0 ? id : null;
  }

  /** Mensajes para lectores de pantalla vía región aria-live. */
  private announce(message: string): void {
    this.srStatus.textContent = message;
  }

  /** Localiza un elemento obligatorio con verificación de tipo en runtime. */
  private static requireElement<T extends HTMLElement>(
    root: ParentNode,
    selector: string,
    ctor: new () => T,
  ): T {
    const element = root.querySelector(selector);
    if (!(element instanceof ctor)) {
      throw new Error(`[TodoUI] Elemento obligatorio no encontrado o inválido: ${selector}`);
    }
    return element;
  }
}
