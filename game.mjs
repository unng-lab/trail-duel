export const N = 9;
const dx = [0, 1, 0, -1], dy = [-1, 0, 1, 0];
export function newGame() {
  const cells = new Uint8Array(N * N);
  const players = [{x: 1, y: 4, dir: 1}, {x: 7, y: 4, dir: 3}];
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
  const input = new Float32Array(N*N);
  for (let y=0;y<N;y++) for (let x=0;x<N;x++) {
    let u=x, v=y;
    for (let k=0;k<p.dir;k++) [u,v]=[v,N-1-u];
    let value = g.cells[y*N+x] ? -1 : 0;
    if (x===p.x && y===p.y) value=1;
    if (x===other.x && y===other.y) value=0.5;
    input[v*N+u]=value;
  }
  return input;
}
export function botTurn(g, model) {
  const x=encode(g,1), hidden=new Float32Array(32);
  for(let h=0;h<32;h++){
    let sum=model.b[h];
    for(let j=0;j<x.length;j++) sum+=x[j]*model.w[j*32+h];
    hidden[h]=Math.max(0,sum);
  }
  const scores=model.c.slice();
  for(let a=0;a<3;a++) for(let h=0;h<32;h++) scores[a]+=hidden[h]*model.v[h*3+a];
  const moves=[-1,0,1].filter(t=>free(g.cells,target(g.players[1],t)));
  return moves.reduce((best,t)=>scores[t+1]>scores[best+1]?t:best,moves[0]??0);
}
