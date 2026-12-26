/** One owned ordered connection, with explicit subscription and teardown. */
export interface MessageConnection<T> {
  readonly closed: boolean;
  send(message: T): void;
  subscribe(listener: (message: T) => void): () => void;
  onClose(listener: () => void): () => void;
  close(): void;
}
function endpoint<T>(write: (value: T) => void, disconnect: () => void) {
  const messages = new Set<(value: T) => void>(),
    closing = new Set<() => void>();
  let closed = false;
  function ensure() {
    if (closed) throw new Error("Connection closed");
  }
  function end() {
    if (closed) return;
    closed = true;
    messages.clear();
    const callbacks = [...closing];
    closing.clear();
    for (const notify of callbacks) notify();
  }
  const port: MessageConnection<T> = {
    get closed() {
      return closed;
    },
    subscribe(listener) {
      ensure();
      messages.add(listener);
      return () => messages.delete(listener);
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
      if (!closed)
        try {
          end();
        } finally {
          disconnect();
        }
    },
  };
  return {
    port,
    end,
    deliver(value: T) {
      for (const listener of [...messages])
        if (messages.has(listener)) listener(value);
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
