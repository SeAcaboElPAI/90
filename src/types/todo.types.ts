/**
 * ============================================================================
 * CAPA DE DATOS ("Despensa") — Contratos del dominio
 * ============================================================================
 * Define las entidades y tipos compartidos por todas las capas.
 * No contiene lógica de negocio ni dependencias del DOM.
 * Tipado 100% estricto: sin `any`, validación en runtime con type guards.
 */

/** Entidad principal del dominio: una tarea de la lista. */
export interface Todo {
  /** Identificador único e inmutable (UUID o equivalente). */
  readonly id: string;
  /** Texto visible, normalizado (sin espacios sobrantes). */
  text: string;
  /** Indica si la tarea está completada. */
  completed: boolean;
  /** Fecha de creación en milisegundos epoch. */
  readonly createdAt: number;
}

/** Filtros disponibles para la vista de la lista. */
export type FilterType = 'all' | 'pending' | 'completed';

/** Longitud máxima permitida para el texto de una tarea. */
export const MAX_TODO_TEXT_LENGTH = 200;

/** Valores válidos de filtro, disponibles también en tiempo de ejecución. */
export const FILTER_VALUES: readonly FilterType[] = ['all', 'pending', 'completed'];

/** Type guard: comprueba que un valor desconocido es un FilterType válido. */
export function isFilterType(value: unknown): value is FilterType {
  return typeof value === 'string' && (FILTER_VALUES as readonly string[]).includes(value);
}

/**
 * Type guard: valida la estructura de un Todo procedente de fuentes no fiables
 * (por ejemplo, JSON restaurado desde localStorage tras una manipulación manual).
 */
export function isTodo(value: unknown): value is Todo {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate['id'] === 'string' &&
    candidate['id'].length > 0 &&
    typeof candidate['text'] === 'string' &&
    typeof candidate['completed'] === 'boolean' &&
    typeof candidate['createdAt'] === 'number' &&
    Number.isFinite(candidate['createdAt'])
  );
}
