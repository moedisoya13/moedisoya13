// Painted fighters as skinned quad Gaussian splats (tools/splat/build.py).
//
// A character is a cloud of oriented discs (surfels): each has a centre, two tangent axes and up
// to four bone weights. One instanced quad per splat is skinned in the vertex shader from the
// rig's bone texture; the fragment shader gives it a Gaussian footprint. A splat on a surface the
// concept sheet shows is painted from the sheet itself, looked up where the splat sat when the
// sheet was drawn (so in that pose and view the picture comes back pixel for pixel, and the
// figure's own outline cuts the splats); the surfaces the sheet never showed carry a flat colour.
// They are drawn opaque with depth (the outer falloff is dithered, and a fragment sinks with its
// distance from the splat's centre, so of two overlapping splats the nearer centre wins): no
// sorting, no blending, and they sit in the scene's depth, fog and shadow map like any mesh.
// The painting carries its own light, so they are not lit again.
import * as THREE from 'three';
import { SPLAT_DATA } from './splatData';

export type SplatModelId = 'infighter' | 'outboxer';

export interface SplatMeta {
  name: string; n: number; lo: number[]; hi: number[]; R: number; height: number; pitch: number;
  bones: string[]; ref: Record<string, [number, number, number]>; bind: Record<string, number>; lift: number;
  dims: { upper: number; fore: number; thigh: number; shin: number; ankle: number; hipY: number };
  headC: [number, number]; headR: number; glove: number; shoulder: number; skin: [number, number, number];
  /** sheet pixels from bind-pose metres: scale, centre column, sole row, shoe height (rows), how much the shoes were folded */
  map: { S: number; cx: number; sole: number; cu: number; squash: number; W: number; H: number };
  /** the side view: its size (pixels) and metres per pixel; absent when the model has none */
  flank: { W: number; H: number; S: number } | null;
}
export interface SplatAsset { meta: SplatMeta; geometry: THREE.InstancedBufferGeometry; atlas: THREE.Texture; masks: THREE.Texture; flank: THREE.Texture }

const assets = new Map<string, SplatAsset>();

const bytes = (b64: string) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
async function gunzip(b64: string): Promise<ArrayBuffer> {
  return new Response(new Blob([bytes(b64)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}
async function picture(b64: string, type: string, srgb: boolean) {
  const t = new THREE.Texture(await createImageBitmap(new Blob([bytes(b64)], { type })));
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4;
  t.flipY = false; t.needsUpdate = true;
  return t;
}

/** Decode the splat characters (once). Must finish before the first Rig that uses one is built. */
export async function loadSplats() {
  for (const [name, src] of Object.entries(SPLAT_DATA)) {
    if (assets.has(name)) continue;
    const meta = JSON.parse(src.meta) as SplatMeta;
    const buf = await gunzip(src.data), n = meta.n;
    let off = 0;
    const take = (bytes: number) => { const o = off; off += bytes; return buf.slice(o, o + bytes); };
    const pos = new Uint16Array(take(n * 6)), axes = new Int8Array(take(n * 6));
    const rgb = new Uint8Array(take(n * 3)), reg = new Uint8Array(take(n)), lod = new Uint8Array(take(n)), flank = new Uint16Array(take(n * 4));
    const si = new Uint8Array(take(n * 4)), sw = new Uint8Array(take(n * 4));
    const axU = new Int8Array(n * 3), axV = new Int8Array(n * 3), tint = new Uint8Array(n * 4), paint = new Uint8Array(n * 2);
    for (let i = 0; i < n; i++) {
      for (let a = 0; a < 3; a++) { axU[i * 3 + a] = axes[i * 6 + a]; axV[i * 3 + a] = axes[i * 6 + 3 + a]; tint[i * 4 + a] = rgb[i * 3 + a]; }
      tint[i * 4 + 3] = reg[i] & 7; paint[i * 2] = reg[i] >> 3; paint[i * 2 + 1] = lod[i];
    }
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('center', new THREE.InstancedBufferAttribute(pos, 3, true));
    g.setAttribute('axU', new THREE.InstancedBufferAttribute(axU, 3, true));
    g.setAttribute('axV', new THREE.InstancedBufferAttribute(axV, 3, true));
    g.setAttribute('tint', new THREE.InstancedBufferAttribute(tint, 4, false));
    g.setAttribute('paint', new THREE.InstancedBufferAttribute(paint, 2, false));
    g.setAttribute('flank', new THREE.InstancedBufferAttribute(flank, 2, false));
    g.setAttribute('skinIndex', new THREE.InstancedBufferAttribute(si, 4, false));
    g.setAttribute('skinWeight', new THREE.InstancedBufferAttribute(sw, 4, true));
    g.instanceCount = n;
    assets.set(name, { meta, geometry: g, atlas: await picture(src.atlas, 'image/webp', true), masks: await picture(src.masks, 'image/png', false), flank: await picture(src.flank, 'image/webp', true) });
  }
}

export function splatAsset(name: SplatModelId): SplatAsset {
  const a = assets.get(name);
  if (!a) throw new Error(`splat model "${name}" is not loaded (await loadSplats() first)`);
  return a;
}

const SKIN_VS = /* glsl */ `
uniform highp sampler2D boneTexture;
uniform vec3 uLo; uniform vec3 uSpan; uniform float uR; uniform float uScale;
attribute vec3 center; attribute vec3 axU; attribute vec3 axV; attribute vec4 tint; attribute vec4 skinIndex; attribute vec4 skinWeight;
mat3 splatTurn;   // how the splat's bones have turned it from the pose it was painted in
mat4 boneMat(const in float i) {
  int size = textureSize(boneTexture, 0).x, j = int(i) * 4, x = j % size, y = j / size;
  return mat4(texelFetch(boneTexture, ivec2(x, y), 0), texelFetch(boneTexture, ivec2(x + 1, y), 0), texelFetch(boneTexture, ivec2(x + 2, y), 0), texelFetch(boneTexture, ivec2(x + 3, y), 0));
}
vec4 splatWorld(out vec3 nrm, out vec3 bindPos) {
  mat4 M = boneMat(skinIndex.x) * skinWeight.x + boneMat(skinIndex.y) * skinWeight.y + boneMat(skinIndex.z) * skinWeight.z + boneMat(skinIndex.w) * skinWeight.w;
  M /= skinWeight.x + skinWeight.y + skinWeight.z + skinWeight.w;
  vec3 c = uLo + center * uSpan;
  vec3 p = c + (axU * position.x + axV * position.y) * (uR * uScale);
  splatTurn = mat3(M);
  nrm = normalize(splatTurn * cross(axU, axV));
  bindPos = p;
  return M * vec4(p, 1.0);
}`;

const VS = /* glsl */ `
${SKIN_VS}
uniform float uSink; uniform vec4 uMap; uniform float uSquash;
attribute vec2 paint; attribute vec2 flank; uniform vec3 uFlankMap;
varying vec3 vFlank; varying vec2 vSeen;
varying vec2 vUv; varying vec3 vCol; varying float vReg; varying float vDz; varying vec3 vN; varying vec3 vView;
varying vec2 vPix; varying vec2 vPaint;
#include <fog_pars_vertex>
vec3 toLinear(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
void main() {
  vec3 n, bp;
  vec4 wp = splatWorld(n, bp);
  // where this corner sat on the concept sheet (pixels): straight down the sheet's view
  float up = bp.y * uMap.x, fold = uMap.w * uSquash;
  vPix = vec2(bp.x * uMap.x + uMap.y, uMap.z - (up < fold ? up / uSquash : up - fold + uMap.w));
  vPaint = vec2(paint.x, paint.y / 32.0);
  vec4 mvPosition = viewMatrix * wp;
  gl_Position = projectionMatrix * mvPosition;
  // how much window depth one "sink" (metres away from the eye) is worth here
  vec4 far = projectionMatrix * (mvPosition + vec4(0.0, 0.0, -uSink, 0.0));
  vDz = 0.5 * (far.z / far.w - gl_Position.z / gl_Position.w);
  vUv = position.xy; vCol = toLinear(tint.rgb / 255.0); vReg = tint.a;
  vN = n; vView = cameraPosition - wp.xyz;
  // from where the splat is seen, in the pose it was painted in: down the sheet's view (x: 1 = as painted), from the flank (y)
  vec3 eye = isOrthographic ? vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]) : normalize(vView);
  vSeen = vec2(dot(normalize(splatTurn[2]), eye) * (paint.x > 1.5 ? -1.0 : 1.0), abs(dot(normalize(splatTurn[0]), eye)));
  // where this corner lies on the side view (pixels): the splat's own place there, and on from it along the body
  vec3 off = bp - (uLo + center * uSpan);
  vFlank = vec3((flank / 32.0 + vec2(off.z, -off.y) * uFlankMap.z + 0.5) / uFlankMap.xy, step(flank.x, 65000.0));
  #include <fog_vertex>
}`;

const FS = /* glsl */ `
uniform float uFlash; uniform float uSweat; uniform float uLit; uniform vec3 uKeyDir;
uniform vec3 uSkinTo; uniform vec3 uSkinBase; uniform vec3 uTrunks; uniform vec3 uGloves; uniform float uRecolor;
uniform sampler2D uAtlas; uniform sampler2D uMasks; uniform sampler2D uFlank; uniform vec2 uSheet;
varying vec2 vUv; varying vec3 vCol; varying float vReg; varying float vDz; varying vec3 vN; varying vec3 vView;
varying vec2 vPix; varying vec2 vPaint; varying vec3 vFlank; varying vec2 vSeen;
#include <common>
#include <fog_pars_fragment>
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
vec3 kit(vec3 c, vec3 to) {
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  vec3 dyed = to * (0.22 + 2.6 * l);
  return mix(dyed, vec3(l), smoothstep(0.35, 0.7, l));   // white trim stays white
}
void main() {
  float r2 = dot(vUv, vUv);
  // a Gaussian footprint, cut where it has faded; the fade itself is dithered
  if (r2 > 0.72 + 0.28 * ign(gl_FragCoord.xy)) discard;
  gl_FragDepth = gl_FragCoord.z + vDz * r2;
  vec3 col = vCol;
  // what kind of surface: from the sheet's masks where the splat is painted, else the splat's own tag
  float skinW = step(vReg, 0.5), trunksW = step(0.5, vReg) * step(vReg, 1.5), glovesW = step(1.5, vReg) * step(vReg, 2.5);
  float steep = 1.0;                                        // how edge-on the surface was to the sheet's view
  if (vPaint.x > 0.5) {
    vec2 st = (vPix + 0.5) / uSheet;
    vec4 mk = textureLod(uMasks, st, 0.0);
    if (mk.b < 0.5) discard;                              // the figure's own outline
    trunksW = mk.r; glovesW = mk.g; skinW *= (1.0 - mk.r) * (1.0 - mk.g);
    steep = smoothstep(0.5, 1.2, vPaint.y);
    // an edge-on surface shows the painting only when seen as the sheet saw it (from elsewhere it would smear
    // along the surface): otherwise its calm colour
    // (seen exactly as painted nothing smears, so nothing needs softening)
    vec3 tex = texture(uAtlas, vec2((clamp(st.x, 0.0, 1.0) + (vPaint.x > 1.5 ? 1.0 : 0.0)) * 0.5, st.y), vPaint.y * (1.0 - smoothstep(0.9, 0.995, vSeen.x))).rgb;
    col = mix(vCol, tex, 1.0 - steep * (1.0 - smoothstep(0.55, 0.85, vSeen.x)));
  }
  // from the flank, the side view's painting: surfaces that face the flank take it early, the rest only side-on
  // the side view's paint: for what faced the flank; a surface that faced the sheet's view keeps its own paint until it
  // is seen all but edge-on (down the flank's view such a surface is one line of the side drawing, drawn out in streaks)
  float turned = smoothstep(0.15, 0.7, vPaint.x > 0.5 ? vPaint.y : 4.0);
  float fl = smoothstep(mix(0.96, mix(0.75, 0.3, steep), turned), mix(1.0, mix(0.95, 0.65, steep), turned), vSeen.y) * step(0.5, vFlank.z);
  if (fl > 0.0) col = mix(col, texture(uFlank, vFlank.xy).rgb, fl);
  if (uRecolor > 0.0) {
    if (skinW > 0.0) {
      // skin keeps its painted shading and takes the new tone; eyes and teeth (not skin-coloured) stay
      float l = dot(col, vec3(0.2126, 0.7152, 0.0722)) / dot(uSkinBase, vec3(0.2126, 0.7152, 0.0722));
      float like = smoothstep(0.93, 0.985, dot(normalize(col + 1e-4), normalize(uSkinBase)));
      col = mix(col, uSkinTo * (1.3 * l / (1.0 + 0.3 * l)), like * skinW * uRecolor);
    }
    col = mix(col, kit(col, uTrunks), trunksW * uRecolor);
    col = mix(col, kit(col, uGloves), glovesW * uRecolor);
  }
  vec3 n = normalize(vN), v = normalize(vView);
  if (dot(n, v) < 0.0) n = -n;
  col *= 1.0 + uLit * (dot(n, uKeyDir) * 0.5 - 0.1);
  // sweat: a tight highlight on wet skin toward the key light
  float sp = pow(max(dot(normalize(uKeyDir + v), n), 0.0), 64.0);
  col += vec3(1.0, 0.97, 0.9) * sp * 0.25 * uSweat * skinW;
  col = mix(col, vec3(0.02), uFlash);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

const DEPTH_VS = /* glsl */ `
${SKIN_VS}
varying vec2 vUv;
void main() { vec3 n, bp; vUv = position.xy; gl_Position = projectionMatrix * viewMatrix * splatWorld(n, bp); }`;
const DEPTH_FS = /* glsl */ `
varying vec2 vUv;
void main() { if (dot(vUv, vUv) > 0.8) discard; gl_FragColor = vec4(1.0); }`;

export interface SplatUniforms {
  uFlash: { value: number }; uSweat: { value: number }; uLit: { value: number }; uScale: { value: number };
  uRecolor: { value: number }; uSkinTo: { value: THREE.Color }; uSkinBase: { value: THREE.Color }; uTrunks: { value: THREE.Color }; uGloves: { value: THREE.Color };
}

/** A splat character drawn on `skeleton` (whose inverses were taken in the model's bind pose, at the world origin). */
export function splatMesh(asset: SplatAsset, skeleton: THREE.Skeleton, scale: number) {
  const m = asset.meta;
  skeleton.computeBoneTexture();
  const lo = new THREE.Vector3(...(m.lo as [number, number, number])).multiplyScalar(scale);
  const span = new THREE.Vector3(m.hi[0] - m.lo[0], m.hi[1] - m.lo[1], m.hi[2] - m.lo[2]).multiplyScalar(scale);
  const shared = { boneTexture: { value: skeleton.boneTexture }, uLo: { value: lo }, uSpan: { value: span }, uR: { value: m.R * scale }, uScale: { value: 1 } };
  const u = {
    uFlash: { value: 0 }, uSweat: { value: 0.3 }, uLit: { value: 0 }, uScale: shared.uScale, uRecolor: { value: 0 },
    uSkinTo: { value: new THREE.Color(1, 1, 1) }, uSkinBase: { value: new THREE.Color(m.skin[0], m.skin[1], m.skin[2]) }, uTrunks: { value: new THREE.Color(1, 1, 1) }, uGloves: { value: new THREE.Color(1, 1, 1) },
  } satisfies SplatUniforms;
  const mat = new THREE.ShaderMaterial({
    vertexShader: VS, fragmentShader: FS, fog: true, toneMapped: false, side: THREE.DoubleSide,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...shared, ...u, uSink: { value: m.pitch * scale * 1.5 }, uMap: { value: new THREE.Vector4(1 / (m.map.S * scale), m.map.cx, m.map.sole, m.map.cu) }, uSquash: { value: m.map.squash },
      uAtlas: { value: asset.atlas }, uMasks: { value: asset.masks }, uFlank: { value: asset.flank },
      uFlankMap: { value: m.flank ? new THREE.Vector3(m.flank.W, m.flank.H, 1 / (m.flank.S * scale)) : new THREE.Vector3(1, 1, 0) }, uSheet: { value: new THREE.Vector2(m.map.W, m.map.H) }, uKeyDir: { value: new THREE.Vector3(0.3, 0.8, 0.5).normalize() } },
  });
  mat.userData.u = u;
  const depth = new THREE.ShaderMaterial({ vertexShader: DEPTH_VS, fragmentShader: DEPTH_FS, uniforms: shared, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(asset.geometry, mat);
  mesh.customDepthMaterial = depth;
  mesh.frustumCulled = false; mesh.castShadow = true; mesh.matrixAutoUpdate = false;
  // a plain Mesh: nobody refreshes the bone texture for us
  const refresh = () => { skeleton.update(); };
  mesh.onBeforeRender = refresh; mesh.onBeforeShadow = refresh;
  return { mesh, mat, u };
}

// ── splats of the painted mesh (tools/mesh/splats.py) ────────────────────────────────────────────────────────────────
// Three files beside the page (splats_<name>.json · .bin.gz · _atlas.webp): the meta, the splats one array after another
// (centre uint16 x3 in the box lo..hi, axes int8 x6 times R, atlas place uint16 x2 in 1/16 texel, 2x2 map int8 x4 in
// jmax texels, bones uint8 x4, weights uint8 x4 summing to 255), and the atlas the paint is drawn in. A point of a disc
// reads the atlas where its centre's place plus the 2x2 map of its offset falls: the surface under it, as drawn there.
// Drawn as the Python QC draws them (splats.py render): opaque, cut where the Gaussian has faded (dithered by the
// pixel), each fragment sunk by `sink` of its splat's radius times r^2, the atlas filtered as stored (sRGB) and
// decoded after. The skeleton is the meta's: bones and parents (pixel-boxer's 22 joints and a root), the rest pose
// `ref`, the statue's `bind` (three.js Euler XYZ, 3 axes) and `lift`; `mass` is each bone's (tools/mesh/mass.py).
// Format 2 (meta `v` 2, 36 bytes a splat: tools/mesh/model.py's fighters) adds after the weights each bone's weight
// change over one radius along U and along V (int8 x4 each, / 127), and the meta lists the `deform` bones (src/rig.ts
// sets them from the control bones); the splats' bone indices count the control bones and then the deform bones.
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
export interface MeshSplatAsset { format: 'mesh'; meta: MeshSplatMeta; geometry: THREE.InstancedBufferGeometry; atlas: THREE.Texture }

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
      const n = meta.n, each = (meta.v ?? 1) >= 2 ? 36 : 28;
      if (buf.byteLength !== n * each) throw new Error(`splats ${name}: ${buf.byteLength} bytes for ${n} splats (${each} each)`);
      let off = 0;
      const take = (bytes: number) => { const o = off; off += bytes; return buf.slice(o, o + bytes); };
      const pos = new Uint16Array(take(n * 6)), axes = new Int8Array(take(n * 6)), uv = new Uint16Array(take(n * 4)), map = new Int8Array(take(n * 4));
      const si = new Uint8Array(take(n * 4)), sw = new Uint8Array(take(n * 4));
      const gu = each === 36 ? new Int8Array(take(n * 4)) : new Int8Array(n * 4), gv = each === 36 ? new Int8Array(take(n * 4)) : new Int8Array(n * 4);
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
      g.setAttribute('skinIndex', new THREE.InstancedBufferAttribute(si, 4, false));
      g.setAttribute('skinWeight', new THREE.InstancedBufferAttribute(sw, 4, true));
      g.setAttribute('skinGradU', new THREE.InstancedBufferAttribute(gu, 4, true));
      g.setAttribute('skinGradV', new THREE.InstancedBufferAttribute(gv, 4, true));
      g.instanceCount = n;
      const t = new THREE.Texture(img);
      t.colorSpace = THREE.NoColorSpace;                                // (filtered as stored, decoded in the shader: as the QC)
      t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.flipY = false; t.needsUpdate = true;
      const a: MeshSplatAsset = { format: 'mesh', meta, geometry: g, atlas: t };
      meshAssets.set(name, a);
      return a;
    })();
    meshLoading.set(name, p);
    p.catch(() => meshLoading.delete(name));
  }
  return p;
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
mat4 boneMat(const in float i) {
  int size = textureSize(boneTexture, 0).x, j = int(i) * 4, x = j % size, y = j / size;
  return mat4(texelFetch(boneTexture, ivec2(x, y), 0), texelFetch(boneTexture, ivec2(x + 1, y), 0), texelFetch(boneTexture, ivec2(x + 2, y), 0), texelFetch(boneTexture, ivec2(x + 3, y), 0));
}
mat4 blend(const in mat4 B0, const in mat4 B1, const in mat4 B2, const in mat4 B3, const in vec4 w) {
  return (B0 * w.x + B1 * w.y + B2 * w.z + B3 * w.w) / (w.x + w.y + w.z + w.w);
}
// the corner of the disc moved with the skin under it (as the Python QC moves it: splats.py posed): its centre by the
// blend of its bones; the ends of its axes by the same bones with the weights they have there (the centre's and their
// change along the axis: zero in format 1), so the disc stretches and turns as the skin does. au, av: the moved axes.
vec4 meshSplatWorld(out mat4 M, out vec3 au, out vec3 av) {
  mat4 B0 = boneMat(skinIndex.x), B1 = boneMat(skinIndex.y), B2 = boneMat(skinIndex.z), B3 = boneMat(skinIndex.w);
  M = blend(B0, B1, B2, B3, skinWeight);
  vec3 c = uLo + center * uSpan; float r = uR * uScale;
  vec3 C = (M * vec4(c, 1.0)).xyz;
  au = (blend(B0, B1, B2, B3, skinWeight + skinGradU) * vec4(c + axU * r, 1.0)).xyz - C;
  av = (blend(B0, B1, B2, B3, skinWeight + skinGradV) * vec4(c + axV * r, 1.0)).xyz - C;
  return vec4(C + au * position.x + av * position.y, 1.0);
}`;

const MESH_VS = /* glsl */ `
${MESH_SKIN_VS}
uniform float uSink; uniform vec2 uAtlasSize; uniform float uJmax;
attribute vec2 atlasAt; attribute vec4 atlasMap;
varying vec2 vUv; varying vec2 vTex; varying float vDz; varying vec3 vN; varying vec3 vEye;
#include <fog_pars_vertex>
void main() {
  mat4 M; vec3 au, av;
  vec4 wp = meshSplatWorld(M, au, av);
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
  #include <fog_vertex>
}`;

const MESH_FS = /* glsl */ `
uniform sampler2D uAtlas; uniform vec2 uCut; uniform float uFlash; uniform float uLit; uniform vec3 uKeyDir;
varying vec2 vUv; varying vec2 vTex; varying float vDz; varying vec3 vN; varying vec3 vEye;
#include <common>
#include <fog_pars_fragment>
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
vec3 toLinear(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
void main() {
  float r2 = dot(vUv, vUv);
  if (r2 > uCut.x + uCut.y * ign(gl_FragCoord.xy)) discard;   // the Gaussian cut where it has faded, the fade dithered
  gl_FragDepth = gl_FragCoord.z + vDz * r2;                     // sunk with the distance from the centre: the nearer centre wins
  vec3 col = toLinear(textureLod(uAtlas, vTex, 0.0).rgb);
  // the paint carries its light; uLit adds the key light's turn for a scene that wants it (0: as painted)
  vec3 n = normalize(vN);
  if (dot(n, vEye) < 0.0) n = -n;
  col *= 1.0 + uLit * (dot(n, uKeyDir) * 0.5 - 0.1);
  col = mix(col, vec3(0.02), uFlash);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

const MESH_DEPTH_VS = /* glsl */ `
${MESH_SKIN_VS}
varying vec2 vUv;
void main() { mat4 M; vec3 au, av; vUv = position.xy; gl_Position = projectionMatrix * viewMatrix * meshSplatWorld(M, au, av); }`;

export interface MeshSplatUniforms { uFlash: { value: number }; uLit: { value: number }; uScale: { value: number } }

/** A painted-mesh splat character drawn on `skeleton` (whose inverses were taken in the statue's pose, at the world origin). */
export function meshSplatMesh(asset: MeshSplatAsset, skeleton: THREE.Skeleton, scale = 1) {
  const m = asset.meta;
  skeleton.computeBoneTexture();
  const lo = new THREE.Vector3(m.lo[0], m.lo[1], m.lo[2]).multiplyScalar(scale);
  const span = new THREE.Vector3(m.hi[0] - m.lo[0], m.hi[1] - m.lo[1], m.hi[2] - m.lo[2]).multiplyScalar(scale);
  const shared = { boneTexture: { value: skeleton.boneTexture }, uLo: { value: lo }, uSpan: { value: span }, uR: { value: m.R * scale }, uScale: { value: 1 } };
  const u = { uFlash: { value: 0 }, uLit: { value: 0 }, uScale: shared.uScale } satisfies MeshSplatUniforms;
  const mat = new THREE.ShaderMaterial({
    vertexShader: MESH_VS, fragmentShader: MESH_FS, fog: true, toneMapped: false, side: THREE.DoubleSide,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...shared, ...u, uSink: { value: m.sink },
      uAtlas: { value: asset.atlas }, uAtlasSize: { value: new THREE.Vector2(m.atlas[0], m.atlas[1]) }, uJmax: { value: m.jmax },
      uCut: { value: new THREE.Vector2(m.cut[0], m.cut[1]) }, uKeyDir: { value: new THREE.Vector3(0.3, 0.8, 0.5).normalize() } },
  });
  mat.userData.u = u;
  const depth = new THREE.ShaderMaterial({ vertexShader: MESH_DEPTH_VS, fragmentShader: DEPTH_FS, uniforms: shared, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(asset.geometry, mat);
  mesh.customDepthMaterial = depth;
  mesh.frustumCulled = false; mesh.castShadow = true; mesh.matrixAutoUpdate = false;
  const refresh = () => { skeleton.update(); };
  mesh.onBeforeRender = refresh; mesh.onBeforeShadow = refresh;
  return { mesh, mat, u };
}
