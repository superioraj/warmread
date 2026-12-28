(()=>{

const $=s=>document.querySelector(s),c=$('canvas'),ctx=c.getContext('2d'),ink='#2A2724',paper='#F7F7F7',fog='#E2E2E0';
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

land.forEach(layer=>ctx.drawImage(layer,0,0,w,h))
}
document.fonts.ready.then(resize);window.onresize=resize
})();