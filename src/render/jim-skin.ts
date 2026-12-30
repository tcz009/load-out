import * as THREE from 'three';
import { PAINTED_EYES, PAINTED_PARTS, type PaintedFace } from './painted-eyes';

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
/** A crew person's own eyes, from their model file: for each eye the iris at rest, the middle and the half size, in metres where they stand; the iris's size and pupil share; its colour. */
export interface LiveFace { eyes?: [number, number, number, number, number, number][]; iris?: [number, number]; colour?: [number, number, number] }
/** Where each eye has moved to from rest (metres, their left eye first; eye-aim.ts decides) and how their head has turned from the way the model was made. */
export interface LiveEyes { slide: { value: [THREE.Vector2, THREE.Vector2] }; head: { value: THREE.Matrix4 } }
export const liveEyes = (): LiveEyes => ({ slide: { value: [new THREE.Vector2(), new THREE.Vector2()] }, head: { value: new THREE.Matrix4() } });
/**
 * Eyes that move. The model carries only the white; iris, pupil, lid shade and sparkle are drawn here, by place on the resting
 * face. The iris lies a little behind the surface, so it shifts as you move round it, and the sparkle stays with the light.
 */
const LIVE_EYES = `
if (jimEye > 0.01) {
  bool left = distance(vRest.xy, liveAt[0].zw) < distance(vRest.xy, liveAt[1].zw); vec4 at = left ? liveAt[0] : liveAt[1]; vec2 size = left ? liveSize[0] : liveSize[1], liveGaze = left ? liveSlide[0] : liveSlide[1];
  vec3 look = normalize(transpose(mat3(viewMatrix) * mat3(liveHead)) * normalize(vViewPosition));
  vec2 on = vRest.xy - at.xy - liveGaze, deep = (on - look.xy / max(look.z, 0.4) * liveIris.x * 0.2) / liveIris.x;
  float r = length(deep), turn = atan(deep.y, deep.x), top = (vRest.y - at.w) / size.y, across = (vRest.x - at.z) / size.x;
  vec3 iris = liveColour * (0.62 + 0.5 * smoothstep(0.42, 0.72, r) + 0.12 * sin(turn * 23.0) + 0.08 * sin(turn * 41.0)) * (1.05 + 0.95 * smoothstep(0.1, -0.75, deep.y) - 0.35 * smoothstep(0.0, 0.9, deep.y));
  iris *= 1.0 - 0.88 * smoothstep(0.74, 0.98, r); iris = mix(vec3(0.004), iris, smoothstep(liveIris.y - 0.05, liveIris.y + 0.05, r));
  vec3 ball = mix(diffuseColor.rgb, iris, 1.0 - smoothstep(0.93, 1.04, r));
  ball *= (1.0 - 0.5 * smoothstep(0.1, 1.05, top)) * (1.0 - 0.22 * smoothstep(0.45, 1.0, abs(across))) * (1.0 - 0.1 * smoothstep(-0.5, -1.0, top));
  diffuseColor.rgb = mix(diffuseColor.rgb, ball, jimEye);
  vec2 spot = (vRest.xy - at.xy - liveGaze * 0.45) / liveIris.x;
  totalEmissiveRadiance += jimEye * jimGlint * ((1.0 - smoothstep(0.2, 0.27, distance(spot, vec2(-0.3, 0.36)))) + 0.3 * (1.0 - smoothstep(0.06, 0.16, distance(spot, vec2(0.34, -0.34)))));
}`;
/** Crew kits recolour only the orange vest cloth and the pale hard hat. */
const KIT = {
  vest: `{ vec3 c = diffuseColor.rgb; float r = max(c.r, 0.0001);
  float cloth = (1.0 - smoothstep(0.04, 0.07, c.b / r)) * (1.0 - smoothstep(0.19, 0.27, c.g / r)) * smoothstep(0.08, 0.2, c.r);
  diffuseColor.rgb = mix(c, jimKit * c.r, cloth); }`,
  hat: `{ vec3 c = diffuseColor.rgb; float top = max(c.r, max(c.g, c.b)), low = min(c.r, min(c.g, c.b));
  float shell = (1.0 - smoothstep(0.2, 0.35, (top - low) / max(top, 0.0001))) * smoothstep(0.12, 0.22, top);
  diffuseColor.rgb = mix(c, jimKit * min(1.0, c.g / 0.52), shell); }`,
};

const places = (eyes: NonNullable<LiveFace['eyes']>) => ({ liveAt: { value: eyes.map((e) => new THREE.Vector4(e[0], e[1], e[2], e[3])) }, liveSize: { value: eyes.map((e) => new THREE.Vector2(e[4], e[5])) } });

export function dressJim(source: THREE.MeshStandardMaterial, studio: JimStudio, kit?: { part: keyof typeof KIT; colour: string }, eyes?: LiveEyes, painted?: PaintedFace | null): THREE.MeshStandardMaterial {
  const material = source.clone(), face = source.name === 'Jim_Face', cloth = kit && new THREE.Color(kit.colour), live = eyes && (source.userData.live as LiveFace | undefined), seeing = live?.eyes;
  if (kit) material.userData.crewKit = `${kit.part}:${kit.colour}`;
  material.customProgramCacheKey = () => `jim-${face ? 'face' : live ? (seeing ? 'live' : 'skin') : painted ? 'painted' : kit?.part ?? 'plain'}`;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { jimKey: studio.key, jimRim: studio.rim }, face && { jimGlint: studio.glint, jimAhead: studio.ahead, jimCrease: studio.crease }, cloth && { jimKit: { value: cloth } }, live && { jimGlint: studio.glint },
      seeing && { ...places(seeing), liveIris: { value: new THREE.Vector2(...live!.iris!) }, liveColour: { value: new THREE.Vector3(...live!.colour!) }, liveSlide: eyes!.slide, liveHead: eyes!.head },
      painted && eyes && { ...places(painted.eyes), liveIris: { value: new THREE.Vector2(painted.radius, 0) }, liveShine: { value: new THREE.Vector2(...painted.shine) }, liveSlide: eyes.slide, liveCopy: { value: painted.copy } });
    let code = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform vec3 jimKey;\nuniform vec3 jimRim;${kit ? '\nuniform vec3 jimKit;' : ''}${face ? '\nuniform float jimGlint;\nuniform vec3 jimAhead;\nfloat jimEye = 0.0;\nuniform vec3 jimCrease;\nvec3 jimWrap = vec3(0.0);' : ''}`)
      .replace('#include <lights_fragment_begin>', STUDIO);
    if (kit) code = code.replace('#include <map_fragment>', `#include <map_fragment>\n${KIT[kit.part]}`);
    if (face) code = code.replace('#include <metalnessmap_fragment>', SKIN_MARK).replace('#include <emissivemap_fragment>', GLINT).replace('#include <normal_fragment_maps>', CREASES).replace('#include <lights_fragment_end>', CLEAR_EYES)
      .replace('#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment.replace(JIM_SKIN_DIFFUSE, WRAPPED));
    if (live) {
      code = code.replace('#include <common>', `#include <common>\nuniform float jimGlint;\nfloat jimEye = 0.0;\nvec3 jimWrap = vec3(0.0);${seeing ? '\nvarying vec3 vRest;\nuniform vec4 liveAt[2];\nuniform vec2 liveSize[2];\nuniform vec2 liveIris;\nuniform vec3 liveColour;\nuniform vec2 liveSlide[2];\nuniform mat4 liveHead;' : ''}`)
        .replace('#include <metalnessmap_fragment>', SKIN_MARK + (seeing ? LIVE_EYES : '')).replace('#include <lights_fragment_end>', CLEAR_EYES)
        .replace('#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment.replace(JIM_SKIN_DIFFUSE, WRAPPED));
    }
    if (painted) code = code.replace('#include <common>', '#include <common>' + PAINTED_PARTS).replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>' + PAINTED_EYES);
    if (seeing || painted) shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;');
    shader.fragmentShader = code;
  };
  return material;
}
