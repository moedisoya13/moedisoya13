// Painted fighters as skinned quad Gaussian splats (tools/mesh/splats.py).
//
// A character is a cloud of oriented discs (surfels) on his skin: each has a centre, two tangent axes and its bones'
// weights. One instanced quad per splat is skinned in the vertex shader from the rig's bone texture; the fragment shader
// gives it a Gaussian footprint. They are drawn opaque with depth (the outer falloff is dithered, and a fragment sinks
// with its distance from the splat's centre, so of two overlapping splats the nearer centre wins): no sorting, no
// blending, and they sit in the scene's depth, fog and shadow map like any mesh.
//
// Three files beside the page (splats_<name>.json · .bin.gz · _atlas.webp): the meta, the splats one array after another
// (centre uint16 x3 in the box lo..hi, axes int8 x6 times R, atlas place uint16 x2 in 1/16 texel, 2x2 map int8 x4 in
// jmax texels, bones uint8 x4, weights uint8 x4 summing to 255), and the atlas the paint is drawn in. A point of a disc
// reads the atlas where its centre's place plus the 2x2 map of its offset falls: the surface under it, as drawn there.
// Drawn as the Python QC draws them (splats.py render): opaque, cut where the Gaussian has faded (dithered by the
// pixel), each fragment sunk by `sink` of its splat's radius times r^2, the atlas filtered as stored (sRGB) and
// decoded after. The skeleton is the meta's: bones and parents (pixel-boxer's 22 joints and a root), the rest pose
// `ref`, the statue's `bind` (three.js Euler XYZ, 3 axes) and `lift`; `mass` is each bone's (tools/mesh/model.py).
// Format 2 (meta `v` 2, 36 bytes a splat: tools/mesh/model.py's fighters) adds after the weights each bone's weight
// change over one radius along U and along V (int8 x4 each, / 127), and the meta lists the `deform` bones (src/rig.ts
// sets them from the control bones); the splats' bone indices count the control bones and then the deform bones.
// Format 3 (`v` 3, 52 bytes a splat) is format 2 with eight bones: the bones, weights and both changes are x8, the bones
// that weigh most over the disc first. (With four, a disc where many bones meet moved a little otherwise than the skin
// under it, and the skin tore open: tools/mesh/holes_qc.py.)
import * as THREE from 'three';

/** a deform bone (tools/mesh/model.py): not animated; each frame set from the control bones by its rule. twist: at its
 *  limb's joint, the limb's swing from its bind and `t` of its twist about its own length; curl: a finger bone turned
 *  toward the palm by `curl` (a quaternion [x, y, z, w]) times how closed the fist is; girdle: the shoulder blade, riding
 *  with its clavicle (`of`, its parent) without a turn of its own. */
export interface DeformBone { name: string; parent: string; of: string; rule: 'twist' | 'curl' | 'girdle'; t?: number; ref: [number, number, number]; curl?: [number, number, number, number] }
export interface MeshSplatMeta {
  name: string; n: number; lo: number[]; hi: number[]; R: number; sink: number; cut: [number, number]; jmax: number; atlas: [number, number];
  bones: string[]; parent: Record<string, string>; ref: Record<string, [number, number, number]>; bind: Record<string, [number, number, number]>; lift: number;
  v?: number; deform?: DeformBone[];
  /** all that moves (kg), and per bone its kg, its share in hundredths, and its middle in its own frame (from its joint) */
  mass?: { kg: number; bones: Record<string, { kg: number; score: number; com: [number, number, number] }> };
  /** the lowest point of each shoe as he rests (m), and the head and the gloves as balls in their bones' own frames */
  shape?: { sole: Record<string, number>; balls: Record<string, { bone: string; c: [number, number, number]; r: number }> };
}
/** the light's own files for a fighter (tools/mesh/light.py): the paint without its painter's shade */
export interface MeshLight { paint: THREE.Texture; bend: THREE.DataTexture }
export interface MeshSplatAsset { format: 'mesh'; meta: MeshSplatMeta; geometry: THREE.InstancedBufferGeometry; atlas: THREE.Texture; light?: MeshLight }

const meshAssets = new Map<string, MeshSplatAsset>();
const meshLoading = new Map<string, Promise<MeshSplatAsset>>();

async function fetched(url: string) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`splats: ${url}: ${r.status} ${r.statusText}`);
  return r;
}
async function inflate(buf: ArrayBuffer): Promise<ArrayBuffer> {
  const b = new Uint8Array(buf);
  if (b[0] !== 0x1f || b[1] !== 0x8b) return buf;                    // (a server that sent it gzip-encoded: inflated already)
  return new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

function atlasTexture(img: ImageBitmap) {
  const t = new THREE.Texture(img);
  t.colorSpace = THREE.NoColorSpace;                                  // (filtered as stored, decoded in the shader: as the QC)
  t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.flipY = false; t.needsUpdate = true;
  return t;
}

/** Load a model's splats from `base` (once; concurrent calls share the load). `bin`: the splats' file's ending (gzip or
 *  not, read either way; the catalogue ships them as plain `.bin`). */
export function loadMeshSplats(name: string, base = '/splats/', bin = '.bin.gz'): Promise<MeshSplatAsset> {
  let p = meshLoading.get(name);
  if (!p) {
    p = (async () => {
      const [meta, buf, img] = await Promise.all([
        fetched(`${base}splats_${name}.json`).then((r) => r.json() as Promise<MeshSplatMeta>),
        fetched(`${base}splats_${name}${bin}`).then((r) => r.arrayBuffer()).then(inflate),
        fetched(`${base}splats_${name}_atlas.webp`).then((r) => r.blob()).then((b) => createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })),
      ]);
      const n = meta.n, v = meta.v ?? 1, K = v >= 3 ? 8 : 4, each = 20 + K * (v >= 2 ? 4 : 2);
      if (buf.byteLength !== n * each) throw new Error(`splats ${name}: ${buf.byteLength} bytes for ${n} splats (${each} each)`);
      let off = 0;
      const take = (bytes: number) => { const o = off; off += bytes; return buf.slice(o, o + bytes); };
      const pos = new Uint16Array(take(n * 6)), axes = new Int8Array(take(n * 6)), uv = new Uint16Array(take(n * 4)), map = new Int8Array(take(n * 4));
      const si = new Uint8Array(take(n * K)), sw = new Uint8Array(take(n * K));
      const gu = v >= 2 ? new Int8Array(take(n * K)) : new Int8Array(n * K), gv = v >= 2 ? new Int8Array(take(n * K)) : new Int8Array(n * K);
      const axU = new Int8Array(n * 3), axV = new Int8Array(n * 3);
      for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) { axU[i * 3 + a] = axes[i * 6 + a]; axV[i * 3 + a] = axes[i * 6 + 3 + a]; }
      const g = new THREE.InstancedBufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
      g.setIndex([0, 1, 2, 0, 2, 3]);
      g.setAttribute('center', new THREE.InstancedBufferAttribute(pos, 3, true));
      g.setAttribute('axU', new THREE.InstancedBufferAttribute(axU, 3, true));
      g.setAttribute('axV', new THREE.InstancedBufferAttribute(axV, 3, true));
      g.setAttribute('atlasAt', new THREE.InstancedBufferAttribute(uv, 2, false));
      g.setAttribute('atlasMap', new THREE.InstancedBufferAttribute(map, 4, true));
      // the bones by fours: the first four, and format 3's other four (skinIndex2 ...)
      for (const [key, a, unit] of [['skinIndex', si, false], ['skinWeight', sw, true], ['skinGradU', gu, true], ['skinGradV', gv, true]] as const) {
        const all = new THREE.InstancedInterleavedBuffer(a, K);
        g.setAttribute(key, new THREE.InterleavedBufferAttribute(all, 4, 0, unit));
        if (K === 8) g.setAttribute(key + '2', new THREE.InterleavedBufferAttribute(all, 4, 4, unit));
      }
      g.instanceCount = n;
      const a: MeshSplatAsset = { format: 'mesh', meta, geometry: g, atlas: atlasTexture(img) };
      meshAssets.set(name, a);
      return a;
    })();
    meshLoading.set(name, p);
    p.catch(() => meshLoading.delete(name));
  }
  return p;
}

const LIGHT_WIDE = 2048;
/** The light's files for loaded splats (tools/mesh/light.py, public/light; `at`: their path without the endings): the
 *  paint without its painter's shade, and per splat the surface's bend under the disc and its part. A material made of the
 *  asset after this can be lit (setLook); until then, and in the look `painted`, it draws the painter's paint as it is. */
export async function loadMeshLight(asset: MeshSplatAsset, at = `/light/light_${asset.meta.name}`, bin = '.bin.gz'): Promise<MeshLight> {
  if (asset.light) return asset.light;
  const [buf, img] = await Promise.all([
    fetched(`${at}${bin}`).then((r) => r.arrayBuffer()).then(inflate),
    fetched(`${at}_paint.webp`).then((r) => r.blob()).then((b) => createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })),
  ]);
  const n = asset.meta.n;
  if (buf.byteLength !== n * 7) throw new Error(`light ${at}: ${buf.byteLength} bytes for ${n} splats (7 each)`);
  if (img.width !== asset.meta.atlas[0] || img.height !== asset.meta.atlas[1]) throw new Error(`light ${at}: the paint is not the atlas's size`);
  // (a texture, two texels a splat, read by the splat's number: with the eight bones' the splats have fourteen
  //  attributes of the sixteen WebGL 2 promises, and a browser may keep some of those)
  const H = Math.ceil((n * 2) / LIGHT_WIDE), px = new Uint8Array(LIGHT_WIDE * H * 4), src = new Uint8Array(buf);
  for (let i = 0; i < n; i++) px.set(src.subarray(i * 7, i * 7 + 7), i * 8);
  const bend = new THREE.DataTexture(px, LIGHT_WIDE, H, THREE.RGBAFormat, THREE.UnsignedByteType);
  bend.minFilter = THREE.NearestFilter; bend.magFilter = THREE.NearestFilter; bend.needsUpdate = true;
  return (asset.light = { paint: atlasTexture(img), bend });
}

export function meshSplatAsset(name: string): MeshSplatAsset {
  const a = meshAssets.get(name);
  if (!a) throw new Error(`splat model "${name}" is not loaded (await loadMeshSplats() first)`);
  return a;
}

const MESH_SKIN_VS = /* glsl */ `
uniform highp sampler2D boneTexture;
uniform vec3 uLo; uniform vec3 uSpan; uniform float uR; uniform float uScale;
attribute vec3 center; attribute vec3 axU; attribute vec3 axV; attribute vec4 skinIndex; attribute vec4 skinWeight;
attribute vec4 skinGradU; attribute vec4 skinGradV;
#ifdef BONES8
attribute vec4 skinIndex2; attribute vec4 skinWeight2; attribute vec4 skinGradU2; attribute vec4 skinGradV2;
#endif
mat4 boneMat(const in float i) {
  int size = textureSize(boneTexture, 0).x, j = int(i) * 4, x = j % size, y = j / size;
  return mat4(texelFetch(boneTexture, ivec2(x, y), 0), texelFetch(boneTexture, ivec2(x + 1, y), 0), texelFetch(boneTexture, ivec2(x + 2, y), 0), texelFetch(boneTexture, ivec2(x + 3, y), 0));
}
// four bones' part in where the centre c and the axes' ends u, v go: summed by their weights (the weights' sums in .w)
void carry(const in vec4 bone, const in vec4 w, const in vec4 gu, const in vec4 gv, const in vec4 c, const in vec4 u, const in vec4 v, inout vec4 C, inout vec4 U, inout vec4 V) {
  vec4 wu = w + gu, wv = w + gv;
  for (int k = 0; k < 4; k++) { mat4 B = boneMat(bone[k]); C += w[k] * (B * c); U += wu[k] * (B * u); V += wv[k] * (B * v); }
}
// the corner of the disc moved with the skin under it (as the Python QC moves it: splats.py posed): its centre by the
// blend of its bones; the ends of its axes by the same bones with the weights they have there (the centre's and their
// change along the axis: zero in format 1), so the disc stretches and turns as the skin does. au, av: the moved axes.
vec4 meshSplatWorld(out vec3 au, out vec3 av) {
  vec3 at = uLo + center * uSpan; float r = uR * uScale;
  vec4 c = vec4(at, 1.0), u = vec4(at + axU * r, 1.0), v = vec4(at + axV * r, 1.0), C = vec4(0.0), U = vec4(0.0), V = vec4(0.0);
  carry(skinIndex, skinWeight, skinGradU, skinGradV, c, u, v, C, U, V);
#ifdef BONES8
  // (most splats need no more than four: the fifth and on are nothing there)
  if (dot(skinWeight2, vec4(1.0)) + dot(abs(skinGradU2) + abs(skinGradV2), vec4(1.0)) > 0.0) carry(skinIndex2, skinWeight2, skinGradU2, skinGradV2, c, u, v, C, U, V);
#endif
  C /= C.w; au = U.xyz / U.w - C.xyz; av = V.xyz / V.w - C.xyz;
  return vec4(C.xyz + au * position.x + av * position.y, 1.0);
}`;

/** how far off the skin a cast shadow is looked for (metres, along the light and along the skin's normal) */
const CAST_OFF = 0.008;
/** the bend's numbers are stored over this (tools/mesh/light.py BEND) */
const LIGHT_BEND = 2.0;
/** how the light shades (uShade): none (the paint as it is), two steps with a clean edge, two steps with the
 *  edge broken into strokes, or the parts in their own colours (a view for checking them) */
export const SHADES = { none: 0, cel: 1, brush: 2, parts: 3 } as const;
/** The looks a fighter can be drawn in (one file set for all of them, switched at any time: setLook). painted: the
 *  painter's own paint, his shade in it; own: that shade taken out, no light; cel: own, shaded in two steps by the key
 *  light, with the shadows bodies cast on themselves and each other where the scene has a light that casts them
 *  (keyLight); brush: the same with the edge broken into strokes. */
export const LOOKS = { painted: { own: 0, shade: 0 }, own: { own: 1, shade: 0 }, cel: { own: 1, shade: 1 }, brush: { own: 1, shade: 2 } } as const;
export type Look = keyof typeof LOOKS;
export function setLook(mat: THREE.ShaderMaterial, look: Look) {
  if (!('uShade' in mat.uniforms)) { if (look === 'painted') return; throw new Error(`the look "${look}" needs the light's files (await loadMeshLight() before the rig is made)`); }
  mat.uniforms.uOwn.value = LOOKS[look].own; mat.uniforms.uShade.value = LOOKS[look].shade;
}
/** The key light with its shadows, for a scene of fighters in the looks cel and brush: from `dir` (towards the light) on a
 *  ball of `reach` metres about `at`; the renderer's shadow map has to be on (renderer.shadowMap.enabled). Returns the light,
 *  and `follow` to move it with the fighters. The materials' own uKeyDir is set to the same way by the caller's setKey. */
export function keyLight(scene: THREE.Scene, dir = KEY_DIR, at = new THREE.Vector3(0, 1, 0), reach = 1.5) {
  const l = new THREE.DirectionalLight(0xffffff, 1), c = l.shadow.camera, d = dir.clone().normalize();
  l.castShadow = true; l.shadow.mapSize.set(2048, 2048); l.shadow.radius = 1.5; l.shadow.bias = -0.0005;
  c.left = c.bottom = -reach; c.right = c.top = reach; c.near = 0.1; c.far = 2 * reach + 4; c.updateProjectionMatrix();
  const follow = (p: THREE.Vector3) => { l.target.position.copy(p); l.position.copy(p).addScaledVector(d, reach + 2); l.target.updateMatrixWorld(); l.updateMatrixWorld(); };
  follow(at); scene.add(l, l.target);
  return { light: l, follow };
}
export function setKey(mat: THREE.ShaderMaterial, dir: THREE.Vector3) { (mat.uniforms.uKeyDir.value as THREE.Vector3).copy(dir).normalize(); }
/** where the key light comes from unless told otherwise (towards the light) */
export const KEY_DIR = new THREE.Vector3(0.3, 0.8, 0.5).normalize();

const MESH_VS = /* glsl */ `
${MESH_SKIN_VS}
uniform float uSink; uniform vec2 uAtlasSize; uniform float uJmax;
attribute vec2 atlasAt; attribute vec4 atlasMap;
varying vec2 vUv; varying vec2 vTex; varying float vDz; varying vec3 vN; varying vec3 vEye;
#ifdef LIGHT
uniform highp sampler2D uBend;
vec4 s8(const in vec4 t) { vec4 v = t * 255.0; return (v - 256.0 * step(127.5, v)) / 127.0; }   // (signed bytes, over 127)
varying vec2 vBend; varying vec3 vAs; varying vec3 vBs; varying vec3 vRest; varying float vPart;
uniform vec3 uKeyDir;
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ];
varying vec4 vCast;
#endif
#endif
#include <fog_pars_vertex>
void main() {
  vec3 au, av;
  vec4 wp = meshSplatWorld(au, av);
  vec4 mvPosition = viewMatrix * wp;
  gl_Position = projectionMatrix * mvPosition;
  // the splat's own sink (metres away from the eye at r = 1), as window depth here
  vec4 far = projectionMatrix * (mvPosition + vec4(0.0, 0.0, -uSink * length(axU) * uR, 0.0));
  vDz = 0.5 * (far.z / far.w - gl_Position.z / gl_Position.w);
  vUv = position.xy;
  // the atlas under this corner: the centre's place and the 2x2 map of the offset (texels), over the atlas's size
  vec2 m = position.xy * uJmax;
  vTex = (atlasAt / 16.0 + vec2(dot(atlasMap.xy, m), dot(atlasMap.zw, m))) / uAtlasSize;
  vN = normalize(cross(au, av));
  vEye = isOrthographic ? vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]) : cameraPosition - wp.xyz;
#ifdef LIGHT
  // the surface's bend under the disc (tools/mesh/light.py): its normal leans from the disc's by p along the first axis
  // and q along the second, each a plane over the disc. Moved with the disc: the axes' duals carry the lean.
  float r0 = uR * uScale; vec3 a = au / (length(axU) * r0), b = av / (length(axV) * r0), nu = normalize(cross(a, b)); float det = dot(a, cross(b, nu));
  vAs = cross(b, nu) / det; vBs = cross(nu, a) / det;
  int id = gl_InstanceID * 2; ivec2 it = ivec2(id % ${LIGHT_WIDE}, id / ${LIGHT_WIDE});
  vec4 bendA = s8(texelFetch(uBend, it, 0)), bendB = s8(texelFetch(uBend, it + ivec2(1, 0), 0));       // p0 px py q0; qx qy, the part
  vBend = ${LIGHT_BEND.toFixed(1)} * vec2(bendA.x + dot(bendA.yz, position.xy), bendA.w + dot(bendB.xy, position.xy));
  vRest = uLo / uScale + center * uSpan / uScale + (axU * position.x + axV * position.y) * uR / uScale;   // (where it is on the statue, metres)
  vPart = bendB.z * 127.0;
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
  // where this corner lies in the key light's shadow map, lifted off the skin towards the light: what a disc and its
  // neighbours stand off each other is not a shadow (a side turned from the light is in the shade already)
  vCast = directionalShadowMatrix[0] * vec4(wp.xyz + uKeyDir * ${CAST_OFF.toFixed(3)} + nu * sign(dot(nu, uKeyDir)) * ${CAST_OFF.toFixed(3)}, 1.0);
#endif
#endif
  #include <fog_vertex>
}`;

const MESH_FS = /* glsl */ `
#include <common>
uniform sampler2D uAtlas; uniform vec2 uCut; uniform float uFlash; uniform float uLit; uniform vec3 uKeyDir;
varying vec2 vUv; varying vec2 vTex; varying float vDz; varying vec3 vN; varying vec3 vEye;
#ifdef LIGHT
uniform sampler2D uPaint; uniform float uOwn; uniform float uShade; uniform vec4 uCel; uniform vec3 uShadow[6]; uniform float uCast;
#include <shadowmap_pars_fragment>
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
varying vec4 vCast;
#endif
varying vec2 vBend; varying vec3 vAs; varying vec3 vBs; varying vec3 vRest; varying float vPart;
float h31(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
float vnoise(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1, 0, 0)), f.x), mix(h31(i + vec3(0, 1, 0)), h31(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(h31(i + vec3(0, 0, 1)), h31(i + vec3(1, 0, 1)), f.x), mix(h31(i + vec3(0, 1, 1)), h31(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
// strokes fixed to the statue's surface: long one way (down and aside), in two sizes; -1..1
float strokes(vec3 p) {
  vec3 q = vec3(dot(p, vec3(0.80, -0.35, 0.49)), dot(p, vec3(0.42, 0.90, -0.04)), dot(p, vec3(-0.43, 0.24, 0.87)));
  return (vnoise(q * vec3(120.0, 15.0, 120.0)) - 0.5) * 1.4 + (vnoise(q * vec3(330.0, 44.0, 330.0) + 11.0) - 0.5) * 0.6;
}
#endif
#include <fog_pars_fragment>
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
vec3 toLinear(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
void main() {
  float r2 = dot(vUv, vUv);
  if (r2 > uCut.x + uCut.y * ign(gl_FragCoord.xy)) discard;   // the Gaussian cut where it has faded, the fade dithered
  gl_FragDepth = gl_FragCoord.z + vDz * r2;                     // sunk with the distance from the centre: the nearer centre wins
#ifdef LIGHT
  vec3 col = toLinear((uOwn > 0.5 ? textureLod(uPaint, vTex, 0.0) : textureLod(uAtlas, vTex, 0.0)).rgb);   // (uPaint: without its painter's shade)
#else
  vec3 col = toLinear(textureLod(uAtlas, vTex, 0.0).rgb);
#endif
  // the paint carries its light; uLit adds the key light's turn for a scene that wants it (0: as painted)
  vec3 n = normalize(vN);
  if (dot(n, vEye) < 0.0) n = -n;
  col *= 1.0 + uLit * (dot(n, uKeyDir) * 0.5 - 0.1);
#ifdef LIGHT
  // the light: shade in two steps from the key light, by the surface's own normal under the disc (the disc's,
  // leant by its bend); uCel: where the edge lies (the normal's cosine to the light), half its width, how far strokes
  // move it, how much darker the strokes' own grain makes the shade
  if (uShade > 0.5) {
    int k = int(clamp(vPart, 0.0, 5.0) + 0.5);
    if (uShade > 2.5) col = uShadow[k];
    else {
      float d = dot(normalize(n + vBend.x * vAs + vBend.y * vBs), uKeyDir) - uCel.x, g = uShade > 1.5 ? strokes(vRest) : 0.0;
      float lit = smoothstep(-uCel.y, uCel.y, d + uCel.z * g);
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
      // the shadows bodies cast (an arm on the chest, the chin on the neck, one man on the other): the same shade, its
      // edge cut as clean as the other's
      if (uCast > 0.0 && lit > 0.0) {
        DirectionalLightShadow s = directionalLightShadows[0];
        lit *= 1.0 - uCast * (1.0 - smoothstep(0.35, 0.65, getShadow(directionalShadowMap[0], s.shadowMapSize, 1.0, s.shadowBias, s.shadowRadius, vCast)));
      }
#endif
      col *= mix(uShadow[k] * (1.0 + uCel.w * g), vec3(1.0), lit);
    }
  }
#endif
  col = mix(col, vec3(0.02), uFlash);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

const DEPTH_FS = /* glsl */ `
varying vec2 vUv;
void main() { if (dot(vUv, vUv) > 0.8) discard; gl_FragColor = vec4(1.0); }`;
const MESH_DEPTH_VS = /* glsl */ `
${MESH_SKIN_VS}
varying vec2 vUv;
void main() { vec3 au, av; vUv = position.xy; gl_Position = projectionMatrix * viewMatrix * meshSplatWorld(au, av); }`;

export interface MeshSplatUniforms { uFlash: { value: number }; uLit: { value: number }; uScale: { value: number } }
/** the shade's colour on each part (what the paint is multiplied by in shadow; tools/mesh/flat.py TAGS' order: skin,
 *  trunks, gloves, shoes, hair, other) */
export const SHADOWS: [number, number, number][] = [[0.40, 0.25, 0.29], [0.34, 0.34, 0.47], [0.36, 0.31, 0.42], [0.36, 0.36, 0.46], [0.52, 0.42, 0.50], [0.40, 0.34, 0.42]];
/** the parts' own colours in the parts view (uShade = SHADES.parts) */
export const PART_COLOURS: [number, number, number][] = [[0.83, 0.42, 0.19], [0.03, 0.10, 0.62], [0.60, 0.03, 0.03], [0.08, 0.50, 0.08], [0.78, 0.58, 0.02], [0.30, 0.30, 0.30]];

/** A painted-mesh splat character drawn on `skeleton` (whose inverses were taken in the statue's pose, at the world origin). */
export function meshSplatMesh(asset: MeshSplatAsset, skeleton: THREE.Skeleton, scale = 1) {
  const m = asset.meta;
  skeleton.computeBoneTexture();
  const lo = new THREE.Vector3(m.lo[0], m.lo[1], m.lo[2]).multiplyScalar(scale);
  const span = new THREE.Vector3(m.hi[0] - m.lo[0], m.hi[1] - m.lo[1], m.hi[2] - m.lo[2]).multiplyScalar(scale);
  const shared = { boneTexture: { value: skeleton.boneTexture }, uLo: { value: lo }, uSpan: { value: span }, uR: { value: m.R * scale }, uScale: { value: 1 } };
  const u = { uFlash: { value: 0 }, uLit: { value: 0 }, uScale: shared.uScale } satisfies MeshSplatUniforms;
  const defines: Record<string, string> = (m.v ?? 1) >= 3 ? { BONES8: '' } : {};
  // (the light, where its files are loaded: the look is `painted` until setLook, and the picture is the painter's)
  const lit: Record<string, THREE.IUniform> = asset.light ? { uPaint: { value: asset.light.paint }, uBend: { value: asset.light.bend }, uOwn: { value: 0 }, uShade: { value: 0 }, uCast: { value: 1 }, uCel: { value: new THREE.Vector4(0.12, 0.03, 0.42, 0.22) },
    uShadow: { value: SHADOWS.map((c) => new THREE.Vector3(...c)) } } : {};
  if (asset.light) { defines.LIGHT = ''; Object.assign(lit, THREE.UniformsUtils.clone(THREE.UniformsLib.lights)); }   // (the scene's lights: for their shadow maps)
  const mat = new THREE.ShaderMaterial({
    defines, vertexShader: MESH_VS, fragmentShader: MESH_FS, fog: true, toneMapped: false, side: THREE.DoubleSide, lights: !!asset.light,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...shared, ...u, ...lit, uSink: { value: m.sink },
      uAtlas: { value: asset.atlas }, uAtlasSize: { value: new THREE.Vector2(m.atlas[0], m.atlas[1]) }, uJmax: { value: m.jmax },
      uCut: { value: new THREE.Vector2(m.cut[0], m.cut[1]) }, uKeyDir: { value: KEY_DIR.clone() } },
  });
  mat.userData.u = u;
  const depth = new THREE.ShaderMaterial({ defines, vertexShader: MESH_DEPTH_VS, fragmentShader: DEPTH_FS, uniforms: shared, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(asset.geometry, mat);
  mesh.customDepthMaterial = depth;
  mesh.frustumCulled = false; mesh.castShadow = true; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false;
  const refresh = () => { skeleton.update(); };
  mesh.onBeforeRender = refresh; mesh.onBeforeShadow = refresh;
  return { mesh, mat, u };
}
