/** One owned ordered connection, with explicit subscription and teardown. */
export interface MessageConnection<T> {
  readonly closed: boolean;
  send(message: T): void;
  subscribe(listener: (message: T) => void): () => void;
  onClose(listener: () => void): () => void;
  close(): void;
}
function endpoint<T>(write: (value: T) => void, disconnect: () => void) {
  type Listener = (value: T) => void;
  const messages = new Map<Listener, { listener: Listener; id: number }>();
  let generation = 0;
  const closing = new Set<() => void>();
  const inbox: T[] = [];
  let closed = false;
  function ensure() {
    if (closed) throw new Error("Connection closed");
  }
  function end(disconnectPeer = false) {
    if (closed) return;
    closed = true;
    messages.clear();
    inbox.length = 0;
    const callbacks = [...closing];
    closing.clear();
    if (disconnectPeer) callbacks.push(disconnect);
    const errors: unknown[] = [];
    for (const notify of callbacks) {
      try {
        notify();
      } catch (error) {
        errors.push(error);
      }
    }
    if (errors.length === 1) throw errors[0];
    if (errors.length)
      throw new AggregateError(errors, "Connection teardown failed");
  }
  const port: MessageConnection<T> = {
    get closed() {
      return closed;
    },
    subscribe(listener) {
      ensure();
      const entry = messages.get(listener) ?? { listener, id: ++generation };
      messages.set(listener, entry);
      return () => {
        if (messages.get(listener) === entry) messages.delete(listener);
      };
    },
    onClose(listener) {
      if (closed) listener();
      else closing.add(listener);
      return () => closing.delete(listener);
    },
    send(value) {
      ensure();
      write(value);
    },
    close() {
      end(true);
    },
  };
  return {
    port,
    end: () => end(),
    deliver(value: T) {
      if (closed) return;
      // Only the outer delivery drains. A reply can enqueue another frame
      // while listeners are still observing this one.
      if (inbox.push(value) > 1) return;
      let errors: unknown[] | undefined;
      try {
        for (let i = 0; i < inbox.length; i++) {
          const frame = inbox[i] as T;
          // Map iterators skip removals and append new registrations. Stop
          // at the first addition, including a removed and re-added callback.
          const cutoff = generation;
          for (const { listener, id } of messages.values()) {
            if (id > cutoff) break;
            try {
              listener(frame);
            } catch (error) {
              errors ??= [];
              errors.push(error);
            }
          }
          // Release consumed frames during long synchronous reply chains.
          if (i >= 63 && i + 1 >= inbox.length / 2) {
            inbox.splice(0, i + 1);
            i = -1;
          }
        }
      } finally {
        inbox.length = 0;
      }
      if (errors?.length === 1) throw errors[0];
      if (errors) throw new AggregateError(errors, "Message delivery failed");
    },
  };
}
/** Synchronous in-process link. The copier isolates the sender from receiver mutation. */
export function localPair<T>(
  copy: (message: T) => T,
): readonly [MessageConnection<T>, MessageConnection<T>] {
  const a = endpoint<T>(
    (v) => b.deliver(copy(v)),
    () => b.end(),
  );
  const b = endpoint<T>(
    (v) => a.deliver(copy(v)),
    () => a.end(),
  );
  return [a.port, b.port];
}
export interface TextSocket {
  readonly readyState: number;
  send(text: string): void;
  close(): void;
  addEventListener(
    type: "message",
    listener: (event: { data: unknown }) => void,
  ): void;
  addEventListener(type: "close", listener: () => void): void;
  removeEventListener(
    type: "message",
    listener: (event: { data: unknown }) => void,
  ): void;
  removeEventListener(type: "close", listener: () => void): void;
}
/** Own an already open socket. Unexpected binary frames close this text-only link. */
export function textConnection(socket: TextSocket): MessageConnection<string> {
  if (socket.readyState !== 1) throw new Error("Socket must be open");
  const channel = endpoint<string>(
    (value) => {
      if (socket.readyState !== 1) throw new Error("Socket is not open");
      socket.send(value);
    },
    () => {
      detach();
      socket.close();
    },
  );
  function onMessage(event: { data: unknown }) {
    if (typeof event.data !== "string") {
      channel.port.close();
      return;
    }
    channel.deliver(event.data);
  }
  function onClose() {
    detach();
    channel.end();
  }
  function detach() {
    socket.removeEventListener("message", onMessage);
    socket.removeEventListener("close", onClose);
  }
  socket.addEventListener("message", onMessage);
  socket.addEventListener("close", onClose);
  return channel.port;
}
