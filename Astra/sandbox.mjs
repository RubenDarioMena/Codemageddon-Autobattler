// K9 102c989 is only published as an offline HTML. Keep it intact and bind
// to its renderer, sandbox controller and lab worker at build time. Fail on drift.
import { readFileSync, writeFileSync } from "node:fs";
import { buildSync } from "esbuild";

function bundle(entry, name) {
  return buildSync({
    entryPoints: ["Astra/range/" + entry + ".ts"],
    bundle: true,
    write: false,
    format: "iife",
    globalName: name,
    target: "es2022",
    minify: true,
    external: ["three"],
    alias: { "three/addons": "./node_modules/three/examples/jsm" },
  }).outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
}

export function sandbox() {
  let html = readFileSync("k9.html", "utf8");
  function patch(before, after) {
    if (html.split(before).length !== 2)
      throw Error("K9 incompatible: " + before);
    html = html.replace(before, () => after);
  }
  const worker = '<script id="workerCode" type="text/plain">';
  patch(worker, worker + bundle("damage", "rangeDamage"));
  patch(
    "let Tu;self.onmessage",
    bundle("live", "liveRace") + "let liveSession;let Tu;self.onmessage",
  );
  patch(
    "if(await gu,`lab`in e)",
    `await gu;if(e.astra){
    if(e.astra==="reset"){liveSession?.close();liveSession=liveRace.createRace({
      World:Pr.World,EventQueue:Pr.EventQueue,track:Jl,create:eu,sensors:ru,ai:iu,drive:fu,project:pu,frame:mu,hit:ou,landing:uu
    })}
    self.postMessage(liveSession.step(e.input,e.steps));return
  }if(\`lab\`in e)`,
  );
  patch(
    "return{load:y,draw:x}}var L6=",
    "return{load:y,draw:x,camera:d,get scene(){return f},get track(){return p}}}var L6=",
  );
  patch(
    "location.hash===`#sandbox`?cb()",
    "(!location.hash||location.hash===`#astra`)?rangeFPS.race(I6,D4,I4):(location.hash===`#sandbox`||location.hash===`#cristal`)?cb()",
  );
  patch(
    "[``,`#sumo`,`#carreras`,`#sandbox`]",
    "[``,`#sumo`,`#carreras`,`#sandbox`,`#astra`,`#cristal`]",
  );
  patch(
    "<strong>Sandbox</strong>",
    '<a class="back" href="#astra">Astra ↗</a><strong>Sandbox</strong>',
  );
  // Blob workers are self-contained. Classic mode also works under file://.
  patch("{type:`module`})}function O4", "{type:`classic`})}function O4");
  // Additional chase views only used by Astra. Leave K9's replay views 0–3 alone.
  patch(
    "M=Math.atan2(j.z-A.z,j.x-A.x),N=g===0",
    "M=g===5?-O.yaw:Math.atan2(j.z-A.z,j.x-A.x),N=g===0",
  );
  patch("g===2?34:3.62-1.38*N", "g===2?34:g>=4?5.5:3.62-1.38*N");
  patch("te=g===0?4.6-N", "te=g>=4?4.2:g===0?4.6-N");
  patch("g===2?55:g===3?35", "g>=4?55:g===2?55:g===3?35");
  // Keep normal program turns. With pilots off, tick the same bodies with neutral controls.
  patch(
    "if(i.lab===`tick`){for(let e of t){",
    "if(i.lab===`tick`){for(const shot of i.shots??[])rangeDamage.hit(t,shot);if(!i.idle)for(let e of t){",
  );
  patch(
    "if(!e.brain)throw Error(`El robot no tiene programa`)",
    "rangeDamage.tick(e);if(i.idle){e.order=El();e.decision=void 0;continue}if(!e.brain)throw Error(`El robot no tiene programa`)",
  );
  patch(
    "f*n.drive+(e.boosting?19:0)-u*p",
    "(f*n.drive+(e.boosting?19:0))*rangeDamage.drive(e.damage)-u*p",
  );
  patch(
    "r?8:16*Ll[a].build.grip",
    "(r?8:16*Ll[a].build.grip)*rangeDamage.grip(e.damage)",
  );
  patch(
    "(r?2.35:4)*n.turn-g",
    "(r?2.35:4)*n.turn*rangeDamage.drive(e.damage)*rangeDamage.grip(e.damage)-g",
  );
  patch(
    "boost:e.boosting,order:e.order,sensors:a(e)",
    "boost:e.boosting,order:e.order,sensors:a(e),damage:e.damage",
  );
  patch(
    "bank:0,flash:0,compress:0,repair:!1,slip:0,grip:1,water:0,life:100,air:!1},s)",
    "bank:0,flash:e.damage?.flash??0,compress:0,repair:!1,slip:0,grip:1,water:0,life:e.damage?.chassis??100,air:!1},s)",
  );

  // Resolve Three imports against K9 itself, including those of RoundedBoxGeometry.
  const three = `{ Sprite:kh,SpriteMaterial:hh,CanvasTexture:Lg,Group:em,Scene:um,PerspectiveCamera:C0,Mesh:Zh,Vector3:X,
  Raycaster:K0,BoxGeometry:Vg,SphereGeometry:y1,CylinderGeometry:Ug,TorusGeometry:b1,
  OctahedronGeometry:g1,CircleGeometry:Hg,
  MeshBasicMaterial:zh,MeshStandardMaterial:M1,HemisphereLight:d0,DirectionalLight:O0 }`;
  const init =
    "var rangeFPS=(()=>{const require=()=>" +
    "(" +
    three +
    ");" +
    bundle("range", "api") +
    "return api})();";
  patch("var lb=location.hash", init + "var lb=location.hash");
  patch(
    "function p(){let t=e.clientWidth,a=e.clientHeight",
    "let fpsView=false;function p(){if(fpsView)return;let t=e.clientWidth,a=e.clientHeight",
  );
  patch(
    "return{display:b,focus:g}",
    "return{display:b,focus:g,scene:i,renderer:n,models:a,takeover(value){fpsView=value;o.visible=false;if(!value)h()}}",
  );
  patch(
    "function I(e){let t=f?",
    "function I(e,shots,idle=false){let t=f&&!idle?",
  );
  patch(
    "f=!1,d++,_.postMessage({lab:`tick`,steps:e,programs:t})",
    "if(!idle)f=!1;d++,_.postMessage({lab:`tick`,steps:e,programs:t,shots,idle})",
  );
  patch(
    "function ne(e){if(u&&",
    `const range=rangeFPS.mount({
    ...g, refresh:()=>{M();te(!0)}, state:()=>l,selected:()=>s.id,busy:()=>!!d,stop:N,step:I,
    name:id=>sb(n.find(unit=>unit.id===id)),buggy:model=>K6[model].race
  });function ne(e){if(range.active())range.frame(e);else if(u&&`,
  );
  // Do not rebuild the hidden editor and its telemetry on every frame.
  patch(
    "!u&&!d&&M(),te(t!==Math.floor(l.tick/6)||!u)",
    "range.active()?(nb('rewind').disabled&&!d&&M(),g.display(l,s.id)):(!u&&!d&&M(),te(t!==Math.floor(l.tick/6)||!u))",
  );
  patch("function L(e,t){f=!0,N()", "function L(e,t){range.close();f=!0,N()");
  patch(
    '<body data-start="sumo">',
    '<body data-start="sumo"><style>' +
      readFileSync("Astra/range/style.css", "utf8") +
      readFileSync("Astra/range/race.css", "utf8") +
      "</style>",
  );
  return html;
}
if (process.argv[1]?.endsWith("/sandbox.mjs"))
  writeFileSync("Astra/index.html", sandbox());
