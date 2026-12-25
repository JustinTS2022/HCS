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
const recent=(shots,yd)=>{const full=shots.filter(s=>s.d>=80),like=full.filter(s=>(s.cy>=190)===(yd>=190));return(like.length>=3?like:full).slice(-6)};
const missFix=(shots,yd)=>{const pool=recent(shots,yd),n=pool.length;
 if(n<3)return{deg:0,n};
 const e=pool.map(s=>s.err).sort((a,b)=>a-b),m=n%2?e[(n-1)/2]:(e[n/2-1]+e[n/2])/2,same=pool.filter(s=>Math.sign(s.err)===Math.sign(m)&&Math.abs(s.err)>=2).length;
 if(Math.abs(m)<2||same<n*2/3)return{deg:0,n};
 return{deg:-Math.max(-8,Math.min(8,m*n/(n+2))),n,same,m}};
// Front and carry along one line from O. Slivers of land under 8 yards inside the hazard don't count as cleared.
const carry=(O,g,P)=>{const dx=Math.sin(g*R),dy=Math.cos(g*R),t=[];
 P.forEach((a,i)=>{const b=P[(i+1)%P.length],ex=b[0]-a[0],ey=b[1]-a[1],n=dx*ey-dy*ex;if(Math.abs(n)<1e-9)return;const x=a[0]-O[0],y=a[1]-O[1],s=(x*dy-y*dx)/n,d=(x*ey-y*ex)/n;if(s>=0&&s<1&&d>0)t.push(d)});
 if(!t.length||t.length%2)return null;t.sort((a,b)=>a-b);let k=1;while(k+1<t.length&&t[k+1]-t[k]<8)k+=2;return{g,f:t[0],c:t[k],p:at(O,g,t[0]),q:at(O,g,t[k])}};
// Several front and carry points along one hazard, the shot line g0 first, then outward from it.
const spots=(O,P,g0,ok,space,n)=>{const out=[],add=r=>{if(r&&r.f>8&&r.c-r.f>5&&ok(r.p)&&!out.some(z=>dist(z.p,r.p)<space))out.push(r)};if(inside(O,P))return out;
 add(carry(O,g0,P));const off=q=>Math.abs(dist(O,q)*Math.sin((ang(O,q)-g0)*R));
 for(const q of dense(P).filter(ok).sort((a,b)=>off(a)-off(b))){if(out.length>=n)break;const r=carry(O,ang(O,q),P);if(r&&Math.abs(r.f-dist(O,q))<2)add(r)}return out};
const toPath=(p,L)=>Math.min(...L.slice(1).map((b,i)=>{const a=L[i],x=b[0]-a[0],y=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*x+(p[1]-a[1])*y)/(x*x+y*y||1)));return dist(p,[a[0]+x*t,a[1]+y*t])}));
const path=L=>L.slice(1).flatMap((b,i)=>{const a=L[i],n=Math.ceil(dist(a,b)/2);return Array.from({length:n},(_,k)=>[a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n])}).concat([L[L.length-1]]);
const teeSpot=(L,yds)=>{let left=yds;for(let i=L.length-1;i>0;i--){const s=dist(L[i],L[i-1]);if(left<=s||i===1){return at(L[i],ang(L[i],L[i-1]),Math.min(left,s))}left-=s}};
const tee=(h,t)=>h.tees?.[t]||teeSpot(h.line,h.yd[t]);
const dry=(h,p,gap=12)=>!h.water.some(w=>near(p,w,gap));
// like(a,b) is how far a shot from a to b plays, wind and temperature included.
// Long clubs run out about 20 yards after landing, irons about 8.
const rolls=(h,a,p)=>dry(h,at(p,ang(a,p),dist(a,p)>=180?20:8),4);
// Furthest dry spot on the center line the club can reach, 20 yards clear of water if possible.
// Can he hit a distance with a normal swing? Not if it falls in a gap between clubs. Anything under the shortest club is a part swing.
const hits=clubs=>y=>y<=Math.min(...clubs.map(x=>x[1]))||clubs.some(x=>Math.abs(x[1]-y)<=9);
const advance=(h,ball,reach,like=dist,ok=()=>true)=>{const c=mid(h.green),D=dist(ball,c),P=path(h.line).filter(p=>dist(p,c)<D-20&&dist(p,c)>15&&like(ball,p)<=reach);
 for(const gap of[20,12])for(let i=P.length-1;i>=0;i--)if(dist(ball,P[i])>reach*.5&&ok(like(ball,P[i]))&&dry(h,P[i],gap)&&rolls(h,ball,P[i]))return P[i];return P[P.length-1]||c};
const layup=(h,ball,fav,reach,like=dist,can=()=>true)=>{const c=mid(h.green),D=dist(ball,c);if(D<fav+40)return null;const ok=path(h.line).filter(p=>dist(ball,p)>30&&dist(p,c)<D&&like(ball,p)<=reach&&can(like(ball,p))&&dry(h,p)&&rolls(h,ball,p));
 return ok.length?ok.reduce((b,p)=>Math.abs(dist(p,c)-fav)<Math.abs(dist(b,c)-fav)?p:b):null};
// Where to hit from here: the green if it's in reach, otherwise as far as is safe, but not into an awkward half wedge.
const next=(h,ball,clubs,fav,like=dist,goal=()=>mid(h.green))=>{const c=mid(h.green),reach=clubs[0][1],can=hits(clubs);if(like(ball,c)<=reach+5)return goal(ball);
 const far=advance(h,ball,reach,like,can);const left=dist(far,c);if(left>=fav-25||left<=35&&dist(ball,far)<190)return far;const l=layup(h,ball,fav,reach,like,can);return l&&Math.abs(dist(l,c)-fav)<25?l:far};
// The whole hole from here. first is the current target; every later shot leaves the driver in the bag.
const noDriver=clubs=>{const f=clubs.filter(x=>!/^driver/i.test(x[0]));return f.length?f:clubs};
const plan=(h,ball,first,clubs,fav,like=dist,goal,bag=noDriver(clubs))=>{const c=mid(h.green),out=[];let a=ball,b=first;
 if(inside(ball,h.green))return out;
 for(let i=0;i<7;i++){const d=dist(a,b),pl=like(a,b);out.push({to:b,d,pl,club:pick(i?bag:clubs,pl),left:dist(b,c)});if(inside(b,h.green))break;a=b;b=next(h,a,bag,fav,like,goal)}
 return out};
const myPars=(H,target)=>{const x=target-H.reduce((s,h)=>s+h.par,0),b=Math.floor(x/18),r=x-b*18;return H.map(h=>h.par+b+(h.si<=r?1:0))};
// Half width of his usual spread in degrees. Starts at a typical amateur's and becomes his own by six swings.
const width=(shots,yd)=>{const e=recent(shots,yd).map(s=>s.err),n=e.length,typ=yd>=190?7:6;if(n<3)return{deg:typ,n:0};
 const m=e.reduce((a,b)=>a+b)/n,sd=Math.sqrt(e.reduce((a,b)=>a+(b-m)**2,0)/(n-1)),w=n/6;return{deg:typ*(1-w)+Math.max(3,Math.min(12,1.3*sd))*w,n}};
const oval=(c,g,a,b)=>Array.from({length:28},(_,i)=>{const t=i/14*Math.PI;return at(at(c,g+90,a*Math.cos(t)),g,b*Math.sin(t))});
// How far back on the green a point sits: 0 front, 1 back, along the approach.
const depth=h=>{const c=mid(h.green),g=ang(h.line[h.line.length-2],c),pr=p=>dist(c,p)*Math.cos((ang(c,p)-g)*R),v=h.green.map(pr),lo=Math.min(...v),hi=Math.max(...v);
 return{of:p=>(pr(p)-lo)/(hi-lo),spot:f=>at(c,g,lo+(hi-lo)*f)}};
const PIN={F:[.22,0,.45],M:[.5,0,1],B:[.78,.55,1]};
const pinSpot=(h,pin)=>pin==='F'||pin==='B'?depth(h).spot(PIN[pin][0]):mid(h.green);
// The spot on the green where his usual spread costs least: water worst, then sand, then missing the green.
const fat=(h,from,deg,pin='M')=>{const ref=pinSpot(h,pin),d=dist(from,ref);if(d<30)return ref;const g=ang(from,ref),a=d*Math.tan(deg*R),b=Math.max(5,d*.06),close=L=>L.filter(P=>inside(ref,P)||P.some(q=>dist(q,ref)<80)),W=close(h.water),Sd=close(h.sand),edge=dense(h.green),D=depth(h),[,lo,hi]=PIN[pin]||PIN.M,xs=h.green.map(p=>p[0]),ys=h.green.map(p=>p[1]);
 let best=ref,low=1/0;for(let x=Math.min(...xs);x<=Math.max(...xs);x+=2.5)for(let y=Math.min(...ys);y<=Math.max(...ys);y+=2.5){const p=[x,y],f=D.of(p);if(f<lo||f>hi||!inside(p,h.green)||edge.some(q=>dist(p,q)<3))continue;
  let s=dist(p,ref)*.02;for(const i of[-1,-.5,0,.5,1])for(const j of[-1,0,1]){const q=at(at(p,g+90,a*i),g,b*j),w=Math.abs(i)===1?.6:1;s+=w*(W.some(P=>inside(q,P))?1:Sd.some(P=>inside(q,P))?.45:inside(q,h.green)?0:.12)}
  if(s<low){low=s;best=p}}return best};
// Real carry for a club, from three or more measured shots off a good lie.
const learn=(shots,club,yd)=>{const v=shots.filter(s=>s.c===club&&s.a&&Math.abs(s.a/yd-1)<.35).slice(-8).map(s=>s.a).sort((a,b)=>a-b),n=v.length;return n<3?null:{n,yd:Math.round(n%2?v[(n-1)/2]:(v[n/2-1]+v[n/2])/2)}};
const xy=(lat,lon)=>[(lon-GEO.lon)*GEO.kx,(lat-GEO.lat)*GEO.ky];
// Standing on the next tee: within 25 yards of one, and closer to it than to the green just played.
const onNextTee=(cur,nx,lat,lon)=>{const p=G.local(nx,lat,lon),t=Math.min(...['Black','Blue','White','Gold'].map(k=>dist(p,tee(nx,k)))),q=G.local(cur,lat,lon);return t<=25&&!inside(q,cur.green)&&t<Math.min(...dense(cur.green).map(e=>dist(q,e)))};
// Share of his usual spread that finds water, sand, or (on the last shot) misses the green.
const trouble=(h,a,s,deg)=>{const g=ang(a,s.to),x=s.d*Math.tan(deg*R),y=Math.max(5,s.d*.06);let n=0,w=0,sd=0,off=0;
 for(const i of[-1,-.5,0,.5,1])for(const j of[-1,0,1]){const q=at(at(s.to,g+90,x*i),g,y*j),k=Math.abs(i)===1?.6:1;n+=k;if(h.water.some(P=>inside(q,P)))w+=k;else if(h.sand.some(P=>inside(q,P)))sd+=k;else if(!inside(q,h.green))off+=k}
 for(const i of[-.5,0,.5]){const q=at(at(a,g,s.d*.8),g+90,x*i);n+=.6;if(h.water.some(P=>inside(q,P)))w+=.6} // about 1 in 8 comes up 20% short
 return{water:w/n,sand:sd/n,off:off/n}};
// The lowest-risk way to the green in at most budget shots: spare strokes buy shorter clubs, but only where that cuts the risk.
// Never shorter than about a 7 iron from far out, and never a layup when one iron reaches. first = a target he chose himself.
const easy=(h,ball,clubs,fav,like,goal,budget,wide,first)=>{const fw=noDriver(clubs),top=clubs[0][1],long=L=>{const k=L.filter(x=>x[1]>=top*.65);return(k.length?k:L.slice(0,1)).slice(0,4).map(x=>L.slice(L.indexOf(x)))};
 const fast=plan(h,ball,first||next(h,ball,clubs,fav,like,goal),clubs,fav,like,goal);if(fast.length<2&&!first&&like(ball,mid(h.green))<=fw[0][1]+5||fast.length>=budget)return{legs:fast,fast};
 const cost=L=>{let a=ball,t=0;L.forEach((s,i)=>{const r=trouble(h,a,s,wide(s.club[1])),last=i===L.length-1;t+=.3+r.water*1.6+r.sand*.4+(s.pl/top)**2*.35+(last?r.off*.4+(L.length>1?Math.abs(s.pl-fav)*.004:0):0);a=s.to});return t};let best=fast,low=cost(fast);
 for(const A of first?[clubs]:long(clubs)){const f=first||next(h,ball,A,fav,like,goal);for(const B of long(fw)){const L=plan(h,ball,f,A,fav,like,goal,B);if(!L.length||L.length>budget||!inside(L[L.length-1].to,h.green))continue;const k=cost(L);if(k<low-1e-9){low=k;best=L}}}
 return{legs:best,fast}};
globalThis.G={easy,trouble,hits,width,oval,depth,pinSpot,fat,learn,xy,onNextTee,dist,ang,at,norm,mid,inside,near,wind,plays,drift,pick,missFix,carry,spots,toPath,tee,advance,layup,next,plan,dry,myPars};
}
// GPS fix to a hole's local yards.
G.local=(h,lat,lon)=>{const X=(lon-GEO.lon)*GEO.kx-h.o[0],Y=(lat-GEO.lat)*GEO.ky-h.o[1];return[X*h.o[3]-Y*h.o[2],X*h.o[2]+Y*h.o[3]]};
// Newest usable airport report under 90 minutes old. dir is null when the wind is variable.
G.obs=(json,now)=>{for(const f of json?.features||[]){const p=f.properties||{},v=k=>p[k]?.value,t=Date.parse(p.timestamp);if(now-t>54e5)return null;
 if(v('windSpeed')==null||v('temperature')==null)continue;const mph=v('windSpeed')*.621371;
 return{t,mph,dir:v('windDirection')??(mph<1?0:null),temp:v('temperature')*1.8+32,gust:v('windGust')==null?null:v('windGust')*.621371}}return null};
