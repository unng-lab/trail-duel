// Generate imitation examples from two territory-seeking players.
import {N, newGame, free, target, encode, step} from '../game.mjs';
import {writeFileSync} from 'node:fs';
const examples=[];
function score(g,p,t) {
  const start=target(p,t);
  if (!free(g.cells,start)) return -100;
  const seen=g.cells.slice(), queue=[start];
  seen[start.y*N+start.x]=3;
  let near=0;
  for(let i=0;i<queue.length;i++) {
    const pos=queue[i];
    for(const turn of [-1,0,1,2]){
      const n=target(pos,turn);
      if(free(seen,n)){
        seen[n.y*N+n.x]=3; queue.push(n);
        if(i===0) near++;
      }
    }
  }
  return queue.length+near*.5+Math.random()*.4;
}
for(let game=0;game<500;game++){
  const g=newGame();
  while(g.result===null){
    const turns=g.players.map((p,i)=>{
      const scores=[-1,0,1].map(t=>score(g,p,t));
      const a=scores.indexOf(Math.max(...scores));
      if(scores[a]>0) examples.push(...encode(g,i),a);
      const legal=[0,1,2].filter(j=>scores[j]>0);
      return (legal.length && Math.random()<.18 ? legal[Math.floor(Math.random()*legal.length)] : a)-1;
    });
    step(g,turns);
  }
}
writeFileSync(process.argv[2],new Float32Array(examples));
