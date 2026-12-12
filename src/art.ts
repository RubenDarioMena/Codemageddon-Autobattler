import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {radius} from './config'
import type {Frame} from './duel'

function art(n:number,draw:(g:CanvasRenderingContext2D)=>void){
 const el=document.createElement('canvas');el.width=el.height=n
 draw(el.getContext('2d')!)
 const tex=new T.CanvasTexture(el);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8
 return tex
}
function paper(scan:boolean){
 return art(2048,g=>{
 g.fillStyle=scan?'#091e3b':'#d5b380';g.fillRect(0,0,2048,2048)
 g.translate(1024,1024)
 const ink=scan?'#66c6ff':'#513a2a'
 function ring(r:number,width:number,color:string,dash:number[]=[]){
 g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.lineWidth=width;g.strokeStyle=color;g.setLineDash(dash);g.stroke();g.setLineDash([])
 }
 if(!scan){
 let seed=32;const rnd=()=>((seed=Math.imul(seed,16807)>>>0)/4294967296)
 const px=g.getImageData(0,0,2048,2048)
 for(let i=0;i<px.data.length;i+=4){let v=(rnd()-.5)*20+Math.sin(i%8192*.125)*2;for(let j=0;j<3;j++)px.data[i+j]+=v}
 g.putImageData(px,0,0)
 for(let i=0;i<95000;i++){
 g.fillStyle=rnd()<.5?'#69321120':'#fffce633';g.fillRect(rnd()*2048-1024,rnd()*2048-1024,1+rnd()*8,1+rnd()*2)
 }
 }else{
 g.fillStyle='#204971';for(let j=-1000;j<=1000;j+=50){g.fillRect(-1024,j,2048,2);g.fillRect(j,-1024,2,2048)}
 for(let i=100;i<900;i+=100)ring(i,2,'#3277a8')
 }
 ring(998,9,ink);ring(948,58,scan?'#0c447b':'#594334')
 ring(902,8,ink);ring(844,4,ink+'98',[18,14])
 ring(938,5,scan?'#98f4ff':'#efcc91')
 for(let i=0;i<180;i++){
 g.fillStyle=scan?'#98efff':'#f9dfac';g.fillRect(-3,951,6,i%5===0?23:10);g.rotate(Math.PI/90)
 }
 for(let j=0;j<2;j++){
 const color=j?(scan?'#ff5368':'#b43521'):(scan?'#35f1ff':'#057579')
 g.strokeStyle=color;g.fillStyle=color;g.lineWidth=27;g.beginPath();g.arc(0,0,890,Math.PI-.53,Math.PI+.53);g.stroke()
 g.fillRect(-280,-202,24,404)
 for(const k of [-1,1]){
 g.fillRect(-280,k*202-4, -80,8);g.fillRect(-730,k*202-4,80,8);g.fillRect(-730,k*202-4,8,-52*k)
 }
 for(let i=0;i<4;i++){g.beginPath();g.moveTo(-778-i*20,-44);g.lineTo(-755-i*20,0);g.lineTo(-778-i*20,44);g.lineWidth=9;g.stroke()}
 g.rotate(Math.PI)
 }
 g.globalAlpha=.72
 ring(184,7,ink);ring(166,3,ink);ring(199,12,ink,[3,10])
 g.fillStyle=ink
 for(let k=0;k<2;k++){
 for(let i=240;i<810;i+=40)g.fillRect(-2,i,4,21)
 g.rotate(Math.PI)
 }
 // Stencilled bot insignia.
 g.beginPath();g.roundRect(-110,-58,220,136,27);g.moveTo(-76,-16);g.rect(-76,-16,152,48);g.fill('evenodd')
 g.fillRect(-48,-8,21,32);g.fillRect(27,-8,21,32);g.fillRect(-6,-96,12,40);g.fillRect(-23,-111,46,23)
 g.globalAlpha=1
 for(let k=0;k<4;k++){g.rotate(Math.PI/2);g.fillStyle=ink;g.fillRect(490,515,52,5);g.fillRect(514,492,5,52)}
 })
}
const hex=['#08bfc5','#f54530']
function box(parent:T.Object3D,w:number,h:number,d:number,x:number,y:number,z:number,color:string,r=.016){
 const mesh=new T.Mesh(r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({color,roughness:.84}))
 mesh.position.set(x,y,z);mesh.castShadow=mesh.receiveShadow=true;parent.add(mesh);return mesh
}
function drum(parent:T.Object3D,r:number,h:number,y:number,color:string,n=128){
 const m=new T.Mesh(new T.CylinderGeometry(r,r,h,n),new T.MeshStandardMaterial({color}));m.position.y=y;m.receiveShadow=true;parent.add(m);return m
}
function robot(i:number){
 const root=new T.Group(),body=new T.Group(),wire=new T.Group()
 root.add(body,wire)
 const color=hex[i],black='#1a2130',rubber='#252830',cream='#fff1ca',dark=i?'#a6211a':'#006476'
 const wheels:T.Group[]=[]
 box(body,1.38,.36,1.02,0,-.05,0,black,.08)
 box(body,1.34,.31,.85,-.03,.17,0,color,.055)
 box(body,1.07,.21,.81,-.06,.38,0,dark,.045)
 box(body,.92,.26,.78,-.065,.46,0,color,.06)
 box(body,.12,.24,.74,.386,.44,0,black,.045)
 for(const sign of [-1,1]){
 const eye=box(body,.025,.088,.16,.45,.46,sign*.165,'#deffff')
 eye.material.emissive.set('#ccffff');eye.rotation.x=sign*.22
 box(body,.88,.24,.06,-.05,.405,sign*.402,color)
 box(body,.48,.14,.02,-.11,.41,sign*.44,dark)
 for(let j=0;j<3;j++)box(body,.045,.12,.03,-.29+j*.1,.414,sign*.455,black).rotation.z=-.28
 box(body,1.44,.076,.20,0,.309,sign*.489,color)
 box(body,.21,.09,.213,.435,.31,sign*.489,cream)
 for(const x of [-.405,.405]){
 const wh=new T.Group();wh.position.set(x,-.047,sign*.505);body.add(wh);wheels.push(wh)
 const hub=(r:number,d:number,z:number,c:string)=>{const m=drum(wh,r,d,0,c,16);m.rotation.x=Math.PI/2;m.position.z=sign*z;m.castShadow=true}
 hub(.284,.27,0,black);hub(.23,.035,.146,rubber);hub(.168,.05,.163,color);hub(.111,.06,.173,dark);hub(.059,.07,.185,cream)
 for(let j=0;j<14;j++){let a=j*Math.PI/7;box(wh,.098,.05,.276,.284*Math.sin(a),.284*Math.cos(a),0,rubber,.005).rotation.z=-a}
 }
 }
 box(body,.21,.43,1.12,.68,-.063,0,color,.034).rotation.z=.32
 box(body,.08,.09,1.18,.783,-.256,0,black)
 for(const sign of [-1,1])box(body,.025,.13,.225,.788,-.04,sign*.345,cream).rotation.z=.32
 box(body,.94,.013,.105,-.065,.592,-.254,cream)
 const label=art(256,g=>{g.font='900 185px Arial';g.fillStyle='#fff9df';g.textAlign='center';g.fillText('0'+(i+1),128,193)})
 const decal=new T.Mesh(new T.PlaneGeometry(.59,.45),new T.MeshBasicMaterial({map:label,transparent:true}))
 decal.rotation.x=-Math.PI/2;decal.position.set(-.023,.601,.075);body.add(decal)
 box(body,.045,.48,.045,-.495,.73,-.27,black)
 box(body,.117,.117,.117,-.495,.976,-.27,color,.032)
 for(let j=0;j<4;j++)box(body,.04,.14,.085,-.707,.165,j*.135-.205,black)
 const tint=i?'#ff5264':'#00f5ff'
 for(const [w,h,d,x,y] of [[1.55,.7,1.23,0,0],[.92,.25,.8,-.065,.46]]){
 const geo=new T.BoxGeometry(w,h,d)
 const m=new T.LineSegments(new T.EdgesGeometry(geo),new T.LineBasicMaterial({color:tint}));m.position.set(x,y,0);wire.add(m)
 const volume=new T.Mesh(geo,new T.MeshBasicMaterial({color:tint,transparent:true,opacity:.17}));volume.position.copy(m.position);wire.add(volume)
 }
 const arrow=new T.ArrowHelper(new T.Vector3(1,0,0),new T.Vector3(0,.03,0),1.8,tint,.24,.22);wire.add(arrow)
 const center=new T.Mesh(new T.SphereGeometry(.09),new T.MeshBasicMaterial({color:'#fff'}));wire.add(center)
 return {root,body,wire,wheels}
}
export function createScene(canvas:HTMLCanvasElement){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true})
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-6,6,6,-6,.1,100)
 const hemi=new T.HemisphereLight(0xfffaff,0xffceaa,1.65);scene.add(hemi)
 const sun=new T.DirectionalLight(0xffecd3,2.3);sun.position.set(-5,10,4);sun.castShadow=true;sun.shadow.mapSize.set(1536,1536);Object.assign(sun.shadow.camera,{left:-7,right:7,top:7,bottom:-7});sun.shadow.normalBias=.012;scene.add(sun)
 const rim=new T.DirectionalLight(0xbbeaff,1.5);rim.position.set(2,4,-5);scene.add(rim)
 const arena=new T.Group(),deck=new T.Group();scene.add(arena,deck)
 const flute=art(256,g=>{g.fillStyle='#6d4429';g.fillRect(0,0,256,256);g.strokeStyle='#daab6a';g.lineWidth=10;g.beginPath();for(let i=0;i<=256;i++)g.lineTo(i,128+119*Math.sin(i*Math.PI/32));g.stroke()})
 flute.wrapS=T.RepeatWrapping;flute.repeat.x=49
 for(let j=0;j<3;j++){
 drum(deck,radius,.04,-.02-.155*j,'#c78e58')
 drum(deck,radius-.013,.118,-.096-.155*j,'#ffffff').material.map=flute
 }
 drum(deck,radius,.035,-.478,'#d69550')
 const top=new T.Mesh(new T.CircleGeometry(radius,160),new T.MeshStandardMaterial({map:paper(false)}));top.rotation.x=-Math.PI/2;top.position.y=.002;top.receiveShadow=true;deck.add(top)
 const sim=new T.Mesh(top.geometry,new T.MeshBasicMaterial({map:paper(true)}));sim.rotation.x=-Math.PI/2;arena.add(sim)
 const bots=[robot(0),robot(1)];bots.forEach(b=>scene.add(b.root))
 const shadowTex=art(128,g=>{let a=g.createRadialGradient(64,64,15,64,64,65);a.addColorStop(0,'#000a');a.addColorStop(1,'#0000');g.fillStyle=a;g.fillRect(0,0,128,128)})
 const shadows=bots.map(()=>{const s=new T.Mesh(new T.PlaneGeometry(2.56,2.08),new T.MeshBasicMaterial({transparent:true,map:shadowTex,depthWrite:false}));s.rotation.x=-Math.PI/2;scene.add(s);return s})
 const line=new T.Line(new T.BufferGeometry(),new T.LineDashedMaterial({color:'#ffde62',dashSize:.1,gapSize:.08}));arena.add(line)
 const velocity=bots.map(()=>{let a=new T.ArrowHelper(new T.Vector3(1,0,0),new T.Vector3(),1,0xffdc62);arena.add(a);return a})
 const sparks=Array.from({length:32},(_,i)=>{const m=new T.Mesh(new T.BoxGeometry(.04,.04,.22),new T.MeshBasicMaterial({color:i%2?'#ffac20':'#fff7bb'}));scene.add(m);return m})
 const flash=new T.PointLight('#ffb736',0,4);scene.add(flash)
 let yaw=.24,pitch=.635,zoom=1,w=0,h=0
 function reset(){yaw=.24;pitch=.635;zoom=1}
 function draw(frame:Frame,scan:boolean,impact?:{age:number,f:Frame}){
 if(canvas.clientWidth!==w||canvas.clientHeight!==h){w=canvas.clientWidth;h=canvas.clientHeight;renderer.setPixelRatio(Math.min(devicePixelRatio,1.8));renderer.setSize(w,h,false)}
 const span=Math.max(11.15, (10.2*Math.sin(pitch)+2)*w/h)/zoom
 Object.assign(cam,{left:-span/2,right:span/2,top:span*h/w/2,bottom:-span*h/w/2})
 cam.position.set(15*Math.sin(yaw)*Math.cos(pitch),15*Math.sin(pitch),15*Math.cos(yaw));cam.lookAt(0,.32,0);cam.updateProjectionMatrix()
 deck.visible=!scan;arena.visible=scan
 const points=frame.bots.map((state,i)=>{
 const {root,body,wire,wheels}=bots[i];body.visible=!scan;wire.visible=scan
 root.position.copy(state.p);root.quaternion.copy(state.q)
 wheels.forEach(obj=>obj.rotation.z=-state.p.x*3.2*(i?-1:1))
 shadows[i].visible=!scan&&state.borde>0;shadows[i].position.set(state.p.x,.01,state.p.z)
 const dir=new T.Vector3(state.v.x,0,state.v.z)
 const a=velocity[i];a.position.copy(root.position);a.position.y+=.75;a.visible=dir.length()>.05;a.setLength(dir.length()*.5,.2,.14);a.setDirection(dir.normalize())
 return root.position
 })
 if(scan){line.geometry.setFromPoints(points);line.computeLineDistances()}
 flash.intensity=0
 sparks.forEach((m,i)=>{
 m.visible=!!impact&&!scan
 if(!impact||scan)return
 const t=impact.age,angle=i*13.58,dist=t*(2+i%6),[a,b]=impact.f.bots
 m.position.copy(a.p).lerp(b.p,.5)
 if(!i){flash.position.copy(m.position);flash.position.y+=.65;flash.intensity=35*Math.max(0,1-t*5)}
 m.position.x+=Math.cos(angle)*dist;m.position.z+=Math.sin(angle)*dist;m.position.y+=t*(2+i%7)-8*t*t
 m.rotation.set(i+8*t,angle,i*3);m.scale.setScalar(1-t*2)
 })
 renderer.render(scene,cam)
 return points.map(p=>{const v=p.clone();v.y+=1.55;v.project(cam);return {x:(v.x+1)*w/2,y:(1-v.y)*h/2}})
 }
 return {draw,reset,orbit:(dx:number,dy:number)=>{yaw-=dx*.008;pitch=T.MathUtils.clamp(pitch+dy*.005,.31,1.53)},scale:(v:number)=>zoom=T.MathUtils.clamp(zoom*v,.67,2.2)}
}
