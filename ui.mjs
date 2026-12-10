import {N} from './game.mjs';
import {newRace,advance,steer} from './realtime.mjs';
const $=s=>document.querySelector(s);
const ctx=$('canvas').getContext('2d');
const colors=['#69ccff','#ffa668'];
let race=newRace(), mode='loading', frame, lastTime, model;
const controls=[...document.querySelectorAll('[data-dir]')];
function draw(){
  const cell=540/N;
  ctx.save();ctx.scale(cell/60,cell/60);
  ctx.fillStyle='#111d23'; ctx.fillRect(0,0,N*60,N*60);
  for(let y=0;y<N;y++) for(let x=0;x<N;x++){
    ctx.fillStyle=(x+y)%2?'#1a282f':'#1c2b32';ctx.fillRect(x*60+1,y*60+1,58,58);
    if(race.board.cells[y*N+x]===3){
      ctx.fillStyle='#536469';ctx.fillRect(x*60+2,y*60+2,56,56);
      ctx.fillStyle='#87989a';ctx.fillRect(x*60+2,y*60+2,56,4);
    }
  }
  race.riders.forEach((p,i)=>{
    ctx.strokeStyle=colors[i];ctx.lineWidth=15;ctx.lineJoin='round';ctx.lineCap='round';
    ctx.beginPath();
    p.corners.forEach(({x,y},j)=>{
      if(j)ctx.lineTo(x*60+30,y*60+30);else ctx.moveTo(x*60+30,y*60+30);
    });
    ctx.lineTo(p.x*60+30,p.y*60+30);
    ctx.stroke();
    ctx.save();ctx.translate(p.x*60+30,p.y*60+30);ctx.rotate(p.dir*Math.PI/2);
    ctx.shadowColor=colors[i];ctx.shadowBlur=14;ctx.fillStyle=colors[i];ctx.beginPath();
    ctx.moveTo(0,-20);ctx.lineTo(16,14);ctx.lineTo(0,8);ctx.lineTo(-16,14);ctx.closePath();ctx.fill();ctx.restore();
  });
  ctx.restore();
  $('#counter').textContent=Math.floor(race.elapsed/60)+':'+String(Math.floor(race.elapsed)%60).padStart(2,'0');
}
function state(next,title,button){
  mode=next; $('#status').textContent=title; $('#action').textContent=button;
  $('#action').disabled=false;
  for(const button of controls) button.disabled=mode!=='running';
}
function sync(now){
  advance(race,Math.max(0,now-lastTime)/1000,model);
  lastTime=now;
  if(race.result!==null){
    cancelAnimationFrame(frame);
    state('over',['Бот выиграл','Ничья','Вы выиграли!'][race.result+1],'Ещё раз');
  }
  draw();
}
function animate(now){
  if(mode!=='running')return;
  sync(Math.max(lastTime,now));
  if(mode==='running')frame=requestAnimationFrame(animate);
}
function pause(){
  cancelAnimationFrame(frame);
  state('paused','Пауза','Продолжить');
}
function action(){
  if(mode==='loading')return;
  if(mode==='running'){pause();return;}
  if(mode==='over')race=newRace();
  state('running','Идёт дуэль','Пауза');
  lastTime=performance.now();
  frame=requestAnimationFrame(animate);
}
function changeDirection(dir){
  if(mode!=='running')return;
  sync(performance.now());
  if(mode==='running')steer(race.riders[0],dir);
}
for(const button of controls){
  button.onpointerdown=e=>{e.preventDefault();changeDirection(Number(button.dataset.dir));};
  button.onclick=e=>{if(e.detail===0)changeDirection(Number(button.dataset.dir));};
}
$('#action').onclick=action;
const directions={KeyW:0,KeyD:1,KeyS:2,KeyA:3,ArrowUp:0,ArrowRight:1,ArrowDown:2,ArrowLeft:3};
addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey)return;
  if(e.code!=='Space' && !(e.code in directions))return;
  e.preventDefault();if(e.repeat)return;
  if(e.code==='Space')action();else changeDirection(directions[e.code]);
});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='running')pause();});
draw();
try {
  const res=await fetch('./model.json');
  if(!res.ok)throw Error();
  model=await res.json();state('ready','Готовы?','Начать игру');
} catch { $('#status').textContent='Не удалось загрузить модель';$('#action').textContent='Повторить';$('#action').disabled=false;$('#action').onclick=()=>location.reload(); }
