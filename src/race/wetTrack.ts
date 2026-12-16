import * as T from "three";
import { Reflector } from "three/addons/objects/Reflector.js";
import { width, type Road } from "./track";
import type { Pose } from "./sim";
import sky from "./assets/sky.webp?inline";
import clay from "./assets/clay.webp?inline";
import soil from "./assets/soil.webp?inline";
import ruts from "./assets/ruts.webp?inline";
import soilN from "./assets/soil-n.webp?inline";
import rutsN from "./assets/ruts-n.webp?inline";

// The vertical UV is arc length, in metres. Following the spline keeps the
// tyre marks parallel to the racing line on both banked turns and jumps.
function ribbon(road: Road, chunk: number, segments: number) {
  const across = 56,
    rows = Math.ceil(road.length / 0.32 / segments);
  const pos = [],
    uv = [],
    depth = [],
    index = [];
  for (let i = 0; i <= rows; i++) {
    const s = road.length * ((chunk + i / rows) / segments);
    for (let j = 0; j <= across; j++) {
      const d = ((j / across) * 2 - 1) * width,
        p = road.at(s, d);
      pos.push(p.x, p.y, p.z);
      uv.push(d, s);
      depth.push(road.depth(s, d));
      if (i && j) {
        const a = i * (across + 1) + j,
          b = a - across - 1;
        index.push(b - 1, b, a - 1, a - 1, b, a);
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setIndex(index);
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setAttribute("pool", new T.Float32BufferAttribute(depth, 1));
  g.computeVertexNormals();
  return g;
}

const surfaceShader = /* glsl */ `
  // Vary packing, coloration and the amount of exposed aggregate across
  // the lap. The two material scales are periodic at the finish line.
  vec2 sd = vRoad;
  float warp = .41*sin(sd.y*.089+sd.x*.8)+.13*sin(sd.y*.245);
  vec2 grooves=vec2(sd.y/lengthLap*34.,(sd.x+warp)/15.);
  vec2 clods=vec2((sd.x+warp*.08)/3.8,sd.y/lengthLap*143.);
  vec3 underlying=texture2D(clayMap,vec2(sd.x/13.,sd.y/lengthLap*37.)).rgb;
  vec3 roughGround=texture2D(soilMap,clods).rgb;
  vec3 treads=texture2D(rutsMap,grooves).rgb;
  vec2 rn=texture2D(normalMap,grooves).yx*2.-1.;
  vec2 sn=texture2D(soilNormal,clods).xy*2.-1.;
  float wear = smoothstep(5.,9.2,abs(sd.x)+warp);
  float gravel=clamp(.22+wear*.6+(.11-underlying.r)*3.8,0.,1.);
  vec3 earth=mix(underlying*vec3(.77,.71,.65),roughGround*vec3(1.35,1.06,.8),gravel);
  earth*=clamp(.47+11.4*treads.r,.52,1.88);
  earth+=vec3(.034,.020,.013)*smoothstep(.047,.18,treads.r);
  vec2 bumps = mix(rn*.74,sn*.89,gravel)+sn*.14;
  float pond=vPool + (roughGround.r-.08)*1.3 + (treads.r-.045)*1.35 + sn.x*.04;
  float puddle=smoothstep(-.08,.015,pond);
  float wetEdge=smoothstep(-.52,.03,pond);
  float damp=clamp(.38+(.099-roughGround.r)*3.2-.24*wear+wetEdge*.6,0.,1.);
  float film=smoothstep(.5,.94,damp);
  diffuseColor.rgb=earth*(1.03-.32*damp-.15*wetEdge);
  diffuseColor.rgb=mix(diffuseColor.rgb, vec3(.057,.036,.022)+earth*.09,puddle);
  // A scattering of expanding rings on standing water. Use world coordinates,
  // so the pattern doesn't swim when the camera moves or a replay is paused.
  vec2 waves = sn*.008;
  if(puddle>.001){
    vec2 cell=sd*1.8, f=fract(cell)-.5;
    float h=fract(sin(dot(floor(cell),vec2(12.57,87.3)))*1741.13);
    float age=fract(uTime*.85+h);
    f+=vec2(h-.5,fract(h*7.53)-.5)*.26;
    float r=length(f),ring=r-age*.39;
    waves+=f/(r+.001)*sin(ring*136.)*exp(-abs(ring)*31.)*.115*(1.-age)*step(.42,h);
  }
`;

export function wetTrack(scene: T.Scene, road: Road, redraw: () => void) {
  const loader = new T.TextureLoader();
  const maps: T.Texture[] = [];
  function load(src: string, linear = false) {
    const t = loader.load(src, redraw);
    if (!linear) t.colorSpace = T.SRGBColorSpace;
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = 4;
    maps.push(t);
    return t;
  }
  scene.background = new T.Color("#c4cccf");
  const pano = loader.load(sky, () => {
    pano.mapping = T.EquirectangularReflectionMapping;
    pano.colorSpace = T.SRGBColorSpace;
    pano.needsUpdate = true;
    // Keep the full panorama for the sky. The rough reflections on paint
    // and metal only need a 128 px cubemap face for prefiltering.
    const light = document.createElement("canvas");
    light.width = 512;
    light.height = 256;
    light.getContext("2d")!.drawImage(pano.image, 0, 0, 512, 256);
    const ibl = new T.CanvasTexture(light);
    maps.push(ibl);
    ibl.mapping = T.EquirectangularReflectionMapping;
    ibl.colorSpace = T.SRGBColorSpace;
    scene.background = pano;
    scene.environment = ibl;
    scene.backgroundIntensity = 1.26;
    scene.environmentIntensity = 0.69;
    scene.backgroundRotation.y = scene.environmentRotation.y = -1.16;
    redraw();
  });
  scene.fog = new T.Fog("#c4cccf", 28, 310);
  const hemi = new T.HemisphereLight("#e1edff", "#b29278", 1.86);
  const key = new T.DirectionalLight("#fff0d6", 1.97);
  key.castShadow = true;
  key.shadow.mapSize.set(1536, 1536);
  Object.assign(key.shadow.camera, {
    left: -19,
    right: 19,
    top: 19,
    bottom: -19,
    near: 15,
    far: 128,
  });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.bias = -0.00036;
  key.shadow.normalBias = 0.027;
  key.shadow.radius = 3;
  scene.add(hemi, key, key.target);
  const mirror = new Reflector(new T.PlaneGeometry(1, 1), {
    textureWidth: 768,
    textureHeight: 448,
    multisample: 0,
    clipBias: 0.0006,
  });
  mirror.rotation.x = -Math.PI / 2;
  const mat = new T.MeshStandardMaterial({
    normalMap: load(rutsN, true),
    roughness: 0.74,
  });
  const uniforms = {
    uTime: { value: 0 },
    lengthLap: { value: road.length },
    rutsMap: { value: load(ruts) },
    soilMap: { value: load(soil) },
    clayMap: { value: load(clay) },
    soilNormal: { value: load(soilN, true) },
    mirrorMap: { value: mirror.getRenderTarget().texture },
    mirrorVP: { value: new T.Matrix4() },
    level: { value: 0 },
  };
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    const vars =
      "varying vec3 vRoadWorld; varying vec2 vRoad; varying float vPool;\n";
    shader.vertexShader =
      vars +
      "attribute float pool;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
       vRoadWorld=position; vRoad=uv; vPool=pool;`,
      );
    shader.fragmentShader =
      vars +
      `
      uniform sampler2D mirrorMap, rutsMap, soilMap, soilNormal, clayMap;
      uniform mat4 mirrorVP;
      uniform float uTime, level, lengthLap;
    ` +
      shader.fragmentShader
        .replace("#include <map_fragment>", surfaceShader)
        .replace(
          "#include <roughnessmap_fragment>",
          `
        float roughnessFactor=mix(.87,.39,damp);
        roughnessFactor=mix(roughnessFactor,.19,puddle);`,
        )
        .replace(
          "#include <normal_fragment_maps>",
          `
        normal=normalize(tbn * vec3(mix(bumps,waves,puddle),1.));`,
        )
        .replace(
          "#include <opaque_fragment>",
          `
        if(puddle+film>.0001){
          vec4 q=mirrorVP*vec4(vRoadWorld,1.);
          vec2 st=q.xy/max(.01,q.w)*.5+.5;
          vec2 distortion=mix(bumps*.025,waves*.29,puddle);
          vec2 t=clamp(st+distortion,.002,.998);
          vec3 reflected=texture2D(mirrorMap,t).rgb;
          float graze=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
          float fresnel=.24+.65*pow(graze,2.25);
          float local=(1.-smoothstep(.1,1.3,abs(level-vRoadWorld.y)))*
                         (1.-smoothstep(22.,42.,length(vViewPosition)));
          vec3 under=totalDiffuse+totalSpecular*.20;
          vec3 poolLight=mix(under,reflected*vec3(.93,.93,.96),fresnel);
          outgoingLight=mix(outgoingLight,poolLight,local*max(.36*film,puddle));
        }
        #include <opaque_fragment>`,
        );
  };
  const ground = new T.Group();
  for (let i = 0; i < 24; i++) {
    const m = new T.Mesh(ribbon(road, i, 24), mat);
    m.receiveShadow = true;
    ground.add(m);
  }
  scene.add(ground);
  return {
    update(
      renderer: T.WebGLRenderer,
      camera: T.PerspectiveCamera,
      p: Pose,
      t: number,
      economy = false,
    ) {
      const shadows = economy ? 512 : 1536;
      key.shadow.mapSize.set(shadows, shadows);
      mirror
        .getRenderTarget()
        .setSize(economy ? 288 : 768, economy ? 168 : 448);
      const focus = road.at(p.s + 4, p.d);
      key.position.set(focus.x + 35, focus.y + 52, focus.z - 48);
      key.target.position.set(focus.x, focus.y, focus.z);
      uniforms.uTime.value = t;
      // One shared reflection pass for the nearby basins. Distant pools
      // transition to filtered sky lighting instead of a misplaced mirror.
      let best = Infinity,
        y = 0;
      for (const basin of road.rain!.basins) {
        const ds = road.wrap(basin.s - p.s + road.length / 2) - road.length / 2;
        const score =
          Math.abs(ds - 1) - basin.a * 0.5 + Math.abs(p.d - basin.d) * 0.27;
        if (score < best && camera.position.y > basin.y + 0.18) {
          best = score;
          y = basin.y;
        }
      }
      if (best > (economy ? 10 : 22)) {
        uniforms.level.value = -100;
        return;
      }
      mirror.position.y = uniforms.level.value = y;
      mirror.updateMatrixWorld();
      camera.updateMatrixWorld();
      ground.visible = false;
      mirror.onBeforeRender(
        renderer,
        scene,
        camera,
        mirror.geometry,
        mirror.material as T.Material,
        null!,
      );
      ground.visible = true;
      const c = mirror.getReflectionCamera(camera);
      uniforms.mirrorVP.value.multiplyMatrices(
        c.projectionMatrix,
        c.matrixWorldInverse,
      );
    },
    dispose() {
      maps.forEach((m) => m.dispose());
      key.shadow.dispose();
      pano.dispose();
      mirror.dispose();
      mirror.geometry.dispose();
    },
  };
}
