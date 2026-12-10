import {N, newGame, botTurn} from './game.mjs';

const dx = [0, 1, 0, -1], dy = [-1, 0, 1, 0];
const speed = 3.2, radius = .14;
const distance = (a,b) => Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
function moved(p, amount) {
  return {x:p.x + dx[p.dir]*amount, y:p.y + dy[p.dir]*amount, dir:p.dir};
}
function segmentDistance(p, a, b) {
  const x = Math.max(Math.min(a.x,b.x)-p.x, 0, p.x-Math.max(a.x,b.x));
  const y = Math.max(Math.min(a.y,b.y)-p.y, 0, p.y-Math.max(a.y,b.y));
  return Math.hypot(x,y);
}
export function newRace(layout) {
  const board = newGame(layout);
  const riders = board.players.map(p => ({...p, corners:[{...p}]}));
  return {board, riders, elapsed:0, botRemaining:0, result:null};
}
export function steer(rider, dir) {
  if ((rider.dir-dir)%2 === 0) return;
  const last = rider.corners.at(-1);
  if (last.x !== rider.x || last.y !== rider.y) rider.corners.push({x:rider.x,y:rider.y});
  rider.dir = dir;
}
function wallHit(cells,p) {
  for (const x of [Math.floor(p.x+.5-radius),Math.floor(p.x+.5+radius)]) {
    for (const y of [Math.floor(p.y+.5-radius),Math.floor(p.y+.5+radius)]) {
      if(x<0 || y<0 || x>=N || y>=N || cells[y*N+x]===3) return true;
    }
  }
  return false;
}
function trailHit(p, rider, own) {
  // Leave clearance near the current head so a fresh right-angle bend is legal.
  let trim = own ? .4 : 0;
  let end = rider;
  for(let i=rider.corners.length-1;i>=0;i--){
    const start=rider.corners[i], length=distance(start,end);
    if(length>trim){
      const frac=trim/length;
      const cut={x:end.x+(start.x-end.x)*frac,y:end.y+(start.y-end.y)*frac};
      if(segmentDistance(p,start,cut)<=radius*2) return true;
    }
    trim=Math.max(0,trim-length);
    end=start;
  }
  return false;
}
function planBot(race,model){
  const g=race.board;
  g.players=race.riders.map(p=>({x:Math.round(p.x),y:Math.round(p.y),dir:p.dir}));
  const bot=race.riders[1];
  const preferred=(bot.dir+botTurn(g,model)+4)%4;
  const choices=[preferred,bot.dir,(bot.dir+1)%4,(bot.dir+3)%4];
  for(const dir of choices){
    let clear=true;
    for(let i=1;i<=16;i++){
      const p=moved({...bot,dir},i/16);
      if(wallHit(g.cells,p)||race.riders.some((r,j)=>trailHit(p,r,j===1))){clear=false;break;}
    }
    if(clear){steer(bot,dir);return;}
  }
  steer(bot,preferred);
}
export function advance(race,seconds,model){
  let remaining=seconds*speed;
  while(remaining>1e-8 && race.result===null){
    if(race.botRemaining<1e-8){planBot(race,model);race.botRemaining=1;}
    // Sweep in intervals smaller than the trail radius, including on slow frames.
    const delta=Math.min(remaining,.06,race.botRemaining);
    const next=race.riders.map(p=>moved(p,delta));
    const meet=Math.hypot(next[0].x-next[1].x,next[0].y-next[1].y)<=2*radius;
    const hit=next.map((p,i)=>meet || wallHit(race.board.cells,p) ||
      race.riders.some((r,j)=>trailHit(p,r,i===j)));
    next.forEach((p,i)=>{
      Object.assign(race.riders[i],p);
      const x=Math.round(p.x),y=Math.round(p.y);
      if(!hit[i] && x>=0 && y>=0 && x<N && y<N)race.board.cells[y*N+x]=i+1;
    });
    if(hit.some(Boolean))race.result=Number(hit[1])-Number(hit[0]);
    race.elapsed+=delta/speed;
    remaining-=delta;
    race.botRemaining-=delta;
  }
}
