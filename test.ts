import {duel,standard,defaults,ready} from './src/duel'
await ready
for (const [lang,code] of [...Object.entries(defaults),['js','mover(0,0)'],['js','mover(-1,0)']]){
 const start=performance.now()
 const {frames,result}=duel({build:standard,lang,code})
 console.log(lang,result,frames.length,frames.filter(f=>f.hit).length,frames[0].bots[0].line,Math.round(performance.now()-start),'ms')
 console.log(frames.filter((_,i)=>i%120===0).slice(0,4).map(f=>f.bots.map(b=>[b.p.x.toFixed(2),b.p.z.toFixed(2)])))
}
