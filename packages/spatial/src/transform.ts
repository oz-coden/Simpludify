import { EngineError } from "@simpludify/foundation";
import {
  Component,
  type ComponentType,
  defineComponent,
} from "@simpludify/scene";

function finite(value: number, field: string): number {
  if (!Number.isFinite(value))
    throw new EngineError("INVALID_VALUE", `${field} must be finite`, {
      field,
    });
  return value;
}
export class Transform extends Component {
  static readonly type: ComponentType<Transform> =
    defineComponent<Transform>("Transform");
  readonly type: ComponentType<Transform> = Transform.type;
  x: number;
  y: number;
  rotation: number;
  scaleX: number;
  scaleY: number;
  constructor(
    options: {
      x?: number;
      y?: number;
      rotation?: number;
      scaleX?: number;
      scaleY?: number;
    } = {},
  ) {
    super();
    this.x = finite(options.x ?? 0, "x");
    this.y = finite(options.y ?? 0, "y");
    this.rotation = finite(options.rotation ?? 0, "rotation");
    this.scaleX = finite(options.scaleX ?? 1, "scaleX");
    this.scaleY = finite(options.scaleY ?? 1, "scaleY");
  }
}
