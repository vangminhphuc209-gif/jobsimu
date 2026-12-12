import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Material } from '@babylonjs/core/Materials/material';
import { PBRMetallicRoughnessMaterial } from '@babylonjs/core/Materials/PBR/pbrMetallicRoughnessMaterial';
import { Scene } from '@babylonjs/core/scene';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';

export function industrialMaterial(scene: Scene, name: string, color: string, metal: number, roughness: number) {
  const material = new PBRMetallicRoughnessMaterial(name, scene);
  material.baseColor = Color3.FromHexString(color);
  material.metallic = metal;
  material.roughness = roughness;
  return material;
}

export function industrialSurfaces(scene: Scene, normals: boolean) {
  const texture = (name: string) => new Texture(`./assets/textures/${name}`, scene);
  const surface = (name: string, tint: string, metal: number, roughness: number, u = 1, v = 1) => {
    const material = industrialMaterial(scene, name, tint, metal, roughness);
    const base = texture(`${name}-base.webp`);
    base.uScale = u;
    base.vScale = v;
    material.baseTexture = base;
    if (normals) {
      const normal = texture(`${name}-normal.webp`);
      normal.gammaSpace = false;
      normal.uScale = u;
      normal.vScale = v;
      material.normalTexture = normal;
    }
    return material;
  };

  const contact = new StandardMaterial('floor-contact-occlusion', scene);
  const occlusion = texture('contact.png');
  occlusion.hasAlpha = true;
  contact.diffuseTexture = occlusion;
  contact.emissiveTexture = occlusion;
  contact.useAlphaFromDiffuseTexture = true;
  contact.disableLighting = true;
  contact.transparencyMode = Material.MATERIAL_ALPHABLEND;
  contact.specularColor = Color3.Black();

  const barcode = new StandardMaterial('warehouse-barcode-label', scene);
  barcode.diffuseTexture = texture('carton-label.png');
  barcode.emissiveColor = new Color3(.17, .17, .17);
  barcode.specularColor = Color3.Black();

  return {
    concrete: surface('concrete', '#e7e4dc', 0, .93, 15, 11),
    wood: surface('wood', '#e1d6c3', 0, .83),
    kraft: surface('kraft', '#e2d4c5', 0, .89),
    steel: surface('steel', '#a8b3b4', .36, .53),
    contact,
    barcode,
  };
}

export type IndustrialSurfaces = ReturnType<typeof industrialSurfaces>;
