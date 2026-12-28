(()=>{

const $=s=>document.querySelector(s),c=$('canvas'),ctx=c.getContext('2d'),ink='#2A2724',paper='#F7F7F7',fog='#E2E2E0';
const title=$('h1'),sub=$('article p'),menu=[...document.querySelectorAll('.menu a')];

const clamp=x=>Math.min(1,Math.max(0,x)),ease=x=>1-(1-clamp(x))**3;
let w,h,d,land,rain,seed,t=0,prev=0,paused=matchMedia('(prefers-reduced-motion:reduce)').matches;
if(paused||location.hash==="#home")t=8;
function random(){return (seed=seed*16807%2147483647)/2147483647}
const letters='ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎ';

function ridge(x,l){
 let u=x/w,v=Math.abs(2*u-1),a=Math.sin;
 return h*([.745,.812,.88,.95][l]-[.10,.094,.078,.065][l]*a(v*2.3)+.025*a(u*10+l*2.5)+.016*a(18*u+l*1.2)+.006*a(29*u+l));
}
function glyph(a,g,x,y,r,size,alpha,color){
 a.save();a.translate(x,y);a.rotate(r);a.globalAlpha=alpha;a.fillStyle=color;a.textAlign='center';a.textBaseline='middle';a.font='400 '+size+'px Solmoe,serif';a.fillText(g,0,0);a.restore()
}
function letter(){return letters[Math.floor(random()*14)]}
function resize(){
 seed=78;w=c.clientWidth;h=c.clientHeight;d=Math.min(2,devicePixelRatio);
 c.width=w*d;c.height=h*d;ctx.scale(d,d);
 let unit=Math.min(24,Math.max(14,h*.025),w<600?17:24);
 land=[];
 for(let l=0;l<4;l++){
 let layer=document.createElement('canvas');layer.width=c.width;layer.height=c.height;
 let a=layer.getContext('2d');a.scale(d,d);
 let size=unit*[.77,.98,1.14,.91][l];
 a.beginPath();a.moveTo(0,h);
 for(let x=0;x<w+3;x+=2)a.lineTo(x,ridge(x,l)+size*.31+random()*1.5);
 a.lineTo(w,h);a.fillStyle=paper;a.fill();a.fillStyle=fog;a.globalAlpha=[.27,.48,.73,1][l];a.fill();a.globalAlpha=1;
 for(let j=0;j<Math.ceil(.34*h/(size*.8))+1;j++){
 for(let x=-random()*size;x<w+size;){
 let z=size*(.83+random()*.31),y=ridge(x,l)+j*size*.8+(random()-.5)*size*.19;
 if(y<h+size)glyph(a,letter(),x,y,(random()-.5)*.85+(ridge(x+3,l)-ridge(x-3,l))*.11,Math.round(z),[.21,.32,.43,.54][l]*(.73+.27*random()),ink);
 x+=z*(.8+.19*random())
 }}
 land.push(layer)
 }
 rain=Array.from({length:Math.max(26,Math.round(w*h/15600))},()=>({x:random()*w,phase:random(),rot:random()*1.6-.8,period:3.3+random()*4.8,g:letter(),s:Math.round(unit*(.78+random()*.64)),alpha:.35+random()*.65}));
 draw()
}
function draw(){
 ctx.clearRect(0,0,w,h);
 let offset=l=>h*.42*(1-ease((t-.14-(3-l)*.48)/3.25));
 land.forEach((layer,l)=>ctx.drawImage(layer,0,offset(l),w,h));
 for(let b of rain){
 let p=(t/b.period+b.phase)%1,x=b.x+19*Math.sin(t*1.07+b.phase*50),floor=Math.min(...land.map((_,l)=>ridge(x,l)+offset(l)))-b.s*.4;
 let y=p<.92?-35+(floor+35)*(.65*p/.92+.35*(p/.92)**2):floor-4*Math.sin((p-.92)/.08*Math.PI);
 let edge=Math.max(Math.abs(x/w-.5)/(w<600?.43:.255),Math.abs(y/h-.395)/.32);
 let alpha=b.alpha*(1-ease((t-1.85)/1.45)*(1-.67*clamp((edge-.83)*4)))*clamp((1-p)*16);
 if(y<(w<=740?110:86))alpha*=.08;
 glyph(ctx,b.g,x,y,b.rot*Math.sin(p*4+b.phase),b.s,alpha,ink);
 }
 for(let [el,start] of [[title,2.35],[sub,3.25],...menu.map((el,i)=>[el,4.35+i*.16])]){
 let k=ease((t-start)/1.75);el.style.opacity=k;el.style.transform='translateY('+(1-k)*(el===title?h*.33:22)+'px)';el.style.visibility=k?'visible':'hidden'
 }
}
function tick(now){if(!paused){t+=Math.min(.08,(now-prev)/1000);draw()}prev=now;if(!paused)requestAnimationFrame(tick)}
window.onresize=resize;Promise.allSettled([document.fonts.load('500 80px Solmoe'),document.fonts.load('400 24px Solmoe')]).then(()=>{resize();prev=performance.now();requestAnimationFrame(tick)});

})();