import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { Scene } from '@babylonjs/core/scene';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';

export function pointOnRoute(points: readonly Vector3[], distance: number): Vector3 {
  for (let i = 1; i < points.length; i++) {
    const length = Vector3.Distance(points[i - 1], points[i]);
    if (distance < length) return Vector3.Lerp(points[i - 1], points[i], Math.max(0, distance) / length);
    distance -= length;
  }
  return points[points.length - 1].clone();
}

export function parcelMotion<Route extends string>(
  scene: Scene,
  parcel: Mesh | TransformNode,
  routes: Record<Route, readonly Vector3[]>,
  speed: number,
) {
  const queue: Route[] = [];
  let route: Route | undefined;
  let distance = 0;
  let hidden = false;
  parcel.setEnabled(false);
  const observer = scene.onBeforeRenderObservable.add(() => {
    if (hidden) return;
    if (!route) {
      route = queue.shift();
      if (!route) return;
      distance = 0;
      parcel.position.copyFrom(routes[route][0]);
      parcel.setEnabled(true);
    }
    const points = routes[route];
    distance += Math.min(.05, scene.getEngine().getDeltaTime() / 1000) * speed;
    const next = pointOnRoute(points, distance);
    parcel.position.copyFrom(next);
    if (next.equals(points[points.length - 1])) {
      route = undefined;
      parcel.setEnabled(false);
    }
  });
  const clear = () => {
    route = undefined;
    queue.length = 0;
    parcel.setEnabled(false);
  };
  return {
    move(next: Route) { if (queue.length < 5) queue.push(next); },
    suspend(paused: boolean) { hidden = paused; },
    active: () => !!route && !hidden,
    clear,
    dispose() {
      clear();
      scene.onBeforeRenderObservable.remove(observer);
      parcel.dispose();
    },
  };
}
