import {N,newGame,step,botTurn} from './game.mjs';
const $=s=>document.querySelector(s);
const ctx=$('canvas').getContext('2d');
const colors=['#69ccff','#ffa668'];
let game=newGame(), paths, mode='loading', queued=0, timer, model;
function reset(){
  game=newGame(); paths=game.players.map(p=>[p]); queued=0;
}
let frame;
function draw(progress=1){
  const cell=540/N;
  ctx.save();ctx.scale(cell/60,cell/60);
  ctx.fillStyle='#111d23'; ctx.fillRect(0,0,N*60,N*60);
  for(let y=0;y<N;y++) for(let x=0;x<N;x++){
    ctx.fillStyle=(x+y)%2?'#1a282f':'#1c2b32';ctx.fillRect(x*60+1,y*60+1,58,58);
    if(game.cells[y*N+x]===3){
      ctx.fillStyle='#536469';ctx.fillRect(x*60+2,y*60+2,56,56);
      ctx.fillStyle='#87989a';ctx.fillRect(x*60+2,y*60+2,56,4);
    }
  }
  paths.forEach((path,i)=>{
    ctx.strokeStyle=colors[i];ctx.lineWidth=15;ctx.lineJoin='round';ctx.lineCap='round';
    const head=game.players[i], prev=path.at(-2)??head;
    const p={x:prev.x+(head.x-prev.x)*progress,y:prev.y+(head.y-prev.y)*progress,dir:head.dir};
    ctx.beginPath();
    path.forEach((point,j)=>{
      const {x,y}=j===path.length-1?p:point;
      if(j)ctx.lineTo(x*60+30,y*60+30);else ctx.moveTo(x*60+30,y*60+30);
    });
    ctx.stroke();
    ctx.save();ctx.translate(p.x*60+30,p.y*60+30);ctx.rotate(p.dir*Math.PI/2);
    ctx.shadowColor=colors[i];ctx.shadowBlur=14;ctx.fillStyle=colors[i];ctx.beginPath();
    ctx.moveTo(0,-20);ctx.lineTo(16,14);ctx.lineTo(0,8);ctx.lineTo(-16,14);ctx.closePath();ctx.fill();ctx.restore();
  });
  ctx.restore();
  $('#counter').textContent='Ход '+String(game.ticks).padStart(2,'0');
}
function state(next,title,button){
  mode=next; $('#status').textContent=title; $('#action').textContent=button;
  $('#action').disabled=false;
  $('#left').disabled=$('#right').disabled=mode!=='running';
}
function tick(){
  step(game,[queued,botTurn(game,model)]); queued=0;
  paths.forEach((path,i)=>{if(path.at(-1)!==game.players[i])path.push(game.players[i]);});
  cancelAnimationFrame(frame);
  if(game.result!==null){
    draw();clearInterval(timer);state('over',['Бот выиграл','Ничья','Вы выиграли!'][game.result+1],'Ещё раз');
  } else {
    const start=performance.now();
    function animate(now){
      const progress=Math.min(1,Math.max(0,(now-start)/210));
      draw(progress);
      if(progress<1)frame=requestAnimationFrame(animate);
    }
    animate(start);
  }
}
function pause(){clearInterval(timer);cancelAnimationFrame(frame);draw();queued=0;state('paused','Пауза','Продолжить');}
function action(){
  if(mode==='loading')return;
  if(mode==='running'){pause();return;}
  if(mode==='over'){reset();draw();}
  state('running','Идёт дуэль','Пауза');timer=setInterval(tick,380);
}
function steer(turn){if(mode==='running')queued=turn;}
$('#left').onclick=()=>steer(-1);$('#right').onclick=()=>steer(1);$('#action').onclick=action;
addEventListener('keydown',e=>{
  if(!['ArrowLeft','ArrowRight','Space'].includes(e.code))return;
  e.preventDefault();if(e.repeat)return;
  if(e.code==='Space')action();else steer(e.code==='ArrowLeft'?-1:1);
});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='running')pause();});
reset();draw();
try {
  const res=await fetch('./model.json');
  if(!res.ok)throw Error();
  model=await res.json();state('ready','Готовы?','Начать игру');
} catch { $('#status').textContent='Не удалось загрузить модель';$('#action').textContent='Повторить';$('#action').disabled=false;$('#action').onclick=()=>location.reload(); }
