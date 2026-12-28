/**
 * The app's pop-up notices: errors from anywhere show at the top of the window, over everything,
 * rather than as a line in the page where they happened. A notice closes by itself after a while,
 * or with its close button; the same message again shows once, for longer.
 */

export interface Notice {
  id: number;
  message: string;
}

const SHOWN_MS = 6_000;

class Notices {
  list = $state<Notice[]>([]);
  /** Counts notices that appeared, so the layer can come back on top for each new one. */
  raised = $state(0);
  #next = 1;
  #timers = new Map<number, ReturnType<typeof setTimeout>>();

  /** Shows `message`; a notice already showing it starts its time again. */
  show(message: string) {
    const same = this.list.find((notice) => notice.message === message);
    const notice = same ?? { id: this.#next++, message };
    if (!same) {
      this.list = [...this.list, notice];
      this.raised++;
    }
    clearTimeout(this.#timers.get(notice.id));
    this.#timers.set(
      notice.id,
      setTimeout(() => this.dismiss(notice.id), SHOWN_MS),
    );
  }

  dismiss(id: number) {
    clearTimeout(this.#timers.get(id));
    this.#timers.delete(id);
    this.list = this.list.filter((notice) => notice.id !== id);
  }

  /** Stops a notice closing while the pointer is on it, so it can be read; `resume` restarts it. */
  hold(id: number) {
    clearTimeout(this.#timers.get(id));
  }

  resume(id: number) {
    const notice = this.list.find((entry) => entry.id === id);
    if (notice) this.show(notice.message);
  }
}

export const notices = new Notices();

/** Shows what went wrong: the error's own message, or `fallback` when it has none. */
export function showError(cause: unknown, fallback: string) {
  notices.show(cause instanceof Error && cause.message ? cause.message : fallback);
}
