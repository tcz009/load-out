import * as THREE from 'three';

/**
 * How Jim takes the light. A soft key over the viewer's left shoulder and a cool edge from behind travel with the view,
 * so he keeps a modelled face and a clear outline on every job; their strength follows the job's own lamps. On his face,
 * light also creeps round the shadow edge and glows red through the ears, which is what makes skin look like skin.
 * It costs two extra lights on Jim's own pixels: no texture, pass or download.
 */
export interface JimStudio { key: { value: THREE.Color }; rim: { value: THREE.Color }; glint: { value: number }; ahead: { value: THREE.Vector3 }; crease: { value: THREE.Vector3 } }
export const jimStudio = (): JimStudio => ({ key: { value: new THREE.Color(0.9, 0.8, 0.67) }, rim: { value: new THREE.Color(0.6, 0.7, 0.9) }, glint: { value: 0.9 }, ahead: { value: new THREE.Vector3(0, 0, 1) }, crease: { value: new THREE.Vector3() } });

export const JIM_SKIN_DIFFUSE = 'reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );';
const STUDIO = `#include <lights_fragment_begin>
#ifdef USE_AOMAP
  float jimOpen = texture2D(aoMap, vAoMapUv).r;
#else
  float jimOpen = 1.0;
#endif
#ifdef TONE_MAPPING
  float jimLift = 1.0;
#else
  float jimLift = 1.6; // Forklift Frenzy draws without a film curve, which leaves a face under a brim too dark
#endif
{ IncidentLight jimLight; jimLight.visible = true;
  jimLight.color = jimKey * jimLift * (0.35 + 0.65 * jimOpen); jimLight.direction = normalize(vec3(-0.5, 0.55, 0.67));
  RE_Direct(jimLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
  jimLight.color = jimRim * jimLift * jimOpen * jimOpen; jimLight.direction = normalize(vec3(0.8, 0.32, -0.5));
  RE_Direct(jimLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight); }`;
/** The face sheet marks skin (half) and thin skin (most) in the channel a metal would use; none of him is metal. */
const SKIN_MARK = `#include <metalnessmap_fragment>
{ float skin = smoothstep(0.2, 0.42, metalnessFactor), thin = smoothstep(0.6, 0.8, metalnessFactor);
  jimWrap = skin * (vec3(0.38, 0.13, 0.07) + thin * vec3(0.55, 0.16, 0.06)); metalnessFactor = 0.0;
  jimEye = 1.0 - smoothstep(0.1, 0.18, roughnessFactor); jimWrap = mix(jimWrap, vec3(0.55), jimEye); }`;
const WRAPPED = `vec3 jimAround = 1.0 + jimWrap;
	reflectedLight.directDiffuse += max(vec3(0.0), (dot(geometryNormal, directLight.direction) + jimWrap) / (jimAround * jimAround)) * directLight.color * diffuseBRDF * ( 1.0 - F );`;
/**
 * One round highlight on each eye, on the same side of both. It belongs to his head and the viewer, so it stays put while
 * the eye turns under it. The lamps' own reflections, a dot for each lamp, are left off the eyes.
 */
const GLINT = `#include <emissivemap_fragment>
{ vec3 front = normalize(mix(normalize(vViewPosition), normalize((viewMatrix * vec4(jimAhead, 0.0)).xyz), 0.8));
  float spot = distance(normalize(vNormal), normalize(front + vec3(0.15, 0.18, 0.0)));
  totalEmissiveRadiance += jimEye * jimGlint * (1.0 - smoothstep(0.1, 0.14, spot)); }`;
const CLEAR_EYES = `#include <lights_fragment_end>
reflectedLight.directSpecular *= 1.0 - jimEye; reflectedLight.indirectSpecular *= 1.0 - jimEye; reflectedLight.indirectDiffuse *= 1.0 + 0.35 * jimEye;`;
/** Lines that come and go with his face, one to a colour of the crease sheet: red for the wink, green for the grin, blue for raised brows. */
const CREASES = `#include <normal_fragment_maps>
{ float fold = dot(texture2D(emissiveMap, vEmissiveMapUv).rgb, jimCrease);
  vec3 across = dFdx(-vViewPosition), along = dFdy(-vViewPosition), r1 = cross(along, normal), r2 = cross(normal, across);
  float area = dot(across, r1);
  vec3 slope = sign(area) * (dFdx(fold) * r1 + dFdy(fold) * r2) * -0.0026;
  normal = normalize(abs(area) * normal - slope);
  diffuseColor.rgb *= 1.0 - clamp(fold, 0.0, 1.0) * vec3(0.30, 0.46, 0.50); }`;
/** Crew kits recolour only the orange vest cloth and the pale hard hat. */
const KIT = {
  vest: `{ vec3 c = diffuseColor.rgb; float r = max(c.r, 0.0001);
  float cloth = (1.0 - smoothstep(0.04, 0.07, c.b / r)) * (1.0 - smoothstep(0.19, 0.27, c.g / r)) * smoothstep(0.08, 0.2, c.r);
  diffuseColor.rgb = mix(c, jimKit * c.r, cloth); }`,
  hat: `{ vec3 c = diffuseColor.rgb; float top = max(c.r, max(c.g, c.b)), low = min(c.r, min(c.g, c.b));
  float shell = (1.0 - smoothstep(0.2, 0.35, (top - low) / max(top, 0.0001))) * smoothstep(0.12, 0.22, top);
  diffuseColor.rgb = mix(c, jimKit * min(1.0, c.g / 0.52), shell); }`,
};

export function dressJim(source: THREE.MeshStandardMaterial, studio: JimStudio, kit?: { part: keyof typeof KIT; colour: string }): THREE.MeshStandardMaterial {
  const material = source.clone(), face = source.name === 'Jim_Face', cloth = kit && new THREE.Color(kit.colour);
  if (kit) material.userData.crewKit = `${kit.part}:${kit.colour}`;
  material.customProgramCacheKey = () => `jim-${face ? 'face' : kit?.part ?? 'plain'}`;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { jimKey: studio.key, jimRim: studio.rim }, face && { jimGlint: studio.glint, jimAhead: studio.ahead, jimCrease: studio.crease }, cloth && { jimKit: { value: cloth } });
    let code = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform vec3 jimKey;\nuniform vec3 jimRim;${kit ? '\nuniform vec3 jimKit;' : ''}${face ? '\nuniform float jimGlint;\nuniform vec3 jimAhead;\nfloat jimEye = 0.0;\nuniform vec3 jimCrease;\nvec3 jimWrap = vec3(0.0);' : ''}`)
      .replace('#include <lights_fragment_begin>', STUDIO);
    if (kit) code = code.replace('#include <map_fragment>', `#include <map_fragment>\n${KIT[kit.part]}`);
    if (face) code = code.replace('#include <metalnessmap_fragment>', SKIN_MARK).replace('#include <emissivemap_fragment>', GLINT).replace('#include <normal_fragment_maps>', CREASES).replace('#include <lights_fragment_end>', CLEAR_EYES)
      .replace('#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment.replace(JIM_SKIN_DIFFUSE, WRAPPED));
    shader.fragmentShader = code;
  };
  return material;
}
