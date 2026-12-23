/**
 * ============================================================================
 * CAPA DE LÓGICA ("Cocina") — TodoService
 * ============================================================================
 * Reglas de negocio: CRUD, validación, filtrado y persistencia segura.
 * 100% desacoplada del DOM: no consulta, crea ni modifica elementos.
 * Su única dependencia externa es la Web Storage API, inyectable para tests.
 * Toda operación de almacenamiento está protegida con try/catch.
 */
import type { Todo, FilterType } from '../types/todo.types.js';
import { isTodo, MAX_TODO_TEXT_LENGTH } from '../types/todo.types.js';

export class TodoService {
  /** Clave versionada para poder migrar el esquema en el futuro. */
  private static readonly STORAGE_KEY = 'todo-app-pro.todos.v1';

  private todos: Todo[] = [];
  private readonly storage: Storage | null;

  /**
   * @param storage Almacenamiento inyectable. Por defecto, localStorage.
   *                Sea cual sea su origen, se somete a un sondeo de escritura:
   *                si no es operativo, la app funciona en memoria y lo reporta.
   */
  constructor(storage: Storage | null = TodoService.resolveDefaultStorage()) {
    this.storage =
      storage !== null && TodoService.isStorageOperational(storage) ? storage : null;
    this.todos = this.loadInitialTodos();
  }

  /* ----------------------------------------------------------------------- */
  /* Consultas                                                                */
  /* ----------------------------------------------------------------------- */

  /** Devuelve una copia defensiva de todas las tareas en orden de creación. */
  getAll(): readonly Todo[] {
    return this.todos.map((todo) => ({ ...todo }));
  }

  /** Devuelve copias de las tareas que cumplen el filtro indicado. */
  getFiltered(filter: FilterType): readonly Todo[] {
    const all = this.getAll();
    switch (filter) {
      case 'pending':
        return all.filter((todo) => !todo.completed);
      case 'completed':
        return all.filter((todo) => todo.completed);
      case 'all':
        return all;
    }
  }

  /** Número de tareas sin completar (contador dinámico de la UI). */
  getPendingCount(): number {
    return this.todos.filter((todo) => !todo.completed).length;
  }

  /** Número de tareas completadas. */
  getCompletedCount(): number {
    return this.todos.filter((todo) => todo.completed).length;
  }

  /** Informa si la persistencia real está operativa en este navegador. */
  isPersistenceAvailable(): boolean {
    return this.storage !== null;
  }

  /* ----------------------------------------------------------------------- */
  /* Comandos (CRUD)                                                          */
  /* ----------------------------------------------------------------------- */

  /**
   * Crea una tarea. Valida y normaliza el texto (trim + colapso de espacios).
   * @returns La tarea creada o `null` si el texto no supera la validación.
   */
  add(rawText: string): Todo | null {
    const text = TodoService.normalizeText(rawText);
    if (!TodoService.isValidText(text)) {
      return null;
    }
    const todo: Todo = {
      id: TodoService.createId(),
      text,
      completed: false,
      createdAt: Date.now(),
    };
    this.todos.push(todo);
    this.persist();
    return { ...todo };
  }

  /** Alterna el estado completado/pendiente de una tarea. */
  toggle(id: string): boolean {
    const todo = this.findById(id);
    if (todo === undefined) {
      return false;
    }
    todo.completed = !todo.completed;
    this.persist();
    return true;
  }

  /**
   * Actualiza el texto de una tarea existente con las mismas reglas de
   * validación que `add`. Devuelve `false` si la tarea no existe o el texto
   * no es válido (la UI revierte entonces al texto original).
   */
  updateText(id: string, rawText: string): boolean {
    const todo = this.findById(id);
    if (todo === undefined) {
      return false;
    }
    const text = TodoService.normalizeText(rawText);
    if (!TodoService.isValidText(text)) {
      return false;
    }
    if (text === todo.text) {
      return true;
    }
    todo.text = text;
    this.persist();
    return true;
  }

  /** Elimina una tarea por su identificador. */
  remove(id: string): boolean {
    const index = this.todos.findIndex((todo) => todo.id === id);
    if (index === -1) {
      return false;
    }
    this.todos.splice(index, 1);
    this.persist();
    return true;
  }

  /** Elimina todas las tareas completadas y devuelve cuántas se borraron. */
  clearCompleted(): number {
    const previousCount = this.todos.length;
    this.todos = this.todos.filter((todo) => !todo.completed);
    const removed = previousCount - this.todos.length;
    if (removed > 0) {
      this.persist();
    }
    return removed;
  }

  /* ----------------------------------------------------------------------- */
  /* Internos                                                                 */
  /* ----------------------------------------------------------------------- */

  private findById(id: string): Todo | undefined {
    return this.todos.find((todo) => todo.id === id);
  }

  /** Recorta los extremos y colapsa espacios internos múltiples. */
  private static normalizeText(rawText: string): string {
    return rawText.trim().replace(/\s+/g, ' ');
  }

  private static isValidText(text: string): boolean {
    return text.length > 0 && text.length <= MAX_TODO_TEXT_LENGTH;
  }

  /** UUID nativo con respaldo para navegadores antiguos o contextos no seguros. */
  private static createId(): string {
    const cryptoObject: Crypto | undefined = globalThis.crypto;
    if (cryptoObject && typeof cryptoObject.randomUUID === 'function') {
      return cryptoObject.randomUUID();
    }
    return `t-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  }

  /** Obtiene localStorage si el navegador expone la propiedad (puede lanzar). */
  private static resolveDefaultStorage(): Storage | null {
    try {
      return globalThis.localStorage;
    } catch {
      return null;
    }
  }

  /** Sondeo de escritura real: modo privado, cuotas o bloqueos → false. */
  private static isStorageOperational(storage: Storage): boolean {
    try {
      const probeKey = '__todo_app_pro_probe__';
      storage.setItem(probeKey, 'ok');
      storage.removeItem(probeKey);
      return true;
    } catch {
      return false;
    }
  }

  /** Escritura segura: nunca lanza hacia la capa visual. */
  private persist(todos: readonly Todo[] = this.todos): void {
    if (this.storage === null) {
      return;
    }
    try {
      this.storage.setItem(TodoService.STORAGE_KEY, JSON.stringify(todos));
    } catch (error) {
      console.warn('[TodoService] No se pudo persistir el estado.', error);
    }
  }

  /**
   * Carga inicial con tres comportamientos:
   * 1. Sin almacenamiento → ejemplos en memoria (sin persistencia posible).
   * 2. Primera visita (clave ausente) → siembra 3 tareas de ejemplo y guarda.
   * 3. Estado existente → valida cada registro con type guards; si está
   *    corrupto, restaura los ejemplos en lugar de romper la aplicación.
   */
  private loadInitialTodos(): Todo[] {
    if (this.storage === null) {
      return TodoService.createSeedTodos();
    }

    let raw: string | null = null;
    try {
      raw = this.storage.getItem(TodoService.STORAGE_KEY);
    } catch (error) {
      console.warn('[TodoService] No se pudo leer localStorage.', error);
      return TodoService.createSeedTodos();
    }

    if (raw === null) {
      const seeds = TodoService.createSeedTodos();
      this.persist(seeds);
      return seeds;
    }

    try {
      const parsed: unknown = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        throw new Error('El estado guardado no es un array.');
      }
      const items: unknown[] = parsed;
      return items
        .filter(isTodo)
        .map((todo) => ({
          id: todo.id,
          text: TodoService.normalizeText(todo.text),
          completed: todo.completed,
          createdAt: todo.createdAt,
        }))
        .filter((todo) => TodoService.isValidText(todo.text));
    } catch (error) {
      console.warn('[TodoService] Estado corrupto: se restauran las tareas de ejemplo.', error);
      const seeds = TodoService.createSeedTodos();
      this.persist(seeds);
      return seeds;
    }
  }

  /** Tres tareas de ejemplo, precargadas únicamente en la primera visita. */
  private static createSeedTodos(): Todo[] {
    const now = Date.now();
    return [
      {
        id: TodoService.createId(),
        text: 'Añadir mi primera tarea desde el formulario ⬆️',
        completed: false,
        createdAt: now,
      },
      {
        id: TodoService.createId(),
        text: 'Hacer doble clic sobre una tarea para editarla ✏️',
        completed: false,
        createdAt: now + 1,
      },
      {
        id: TodoService.createId(),
        text: 'Marcar una tarea como completada ✅',
        completed: true,
        createdAt: now + 2,
      },
    ];
  }
}
