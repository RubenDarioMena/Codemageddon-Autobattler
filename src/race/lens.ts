import * as T from "three";

// Work in linear colour. Preserve texture on bright metal, warm highlights
// and let distant stands fall just outside the focus of the chase camera.
export function lens(renderer: T.WebGLRenderer) {
  const hdr = renderer.extensions.has("EXT_color_buffer_float");
  const target = new T.WebGLRenderTarget(1, 1, {
    type: hdr ? T.HalfFloatType : T.UnsignedByteType,
    depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
    samples: Math.min(4, renderer.capabilities.maxSamples),
  });
  const uniforms = {
    picture: { value: target.texture },
    zbuf: { value: target.depthTexture },
    pixel: { value: new T.Vector2() },
    nearFar: { value: new T.Vector2() },
    sharp: { value: 9 },
  };
  const scene = new T.Scene(),
    orthographic = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const pass = new T.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms,
    vertexShader: `varying vec2 st;
      void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `
      varying vec2 st;
      uniform sampler2D picture,zbuf;
      uniform vec2 pixel,nearFar;
      uniform float sharp;
      vec3 grade(vec3 v) {
        v*=vec3(1.06,1.015,.982);
        vec3 highlights=max(v-.62,vec3(0.));
        v=min(v,vec3(.62))+.4*(1.-exp(-highlights*2.28));
        float gray=dot(v,vec3(.27,.61,.12));
        return mix(vec3(gray),v,.92)+vec3(.003,.005,.010)*(1.-smoothstep(.01,.42,gray));
      }
      void main(){
        float d=texture2D(zbuf,st).r;
        float z=(nearFar.x*nearFar.y)/(nearFar.y-d*(nearFar.y-nearFar.x));
        vec3 shade=texture2D(picture,st).rgb;
        float blur=smoothstep(sharp*1.28,sharp*3.,z);
        if(blur>.005){
          vec2 delta=pixel*blur*1.83;
          vec2 off=vec2(1.,0.);
          for(int i=0;i<8;i++){
            shade+=texture2D(picture,st+delta*off).rgb;
            off=mat2(.7071,-.7071,.7071,.7071)*off;
          }
          shade/=9.;
        }
        float haze=smoothstep(10.,52.,z)*(1.-smoothstep(72.,211.,z));
        vec3 col=mix(grade(shade),vec3(.58,.64,.70),.082*haze);
        vec2 offset=st-.5;
        col*=1.03-.29*dot(offset,offset);
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`,
  });
  scene.add(new T.Mesh(new T.PlaneGeometry(2, 2), pass));
  return (
    world: T.Scene,
    camera: T.PerspectiveCamera,
    distance: number,
    economy: boolean,
  ) => {
    const { width, height } = renderer.domElement;
    const samples = economy ? 0 : Math.min(4, renderer.capabilities.maxSamples);
    if (target.samples !== samples) {
      target.dispose();
      target.samples = samples;
    }
    target.setSize(width, height);
    uniforms.pixel.value.set(1 / width, 1 / height);
    uniforms.nearFar.value.set(camera.near, camera.far);
    uniforms.sharp.value = economy ? 600 : distance;
    renderer.setRenderTarget(target);
    renderer.render(world, camera);
    renderer.setRenderTarget(null);
    renderer.render(scene, orthographic);
  };
}
