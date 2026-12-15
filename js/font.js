// Single-stroke fonts for the plotted label: every glyph is a set of polylines, so text plots with the same pen. Pure, no DOM.
export function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}   // seeded random numbers

/* ---------- Single-stroke font: upper-case, digits and a few symbols, so text plots as lines ---------- */
/* Each glyph is drawn in a box 8 units tall (baseline y = 0), with its own width. */
/* Block font: every curve becomes an octagon-style polyline whose flats touch the glyph box. */
export function polyR(a){let d=((a%45)+45)%45;if(d>22.5)d-=45;return 1/Math.cos(d*Math.PI/180);}
export function blockArc(cx,cy,rx,ry,a0,a1){
  const lo=Math.min(a0,a1),hi=Math.max(a0,a1),vs=[];
  for(let k=Math.ceil((lo-22.5)/45);22.5+45*k<hi;k++){const v=22.5+45*k;if(v>lo+1e-6&&v<hi-1e-6)vs.push(v);}
  if(a1<a0)vs.reverse();
  return [a0,...vs,a1].map(a=>{const r=polyR(a),t=a*Math.PI/180;return [cx+rx*r*Math.cos(t),cy+ry*r*Math.sin(t)];});
}
export function makeGlyphs(block){
  const D=Math.PI/180,g={};
  function arc(cx,cy,rx,ry,a0,a1){if(block)return blockArc(cx,cy,rx,ry,a0,a1);const n=Math.max(6,Math.ceil(Math.abs(a1-a0)/15)),p=[];
    for(let i=0;i<=n;i++){const a=(a0+(a1-a0)*i/n)*D;p.push([cx+rx*Math.cos(a),cy+ry*Math.sin(a)]);}return p;}
  const ell=(cx,cy,rx,ry)=>arc(cx,cy,rx,ry,0,360);
  const def=(ch,w,...s)=>{g[ch]={w,s};};
  const bowl=()=>[[0,8],[3,8],...arc(3,6,2,2,90,-90),[0,4]];
  def('A',6,[[0,0],[3,8],[6,0]],[[1.1,3],[4.9,3]]);
  def('B',5.6,[[0,0],[0,8]],bowl(),[[0,4],[3.4,4],...arc(3.4,2,2.2,2,90,-90),[0,0]]);
  def('C',6,arc(3,4,3,4,40,320));
  def('D',6,[[0,0],[0,8],[2.5,8],...arc(2.5,4,3.5,4,90,-90),[0,0]]);
  def('E',5,[[5,8],[0,8],[0,0],[5,0]],[[0,4],[4,4]]);
  def('F',5,[[0,0],[0,8],[5,8]],[[0,4],[4,4]]);
  def('G',6,[...arc(3,4,3,4,40,360),[3.5,4]]);
  def('H',5,[[0,0],[0,8]],[[5,0],[5,8]],[[0,4],[5,4]]);
  def('I',1,[[.5,0],[.5,8]]);
  def('J',4,[[4,8],...arc(2,2.5,2,2.5,0,-170)]);
  def('K',5,[[0,0],[0,8]],[[5,8],[0,3.2]],[[1.6,4.8],[5,0]]);
  def('L',4.5,[[0,8],[0,0],[4.5,0]]);
  def('M',6,[[0,0],[0,8],[3,2.5],[6,8],[6,0]]);
  def('N',5,[[0,0],[0,8],[5,0],[5,8]]);
  def('O',6,ell(3,4,3,4));
  def('Ö',6,ell(3,4,3,4),[[1.8,9.2],[1.8,9.8]],[[4.2,9.2],[4.2,9.8]]);
  def('P',5,[[0,0],[0,8]],bowl());
  def('Q',6,ell(3,4,3,4),[[3.6,2.4],[6,-.6]]);
  def('R',5,[[0,0],[0,8]],bowl(),[[2.5,4],[5,0]]);
  def('S',5.6,[...arc(2.8,6,2.5,2,30,270),...arc(2.8,2,2.8,2,90,-150)]);
  def('T',5,[[0,8],[5,8]],[[2.5,8],[2.5,0]]);
  def('U',5,[[0,8],[0,2.5],...arc(2.5,2.5,2.5,2.5,180,360),[5,8]]);
  def('V',6,[[0,8],[3,0],[6,8]]);
  def('W',6,[[0,8],[1.5,0],[3,6],[4.5,0],[6,8]]);
  def('X',5,[[0,8],[5,0]],[[0,0],[5,8]]);
  def('Y',5,[[0,8],[2.5,4],[5,8]],[[2.5,4],[2.5,0]]);
  def('Z',5,[[0,8],[5,8],[0,0],[5,0]]);
  def('0',5,ell(2.5,4,2.5,4),[[.8,1.4],[4.2,6.6]]);
  def('1',4,[[.4,6],[2.2,8],[2.2,0]]);
  def('2',5,[...arc(2.5,5.8,2.5,2.2,160,-40),[0,0],[5,0]]);
  def('3',5,[...arc(2.4,6,2.4,2,150,-90),...arc(2.4,2,2.6,2,90,-150)]);
  def('4',5.5,[[4,0],[4,8],[0,2.5],[5.5,2.5]]);
  def('5',5,[[4.5,8],[.8,8],[.6,4.4],...arc(2.4,2.6,2.6,2.6,125,-150)]);
  def('6',5,ell(2.5,2.6,2.5,2.6),[[4.3,7.5],[2.8,8],[1.2,7],[.2,5],[0,2.6]]);
  def('7',5,[[0,8],[5,8],[1.8,0]]);
  def('8',5,ell(2.5,6,2.2,2),ell(2.5,2,2.5,2));
  def('9',5,ell(2.5,5.4,2.5,2.6),[[5,5.4],[4.8,3],[3.8,1],[2.4,0],[.7,.6]]);
  def('.',1,[[.5,0],[.5,.6]]);
  def(',',1,[[.8,.6],[.3,-1.2]]);
  def(':',1,[[.5,0],[.5,.6]],[[.5,4],[.5,4.6]]);
  def('-',3.5,[[0,4],[3.5,4]]);
  def('=',4,[[0,3],[4,3]],[[0,5.2],[4,5.2]]);
  def('(',3,arc(3.6,4,3.2,5,115,245));
  def(')',3,arc(.4,4,3.2,5,-65,65));
  def(' ',3);
  return g;
}
export const PLAIN_GLYPHS=makeGlyphs(false);
export const FONTS={
  plain:{g:PLAIN_GLYPHS,gap:1.8},
  block:{g:makeGlyphs(true),gap:1.8},
  hand:{g:PLAIN_GLYPHS,gap:1.7,hand:true}   // plain strokes, then slanted, wobbled and jittered per letter
};

/* Hand font: returns a function that turns one glyph stroke into a wobbly, slanted, slightly rotated version. */
export function handXform(ch,idx){
  const r=mulberry32(idx*977+ch.charCodeAt(0)*31+5),gw=PLAIN_GLYPHS[ch].w;
  const rot=(r()-.5)*.14,sc=.94+r()*.12,dy=(r()-.5)*1,dx=(r()-.5)*.5,p1=r()*6.28,p2=r()*6.28,p3=r()*6.28;
  const cr=Math.cos(rot),sr=Math.sin(rot),cg=gw/2;
  const T=p=>{
    const x=p[0]-cg,y=p[1]-4;
    let X=(x*cr-y*sr)*sc+cg+dx,Y=(x*sr+y*cr)*sc+4+dy;
    X+=.14*Y;
    X+=.14*Math.sin(Y*1.3+p1)+.1*Math.sin(X*1.9+p2);
    Y+=.14*Math.sin(X*1.2+p3);
    return [X,Y];
  };
  return st=>{
    const o=[];
    for(let i=0;i<st.length-1;i++){
      const a=st[i],b=st[i+1],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.7));
      for(let j=0;j<n;j++)o.push(T([a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n]));
    }
    o.push(T(st[st.length-1]));
    return o;
  };
}
