// Shot maths. Points are [x right, y up] in yards; angles in degrees, + is right.
{
const R=Math.PI/180, dist=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]), ang=(a,b)=>Math.atan2(b[0]-a[0],b[1]-a[1])/R,
 at=(p,g,d)=>[p[0]+d*Math.sin(g*R),p[1]+d*Math.cos(g*R)], norm=g=>((g+540)%360)-180;
const mid=P=>{let a=0,x=0,y=0;P.forEach((p,i)=>{const q=P[(i+1)%P.length],k=p[0]*q[1]-q[0]*p[1];a+=k;x+=(p[0]+q[0])*k;y+=(p[1]+q[1])*k});return[x/3/a,y/3/a]};
const inside=(p,P)=>{let c=false;P.forEach((a,i)=>{const b=P[(i+1)%P.length];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])c=!c});return c};
const dense=P=>P.flatMap((a,i)=>{const b=P[(i+1)%P.length],n=Math.ceil(dist(a,b)/4)||1;return Array.from({length:n},(_,k)=>[a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n])});
const near=(p,P,r)=>inside(p,P)||dense(P).some(q=>dist(p,q)<=r);
// Rules of thumb: headwind 1%/mph, tailwind 0.5%/mph, cool air 0.1%/F, crosswind drift 0.6%/mph.
const wind=(from,mph,shot)=>{const r=(from-shot)*R;return{head:mph*Math.cos(r),cross:mph*Math.sin(r)}};
const plays=(d,head,temp,base)=>d*(1+head*(head>0?.01:.005)+(base-temp)*.001);
const drift=cross=>Math.atan(-cross*.006)/R;
const pick=(clubs,d)=>clubs.reduce((b,c)=>Math.abs(c[1]-d)<Math.abs(b[1]-d)||(Math.abs(c[1]-d)===Math.abs(b[1]-d)&&c[1]>b[1])?c:b);
// Consistent miss: last 6 full swings of similar length, at least 3, two thirds on one side.
const missFix=(shots,yd)=>{const full=shots.filter(s=>s.d>=80),like=full.filter(s=>(s.cy>=180)===(yd>=180)),pool=(like.length>=3?like:full).slice(-6),n=pool.length;
 if(n<3)return{deg:0,n};
 const e=pool.map(s=>s.err).sort((a,b)=>a-b),m=n%2?e[(n-1)/2]:(e[n/2-1]+e[n/2])/2,same=pool.filter(s=>Math.sign(s.err)===Math.sign(m)&&Math.abs(s.err)>=2).length;
 if(Math.abs(m)<2||same<n*2/3)return{deg:0,n};
 return{deg:-Math.max(-8,Math.min(8,m*n/(n+2))),n,same,m}};
// Hazards within 35 yd either side of the shot line.
const along=(ball,to,P,max)=>{const g=ang(ball,to),pts=dense(P).map(q=>{const d=dist(ball,q),t=(ang(ball,q)-g)*R;return[d*Math.cos(t),d*Math.sin(t)]}).filter(q=>q[0]>8&&q[0]<max&&Math.abs(q[1])<35);
 if(!pts.length)return null;const a=pts.map(q=>q[0]),l=pts.map(q=>q[1]),lo=Math.min(...l),hi=Math.max(...l);
 let cross=pts;const across=lo<-2&&hi>2;if(across)cross=pts.filter(q=>Math.abs(q[1])<12);if(!cross.length)cross=pts;
 return{near:Math.min(...cross.map(q=>q[0])),far:Math.max(...cross.map(q=>q[0])),side:across?'across':(lo+hi)/2<0?'left':'right',gap:across?0:Math.min(...l.map(Math.abs))}};
const path=L=>L.slice(1).flatMap((b,i)=>{const a=L[i],n=Math.ceil(dist(a,b)/2);return Array.from({length:n},(_,k)=>[a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n])}).concat([L[L.length-1]]);
const teeSpot=(L,yds)=>{let left=yds;for(let i=L.length-1;i>0;i--){const s=dist(L[i],L[i-1]);if(left<=s||i===1){return at(L[i],ang(L[i],L[i-1]),Math.min(left,s))}left-=s}};
const tee=(h,t)=>h.tees?.[t]||teeSpot(h.line,h.yd[t]);
const dry=(h,p)=>!h.water.some(w=>near(p,w,12));
// Furthest dry spot on the centre line within reach yards.
const advance=(h,ball,reach)=>{const c=mid(h.green),D=dist(ball,c),P=path(h.line).filter(p=>dist(p,c)<D-20&&dist(ball,p)<=reach&&dist(p,c)>15);
 for(let i=P.length-1;i>=0;i--)if(dry(h,P[i])&&dist(ball,P[i])>reach*.5)return P[i];return P[P.length-1]||c};
const layup=(h,ball,fav,reach)=>{const c=mid(h.green),D=dist(ball,c);if(D<fav+40)return null;const ok=path(h.line).filter(p=>dist(ball,p)<=reach&&dist(ball,p)>30&&dist(p,c)<D&&dry(h,p));
 return ok.length?ok.reduce((b,p)=>Math.abs(dist(p,c)-fav)<Math.abs(dist(b,c)-fav)?p:b):null};
const myPars=(H,target)=>{const x=target-H.reduce((s,h)=>s+h.par,0),b=Math.floor(x/18),r=x-b*18;return H.map(h=>h.par+b+(h.si<=r?1:0))};
globalThis.G={dist,ang,at,norm,mid,inside,near,wind,plays,drift,pick,missFix,along,tee,advance,layup,dry,myPars};
}
// GPS fix to a hole's local yards.
G.local=(h,lat,lon)=>{const X=(lon-GEO.lon)*GEO.kx-h.o[0],Y=(lat-GEO.lat)*GEO.ky-h.o[1];return[X*h.o[3]-Y*h.o[2],X*h.o[2]+Y*h.o[3]]};
// Newest usable airport report under 90 minutes old. dir is null when the wind is variable.
G.obs=(json,now)=>{for(const f of json?.features||[]){const p=f.properties||{},v=k=>p[k]?.value,t=Date.parse(p.timestamp);if(now-t>54e5)return null;
 if(v('windSpeed')==null||v('temperature')==null)continue;const mph=v('windSpeed')*.621371;
 return{t,mph,dir:v('windDirection')??(mph<1?0:null),temp:v('temperature')*1.8+32,gust:v('windGust')==null?null:v('windGust')*.621371}}return null};
