/**
 * ============================================================================
 * PUNTO DE ENTRADA — Composition Root
 * ============================================================================
 * Cablea las capas: Datos → Lógica (TodoService) → Visual (TodoUI).
 * Se carga como módulo ES nativo (<script type="module">), que el navegador
 * ejecuta de forma diferida; aun así se cubre el caso `readyState === 'loading'`.
 */
import { TodoService } from './services/todo.service.js';
import { TodoUI } from './ui/todo.ui.js';

function bootstrap(): void {
  const service = new TodoService();
  new TodoUI(service);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap, { once: true });
} else {
  bootstrap();
}
