export const N = 17;
const dx = [0, 1, 0, -1], dy = [-1, 0, 1, 0];
// Each half-layout is reflected through the centre for a symmetric start.
const layouts = [
  [[6,4],[7,4],[8,4],[3,11],[3,12]],
  [[5,5],[5,6],[5,7],[8,2],[9,2]],
  [[3,4],[4,4],[5,4],[7,10],[7,11],[7,12]],
];
export function newGame(layout = Math.floor(Math.random()*layouts.length)) {
  const cells = new Uint8Array(N * N);
  for (const [x,y] of layouts[layout]) {
    cells[y*N+x] = cells[(N-1-y)*N+N-1-x] = 3;
  }
  const players = [{x: 2, y: 8, dir: 1}, {x: 14, y: 8, dir: 3}];
  players.forEach((p, i) => { cells[p.y * N + p.x] = i + 1; });
  return {cells, players, ticks: 0, result: null};
}
export function target(p, turn) {
  const dir = (p.dir + turn + 4) % 4;
  return {x: p.x + dx[dir], y: p.y + dy[dir], dir};
}
export function free(cells, {x,y}) {
  return x >= 0 && x < N && y >= 0 && y < N && cells[y*N+x] === 0;
}
export function step(g, turns) {
  if (g.result !== null) return;
  const next = g.players.map((p,i) => target(p, turns[i]));
  const same = next[0].x === next[1].x && next[0].y === next[1].y;
  const alive = next.map(p => !same && free(g.cells, p));
  next.forEach((p,i) => {
    if (alive[i]) { g.players[i] = p; g.cells[p.y*N+p.x] = i+1; }
  });
  g.ticks++;
  if (!alive.every(Boolean)) g.result = Number(alive[0]) - Number(alive[1]);
}
export function encode(g,i) {
  const p = g.players[i], other = g.players[1-i];
  const input = new Float32Array(81);
  const right=(p.dir+1)%4;
  for(let row=0; row<9; row++) for(let col=0; col<9; col++){
    const x=p.x+(col-4)*dx[right]+(4-row)*dx[p.dir];
    const y=p.y+(col-4)*dy[right]+(4-row)*dy[p.dir];
    let value=free(g.cells,{x,y})?0:-1;
    if(x===p.x && y===p.y) value=1;
    if(x===other.x && y===other.y) value=.5;
    input[row*9+col]=value;
  }
  return input;
}
function policy(g,model) {
  const x=encode(g,1), hidden=new Float32Array(32);
  for(let h=0;h<32;h++){
    let sum=model.b[h];
    for(let j=0;j<x.length;j++) sum+=x[j]*model.w[j*32+h];
    hidden[h]=Math.max(0,sum);
  }
  const scores=model.c.slice();
  for(let a=0;a<3;a++) for(let h=0;h<32;h++) scores[a]+=hidden[h]*model.v[h*3+a];
  return scores;
}

const turns=[0,-1,1];
function legal(g,i){
  return turns.filter(t=>free(g.cells,target(g.players[i],t)));
}

// Shortest arrival times approximate which rider can seal off each cell first.
function distances(g,player){
  const dist=new Int16Array(N*N).fill(-1);
  const queue=new Int16Array(N*N);
  const start=player.y*N+player.x;
  queue[0]=start; dist[start]=0;
  let end=1;
  for(let head=0;head<end;head++){
    const pos=queue[head], x=pos%N;
    for(const n of [x>0?pos-1:-1,x<N-1?pos+1:-1,pos-N,pos+N]){
      if(n<0 || n>=dist.length || g.cells[n] || dist[n]>=0) continue;
      dist[n]=dist[pos]+1; queue[end++]=n;
    }
  }
  return dist;
}
function territory(g){
  const [human,bot]=g.players.map(p=>distances(g,p));
  let balance=0;
  for(let j=0;j<bot.length;j++){
    if(bot[j]>=0 && (human[j]<0 || bot[j]<human[j])) balance++;
    if(human[j]>=0 && (bot[j]<0 || human[j]<bot[j])) balance--;
  }
  return balance;
}
function forecast(g,turn,depth){
  let worst=Infinity;
  const replies=legal(g,0);
  for(const reply of replies.length?replies:[0]){
    const next={...g, cells:g.cells.slice(), players:g.players.slice()};
    step(next,[reply,turn]);
    let value;
    if(next.result!==null) value=-next.result*(1000+depth);
    else {
      const options=legal(next,1);
      if(!options.length) value=legal(next,0).length?-1000:0;
      else if(depth===1) value=territory(next);
      else value=Math.max(...options.map(t=>forecast(next,t,depth-1)));
    }
    worst=Math.min(worst,value);
  }
  return worst;
}
export function botTurn(g,model){
  const neural=policy(g,model);
  let best=0, high=-Infinity;
  for(const turn of legal(g,1)){
    const score=forecast(g,turn,2)+2*Math.tanh(neural[turn+1]);
    if(score>high){ high=score; best=turn; }
  }
  return best;
}
