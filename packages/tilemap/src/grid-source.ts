/** Fixed-size model. Tilemaps copy cells at construction. GridView reads them on refresh. */
export interface GridSource<T> {
  readonly width: number;
  readonly height: number;
  get(x: number, y: number): T;
}
export function isGridSource<T>(
  input: GridSource<T> | readonly (readonly T[])[],
): input is GridSource<T> {
  return (
    !!input &&
    !Array.isArray(input) &&
    typeof (input as GridSource<T>).get === "function"
  );
}
