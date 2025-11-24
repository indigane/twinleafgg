import { Observable, Subject } from 'rxjs';

// A simple utility for generating unique IDs for requests
function generateId() {
  return Math.random().toString(36).substring(2, 15);
}

interface WorkerMessage<T> {
  id: string;
  message: string;
  data?: T;
}

interface WorkerResponse<R> {
  id: string;
  data?: R;
  error?: any;
}

export class LocalSocket {
  private worker: Worker;
  private listeners: Map<string, ((data: any) => void)[]> = new Map();
  private responseSubjects: Map<string, Subject<any>> = new Map();

  public setWorker(worker: Worker): void {
    this.worker = worker;
    this.worker.onmessage = this.handleWorkerMessage.bind(this);
  }

  private handleWorkerMessage({ data }: MessageEvent): void {
    // Check if this is a response to a specific emit request
    if (data.id && this.responseSubjects.has(data.id)) {
      const subject = this.responseSubjects.get(data.id);
      if (subject) {
        data.error ? subject.error(data.error) : subject.next(data.data);
        subject.complete();
        this.responseSubjects.delete(data.id);
      }
    } else if (data.event) {
      // This is a broadcast event from the worker (e.g., state update)
      this.invokeListeners(data.event, data.data);
    }
  }

  public on<T>(event: string, fn: (data: T) => void): void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, []);
    }
    this.listeners.get(event)!.push(fn);
  }

  public off(event?: string, fn?: Function): void {
    if (!event) {
      this.listeners.clear();
      return;
    }

    if (!this.listeners.has(event)) {
      return;
    }

    if (fn) {
      const filteredListeners = this.listeners.get(event)!.filter(l => l !== fn);
      if (filteredListeners.length > 0) {
        this.listeners.set(event, filteredListeners);
      } else {
        this.listeners.delete(event);
      }
    } else {
      this.listeners.delete(event);
    }
  }

  public emit<T, R>(message: string, data?: T): Observable<R> {
    const id = generateId();
    const subject = new Subject<R>();
    this.responseSubjects.set(id, subject);

    const workerMessage: WorkerMessage<T> = { id, message, data };

    if (this.worker) {
      this.worker.postMessage(workerMessage);
    } else {
      console.warn('[LocalSocket] Worker not initialized. Emit will not be sent.');
      // The Observable will not complete, simulating a hung request
    }

    return subject.asObservable();
  }

  private invokeListeners<T>(event: string, data: T): void {
    if (this.listeners.has(event)) {
      this.listeners.get(event)!.forEach(fn => fn(data));
    }
  }
}
