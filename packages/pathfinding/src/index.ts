export type RouteOptions<T> = {
  neighbors: (node: T) => Iterable<T>;
  key?: (node: T) => unknown;
  maxVisits?: number;
} & (
  | { algorithm?: "bfs" }
  | { algorithm: "dijkstra"; cost: (from: T, to: T) => number }
  | {
      algorithm: "astar";
      cost: (from: T, to: T) => number;
      heuristic: (node: T, goal: T) => number;
    }
);
interface Entry<T> {
  node: T;
  parent: Entry<T> | undefined;
  priority: number;
  cost: number;
  order: number;
}
function before<T>(a: Entry<T>, b: Entry<T>) {
  return (
    a.priority < b.priority || (a.priority === b.priority && a.order < b.order)
  );
}
// A stable binary heap for weighted routes. BFS uses an indexed FIFO instead.
class Frontier<T> {
  private items: Entry<T>[] = [];
  push(entry: Entry<T>) {
    const a = this.items;
    let i = a.length;
    while (i > 0) {
      const p = (i - 1) >>> 1;
      const parent = a[p];
      if (!parent || !before(entry, parent)) break;
      a[i] = parent;
      i = p;
    }
    a[i] = entry;
  }
  pop() {
    const a = this.items,
      first = a[0],
      last = a.pop();
    if (last && a.length) {
      let i = 0;
      while (i * 2 + 1 < a.length) {
        let child = i * 2 + 1;
        let next = a[child];
        if (!next) break;
        const right = a[child + 1];
        if (right && before(right, next)) {
          child++;
          next = right;
        }
        if (!before(next, last)) break;
        a[i] = next;
        i = child;
      }
      a[i] = last;
    }
    return first;
  }
}
function checked(n: number) {
  if (!Number.isFinite(n) || n < 0)
    throw new RangeError("Expected finite non-negative route cost or estimate");
  return n;
}
/** Steps exclude the start. Return null if unreachable. Use an admissible A* estimate. */
export function findRoute<T>(
  start: T,
  goal: T,
  options: RouteOptions<T>,
): { steps: T[]; cost: number; visits: number } | null {
  const { key = (n: T) => n, maxVisits = Number.MAX_SAFE_INTEGER } = options;
  if (!Number.isSafeInteger(maxVisits) || maxVisits < 1)
    throw new RangeError("Invalid maxVisits");
  const target = key(goal),
    best = new Map<unknown, number>();
  const heap =
    options.algorithm === "bfs" || options.algorithm === undefined
      ? undefined
      : new Frontier<T>();
  const queue: Entry<T>[] = [];
  let head = 0,
    visits = 0,
    order = 0;
  function enqueue(node: T, parent?: Entry<T>) {
    const id = key(node);
    const cost = parent
      ? checked(
          parent.cost +
            (options.algorithm === "astar" || options.algorithm === "dijkstra"
              ? checked(options.cost(parent.node, node))
              : 1),
        )
      : 0;
    if (cost >= (best.get(id) ?? Infinity)) return;
    best.set(id, cost);
    const priority =
      options.algorithm === "astar"
        ? checked(cost + checked(options.heuristic(node, goal)))
        : cost;
    const entry = { node, parent, priority, cost, order: order++ };
    if (heap) heap.push(entry);
    else queue.push(entry);
  }
  enqueue(start);
  for (;;) {
    const current = heap ? heap.pop() : queue[head++];
    if (!current) return null;
    const id = key(current.node);
    if (current.cost !== best.get(id)) continue;
    if (++visits > maxVisits)
      throw new RangeError("Route visit limit exceeded");
    if (id === target || (Number.isNaN(id) && Number.isNaN(target))) {
      const steps: T[] = [];
      for (let e = current; e.parent; e = e.parent) steps.push(e.node);
      return { steps: steps.reverse(), cost: current.cost, visits };
    }
    for (const next of options.neighbors(current.node)) enqueue(next, current);
  }
}

export * from "./grid-route";
