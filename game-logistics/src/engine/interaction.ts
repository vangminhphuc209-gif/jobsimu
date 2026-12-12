import '@babylonjs/core/Culling/ray';
import { Scene } from '@babylonjs/core/scene';
import { InteractableMetadata } from '../world/layoutData';

export function raycastInteractable(scene: Scene, maxDistance = 2.6): InteractableMetadata | null {
  const cam = scene.activeCamera;
  if (!cam) return null;

  const ray = cam.getForwardRay(maxDistance);
  const hit = scene.pickWithRay(ray, (mesh) => {
    if (!mesh.isEnabled()) return false;
    // Allow walls/colliders to block raycast so player cannot interact through walls
    if (mesh.checkCollisions) return true;
    return !!(mesh.metadata && (mesh.metadata as InteractableMetadata).interactId);
  });

  if (!hit || !hit.hit || !hit.pickedMesh) return null;
  const meta = hit.pickedMesh.metadata as InteractableMetadata | undefined;
  if (!meta || !meta.interactId) return null;
  return meta;
}
