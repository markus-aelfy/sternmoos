/* Sternmoos – WebGL2-Renderer: Schatten, Tag/Nacht, Nebelhimmel, Umgebungsverdeckung, Glühen */
'use strict';

/* Die Nachbarn im Sonnensystem. at: Platz im ersten Blick als Anteil der halben Bildbreite und -höhe, sonst Richtung im All. kind 0 Gasriese, 1 Meereswelt, 2 Fels. */
SM.BODIES = [
  { r: .062, kind: 0, at: [.6, .62], col: ['#d9a3a0', '#f2d6b8'] }, { r: .015, kind: 2, at: [.16, .8], col: ['#8d86a8', '#d8d2e4'] }, { r: .024, kind: 1, at: [-.84, .5], col: ['#3f7fc4', '#7fc89a'] },
  { r: .055, kind: 2, dir: [.9, .3, -.3], col: ['#a8553f', '#eda36f'] }, { r: .024, kind: 2, dir: [.98, .16, -.06], col: ['#9a93a6', '#d9d3dc'] }, { r: .08, kind: 0, dir: [-.75, .1, -.65], col: ['#4c6fc9', '#9fd8ee'] },
  { r: .06, kind: 1, dir: [.1, .95, .3], col: ['#4a57b8', '#c9a2e0'] }, { r: .045, kind: 0, dir: [-.2, -.9, .38], col: ['#c98a5a', '#f5dda6'] }, { r: .03, kind: 2, dir: [-.65, .2, .73], col: ['#5fa3a0', '#cdeee2'] },
];
/** Was auch im offenen Innenraum zu sehen ist */
SM.DRIN = new Set(['mossling', 'becher', 'buch', 'brot', 'werkzeug', 'kanne', 'koffer', 'spark', 'heart']);
/** Wirft im stärksten Sparmodus keinen Schatten mehr */
SM.KLEINKRAM = new Set(['flower', 'tuft', 'aster', 'lily', 'wheat', 'spray', 'rock']);
/** Tageslicht an einem Ort, 0 bis 1 */
const weitTag = (P, p, sun) => smooth(-.16, .25, V.dot(V.norm(p), sun));
SM.Renderer = class {
  constructor(canvas) {
    const gl = this.gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL2');
    /* Verliert die Grafikkarte den Faden, lädt das Spiel sich neu; der Mond ist gespeichert. Kommt sie nicht von selbst zurück, nach fünf Sekunden; höchstens dreimal in zwei Minuten, damit keine Endlosschleife entsteht. */
    const neu = () => { let z = []; try { z = JSON.parse(sessionStorage.getItem('sternmoos-reisen.neustart') || '[]').filter(t => Date.now() - t < 12e4); if (z.length > 2) return; sessionStorage.setItem('sternmoos-reisen.neustart', JSON.stringify([...z, Date.now()])); } catch { } location.reload(); };
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.verloren = true; setTimeout(neu, 5000); }); canvas.addEventListener('webglcontextrestored', neu);
    this.canvas = canvas; this.hdr = !!gl.getExtension('EXT_color_buffer_float'); this.scale = this.platz = 1; this.spar = 0; this.aoK = 1; this.verloren = false; this.prog = {}; this.cellMesh = []; this.muell = []; this.vor = null; this.inst = {}; this.fbo = null;
    this.empty = gl.createVertexArray();
    this.buildPrograms(); this.buildProps(); this.buildStars(); this.buildNoise();
    const S = this.shadowSize = Math.min(4096, gl.getParameter(gl.MAX_TEXTURE_SIZE));
    this.nah = this.schattenKarte(S); this.fern = this.schattenKarte(S >> 1); this.fern.alter = 1e9;
    this.licht = { x: [1, 0, 0], ext: 0 }; this.planes = new Float32Array(20); this.dunkel = [0, 0, 0, 0]; this.ls = {};
    this.ghost = this.dynamicMesh(); this.room = this.dynamicMesh(); this.hidden = -1; this.sprites = { vao: gl.createVertexArray(), buf: gl.createBuffer(), n: 0 }; this.spriteLayout(this.sprites);
  }
  schattenKarte(S) {
    const gl = this.gl, t = this.tex(S, S, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.LINEAR), b = gl.createFramebuffer(); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, b); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]);
    return { t, b, S, vp: new Float32Array(16), px: .01 };
  }
  tex(w, h, ifmt, fmt, type, filter, data = null) {
    const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, ifmt, w, h, 0, fmt, type, data);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  }
  program(name, vs, fs) {
    const gl = this.gl, p = gl.createProgram(), head = '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2DShadow;precision highp samplerCube;precision highp sampler3D;\n';
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const o = gl.createShader(t); gl.shaderSource(o, head + s); gl.compileShader(o);
      if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(name + ': ' + gl.getShaderInfoLog(o)); gl.attachShader(p, o);
    }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(name + ': ' + gl.getProgramInfoLog(p));
    const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n.replace('[0]', '')] = gl.getUniformLocation(p, n); }
    this.prog[name] = { p, u };
  }
  use(name) { const o = this.prog[name]; this.gl.useProgram(o.p); return o.u; }

  buildPrograms() {
    /* Helligkeit wird vor dem Kantenglätten gestaucht und danach wieder gestreckt.
       Sonst überstrahlt ein greller Teilpunkt die Glättung, und helle Hauskanten flimmern beim Bewegen. */
    const /* Das feste, unsichtbar feine Punktmuster verhindert Farbstufen im sparsamen Pufferformat */
    ENC = `vec3 enc(vec3 c){c=min(max(c,vec3(0.)),vec3(30.));return c*(.99+.02*fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))))/(1.+max(c.r,max(c.g,c.b)));}\n`, DEC = `vec3 dec(vec3 c){c=max(c,vec3(0.));return c/max(1.-max(c.r,max(c.g,c.b)),.032);}\n`;
    const LIGHT = ENC + `
uniform vec3 uSun,uEye,uAir; uniform mat4 uLVP,uLVF; uniform sampler2DShadow uShadow,uShadowF; uniform highp sampler3D uNz; uniform float uTime,uR,uDunst;uniform vec4 uLamp;uniform vec3 uTexel;uniform float uNebel;uniform vec4 uLat[5];uniform vec3 uLf[5];uniform int uLn;
vec3 lin(vec3 c){return pow(max(c,vec3(0.)),vec3(2.2));}
float rim(float d,float k){return pow(clamp(1.-d,0.,1.),k);} vec3 unit(vec3 v,vec3 e){float l=dot(v,v);return l>1e-8?v/sqrt(l):e;}
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
/* Rauschen aus einem kleinen 3D-Bild: ein Zugriff statt acht Streuwerten. fein() blendet aus, was kleiner als ein Bildpunkt wird und sonst flimmert. */
float vn(vec3 x){vec3 i=floor(x),f=x-i;f=f*f*(3.-2.*f);return textureLod(uNz,(i+f+.5)/64.,0.).r;}
float fein(float fw,float k){return 1.-smoothstep(.3,.9,fw*k);} float vf(vec3 P,float k,float fw){float a=fein(fw,k);return a>0.?mix(.5,vn(P*k),a):.5;}
/* Weit draußen gibt es keine Tag- und Nachtseite: gleichmäßiges Weltraumlicht */
float weit(vec3 P){return smoothstep(uR+10.,uR+45.,length(P));}
float dayAt(vec3 P){return mix(smoothstep(-.16,.22,dot(normalize(P),uSun)),.4,weit(P));}
/* Dämmerung: Laternen und Fenster gehen an, bevor es dunkel ist */
float daemmer(vec3 P){return (1.-smoothstep(-.06,.30,dot(normalize(P),uSun)))*(1.-weit(P));}
/* Fünf mal fünf Texel weich gefiltert mit neun Zugriffen, ohne Zufallsmuster: das Bild bleibt beim Bewegen ruhig */
float pcf(sampler2DShadow T,vec3 s,float S){vec2 u=s.xy*S,b=floor(u+.5),f=u+.5-b;b=(b-.5)/S;
  vec2 w0=4.-3.*f,w2=1.+3.*f,a=((3.-2.*f)/w0-2.)/S,m=((3.+f)/7.)/S,e=(f/w2+2.)/S;
  return (w0.y*(w0.x*texture(T,vec3(b+a,s.z))+7.*texture(T,vec3(b+vec2(m.x,a.y),s.z))+w2.x*texture(T,vec3(b+vec2(e.x,a.y),s.z)))
    +7.*(w0.x*texture(T,vec3(b+vec2(a.x,m.y),s.z))+7.*texture(T,vec3(b+m,s.z))+w2.x*texture(T,vec3(b+vec2(e.x,m.y),s.z)))
    +w2.y*(w0.x*texture(T,vec3(b+vec2(a.x,e.y),s.z))+7.*texture(T,vec3(b+vec2(m.x,e.y),s.z))+w2.x*texture(T,vec3(b+e,s.z))))/144.;}
/* uTexel: Texelgröße der nahen und der fernen Karte im Raum; die ferne (0 = keine) deckt den ganzen Mond ab */
float shadow(vec3 P,vec3 N){
  vec3 s=(uLVP*vec4(P+N*(.006+2.*uTexel.x)+uSun*(.004+uTexel.x),1.)).xyz;float e=max(abs(s.x),abs(s.y)),w=1.-smoothstep(.86,.97,e),r=1.;
  if(w<1.&&uTexel.y>0.){vec3 q=(uLVF*vec4(P+N*(.006+2.*uTexel.y)+uSun*(.004+uTexel.y),1.)).xyz;if(max(abs(q.x),abs(q.y))<.99)r=pcf(uShadowF,q*.5+.5,uTexel.z*.5);}
  return w>0.?mix(r,pcf(uShadow,s*.5+.5,uTexel.z),w):r;}
vec3 shade(vec3 alb,vec3 N,vec3 P,float gloss){
  vec3 up=normalize(P),Vv=normalize(uEye-P);float fern=weit(P),hs=mix(dot(up,uSun),.5,fern),day=dayAt(P),nl=dot(N,uSun);
  float d=max(0.,(nl+.12)/1.12);if(d>0.&&day>0.)d*=shadow(P,N);d*=smoothstep(-.2,.05,hs)*(1.-.4*fern);
  vec3 sun=mix(vec3(2.1,.95,.6),vec3(1.95,1.74,1.48),smoothstep(-.02,.5,hs))*d;
  float h=mix(.5+.5*dot(N,up),.62,fern);
  vec3 dayA=mix(vec3(.42,.34,.40),mix(vec3(.55,.62,.86),uAir,.35)*.95,h),nightA=mix(vec3(.10,.09,.19),vec3(.19,.24,.47),h);
  float rot=smoothstep(.34,.02,hs)*(1.-fern);dayA=mix(dayA,vec3(.62,.40,.47)*(.7+.4*h),rot*.55);vec3 c=alb*(sun+mix(nightA,dayA,day));
  /* Laternen der Umgebung und Triebwerke */
  for(int i=0;i<uLn;i++){vec3 q=uLat[i].xyz-P;float l2=dot(q,q);if(l2<5.)c+=alb*uLf[i]*uLat[i].w*(.25+.75*max(0.,dot(N,q)/sqrt(l2+1e-4)))/(1.+l2*4.5)*smoothstep(5.,1.5,l2);}
  c+=alb*max(0.,dot(N,Vv))*mix(vec3(.10,.11,.19),vec3(.05),day);
  float fr=rim(dot(N,Vv),4.);c+=fr*(mix(vec3(.05,.07,.16),uAir*.2,day))*(.4+.6*h);
  if(gloss>0.){vec3 H=unit(Vv+uSun,N);c+=gloss*pow(max(0.,dot(N,H)),50.)*d*vec3(2.4,2.2,1.9);c+=gloss*mix(vec3(.05,.06,.14),vec3(.35,.42,.55),day)*pow(max(0.,reflect(-Vv,N).y*.0+dot(reflect(-Vv,N),up)),3.)*.6;}
  if(uLamp.w>0.){vec3 q=uLamp.xyz-P;float l2=dot(q,q);c*=mix(vec3(1.),mix(vec3(.19,.25,.52),vec3(1.),smoothstep(.04,.29,uLamp.w)),smoothstep(1.3,.8,l2));c+=alb*vec3(1.5,.98,.58)*uLamp.w*(.3+.7*max(0.,dot(N,q)/sqrt(l2+1e-5)))/(1.+l2*5.);}
  /* Dunst über dem Boden: Fernes wird beim Laufen auf dem Mond weicher */
  if(uDunst>0.){float l=length(uEye-P);c=mix(c,mix(vec3(.05,.07,.17),uAir*.85+vec3(.04,.05,.10),day),uDunst*(1.-exp(-max(0.,l-3.)*.05))*exp(-max(0.,length(P)-uR-1.)*.22));
    /* Morgendunst liegt in Schwaden über dem Boden */
    if(uNebel>0.){float s=vn(P*.75+vec3(uTime*.05,0.,uTime*.03))*.65+vn(P*1.9-uTime*.04)*.35,b=uNebel*(1.-exp(-max(0.,l-.9)*.30))*exp(-max(0.,length(P)-uR)*1.15)*smoothstep(.12,.7,s);c=mix(c,mix(vec3(.10,.12,.24),vec3(1.05,.86,.80),day),b*.8);}}
  return c;}
`;
    const OUT = `centroid out vec3 vP,vN,vC;flat out float vM;flat out float vTag;flat out vec3 vTint;flat out float vRnd;flat out vec3 vD;uniform mat4 uVP;uniform float uTime;`;
    const ARCH = `layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec4 aC;layout(location=3) in vec4 aM;uniform vec3 uDir;uniform vec2 uPop;uniform float uR0;` + OUT + `
void main(){vec3 p=aP;if(uPop.y!=0.&&aM.y>=uPop.x){float b=uR0+uPop.x-.05,h=dot(p,uDir);vec3 l=p-uDir*h;l*=uPop.y<0.?1.+.45*uPop.y:1.-.45*uPop.y;p=l+uDir*(b+(h-b)*(1.+uPop.y));}
vD=uDir;vP=p;vN=aN;vC=aC.rgb;vM=aM.x;vTag=aM.w;vTint=vec3(1);vRnd=0.;gl_Position=uVP*vec4(p,1.);}`;
    /* Der Moosling bewegt seine Körperteile selbst (Nummern: TEIL in props.js).
       iA = [Gangphase, Gang 0..1, Geste, Übergang 0..1]. Gesten: 0 keine, 1 winken, 2 tragen, 3 sitzen, 4 schlafen, 5 arbeiten, 6 jubeln, 7 sitzen und etwas halten, 8 strecken, 9 erzählen; +10 = ohne Rucksack; +20 * Geste, aus der er kommt.
       iB = [Merkmale (SM.wesenZahl), Kopf drehen und nicken, Trägheit längs und quer und Augen, Miene: müde, Mund, Lächeln], gepackt in SM.miene (bewegung.js).
       Phase 0: rechter Fuß setzt vorn auf. Gang 1 ist hüpfendes Laufen mit Flugphase, kleinere Werte sind ruhigeres Gehen. Wie weit ein Umlauf reicht, rechnet SM.umlauf in props.js; hin und stand müssen dazu passen. */
    const farbe = h => `vec3(${hex(h).map(x => x.toFixed(4)).join()})`, KL = Array.from({ length: 16 }, (_, i) => SM.KLEIDUNG[i] || {}), feld = (typ, f) => `${typ}[16](${KL.map(f).join()})`;
    const FIGUR = `layout(location=9) in vec4 iA;layout(location=10) in vec4 iB;
/* Nur Mooslinge, siehe glieder in bewegung.js. gR, gL: Fußsohle rechts und links im Körperrahmen (xyz) und Neigung; gH: Griffpunkt, w = Gewicht rechts in Tausendsteln + Gewicht links; gW: Fußdrehung rechts, links, Steigung, halber Handabstand */
layout(location=11) in vec4 gR;layout(location=12) in vec4 gL;layout(location=13) in vec4 gH;layout(location=14) in vec4 gW;
const vec3 SCHAL[8]=vec3[8](${SM.SCHALFARBEN.map(farbe).join()});
const int KLEID[16]=${feld('int', k => (k.teile || []).reduce((a, t) => a | 1 << KLEIDUNGSSTUECK[t], 0))};
const float HUB[16]=${feld('float', k => (k.hub || 0).toFixed(4))};
const vec3 HUT[16]=${feld('vec3', k => farbe(k.hut || '#ffffff'))},ROCK[16]=${feld('vec3', k => farbe(k.rock || '#ffffff'))};
int kG,kV;float kH;vec3 kFarbe;
float st(int k){return (kG==k?kH:0.)+(kV==k?1.-kH:0.);}
vec2 zwei(float v){int k=int(v);return k==0?vec2(0.):vec2(k&4095,k>>12)/2047.5-1.;}
vec3 drei(float v){int k=int(v);return vec3(k&255,(k>>8)&255,k>>16)/255.;}
/* Was dieser hier nicht trägt */
bool fehlt(int K,int I){if(K<16||K>=112)return false;
 if(K<32)return K-16!=(I&7);if(K<48)return ((K>>((I>>8)&3))&1)==0;if(K<64)return ((K>>((I>>10)&3))&1)==0;int b=(I>>12)&15;
 if(K<80){K-=64;if(K==5)kFarbe*=ROCK[b];else if(K==2||K==6||K==7)kFarbe*=HUT[b];return ((KLEID[b]>>K)&1)==0;}
 if(K>=96){int m=(I>>6)&3;kFarbe=m>0&&((K>>(m-1))&1)==1?vec3(.965,.933,.874):SCHAL[(I>>3)&7];}return false;}
float zuf(float a){return fract(sin(a*12.9898)*43758.547);}
/* Arm: heben nach vorn, abspreizen, nach innen drehen, Ellbogen; kLang: gestreckt */
float kLang;
vec4 arm(int G,float s,vec4 a,float atem,float hub,float r){float t=uTime;kLang=1.;
 if(G==1){float q=zuf(r+.3);if(q>.2&&s*(q>.6?-1.:1.)>0.)return a;kLang=1.42;return vec4(.12,2.45+mix(.24,.4,r)*sin(t*mix(6.5,10.,q)+(s>0.?1.2:0.)),0.,.1+.15*sin(t*mix(6.5,10.,q)-.8));}
 if(G==2){kLang=1.12;return vec4(1.36+.05*atem+hub,.06,.42,.16);}
 if(G==3)return vec4(.92,.16,.3,.3);
 if(G==4)return vec4(.2,.17,.1,.1);
 if(G==5){kLang=1.08;return vec4(1.12-.42*s*sin(t*5.),.08,.36,.4);}
 if(G==6){kLang=1.42;float q=step(.5,zuf(r+.7));return vec4(.1+q*.5*max(0.,sin(t*8.+s*1.57)),2.55+mix(.24,.12,q)*sin(t*11.+r*6.28+s*.5)-q*.35*max(0.,-sin(t*8.+s*1.57)),0.,q*.5*max(0.,-sin(t*8.+s*1.57)));}
 if(G==7){kLang=1.22;return vec4(1.78+.05*atem,.06,.34,.2);}
 if(G==8){kLang=1.5;return vec4(-.12,2.72+.07*sin(t*2.3+s),0.,.12);}
 if(G==9){float q=sin(t*.62+r*20.),b=smoothstep(.35,.7,q),z=smoothstep(.35,.7,-q);vec4 v=s<0.?vec4(.95+.34*sin(t*3.1+r*9.),.42+.22*sin(t*2.3+r*5.),.1,.75+.25*sin(t*3.7)):vec4(.55+.22*sin(t*2.6+r*7.),.34,.12,.5);
  v=mix(v,vec4(.62+.1*sin(t*3.),.95+.16*sin(t*2.7+s),-.1,.45),b);return mix(v,s*(r>.5?-1.:1.)>0.?vec4(1.75+.16*sin(t*4.4),.35,.1,.9+.3*sin(t*4.4)):vec4(.2,.42,.35,1.1),z);}
 return a;}
vec3 kDreh,kOrt;
mat2 dr(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
vec3 leibR(vec3 v){v.zx=dr(kDreh.x)*v.zx;v.yz=dr(kDreh.y)*v.yz;v.xy=dr(kDreh.z)*v.xy;return v;}
vec3 leibZu(vec3 p){vec3 v=p-kOrt-vec3(0.,.05,0.);v.xy=dr(-kDreh.z)*v.xy;v.yz=dr(-kDreh.y)*v.yz;v.zx=dr(-kDreh.x)*v.zx;return v+vec3(0.,.05,0.);}
vec3 leib(vec3 p){return leibR(p-vec3(0.,.05,0.))+vec3(0.,.05,0.)+kOrt;}
void figur(inout vec3 p,inout vec3 n,int T,float w){
int I=int(iB.x);if(fehlt(int(aM.w+.5),I)){p=vec3(0.,.1,0.);return;}
float r=fract(iS.z+iS.x*13.7+dot(iC,vec3(3.1,5.7,7.3))),t=uTime,ph=iA.x;int A0=int(iA.z+.5);kH=clamp(iA.w,0.,1.);kG=A0&31;kV=(A0>>5)&31;float ohne=A0>1023?1.:0.;
float breit=I==0?1.:mix(.92,1.1,float((I>>16)&7)/7.),hoch=I==0?1.:mix(.95,1.06,float((I>>19)&7)/7.);vec2 blick=zwei(iB.y);vec3 zug=drei(iB.z),mi=drei(iB.w);if(iB.z==0.)zug=vec3(.5);zug=zug*2.-1.;
float winkt=st(1),haelt=st(2),sitzt=st(3)+st(7),schlaeft=st(4),werkt=st(5),jubelt=st(6),streckt=st(8),redet=st(9),gaehnt=st(10),steig=gW.z;
float g=clamp(iA.y,0.,1.)*(1.-sitzt)*(1.-schlaeft),ruh=1.-g,s1=sin(ph),c1=cos(ph),stand=.6-.24*g,hin=.075*g*(2.-g),atem=mix(sin(t*1.9+r*6.28),sin(t*1.15+r*6.28)*1.6,schlaeft)*(1.-.7*g),wach=1.-schlaeft;
float w5=sin(t*5.),w11=sin(t*11.+r*6.28);
/* Gewicht wandert im Stehen von Bein zu Bein */
float gb=t*.19+r*23.,gi=floor(gb),gw=(mix(zuf(gi+r),zuf(gi+1.+r),smoothstep(0.,.22,gb-gi))*2.-1.)*ruh*wach*(1.-sitzt)*(1.-jubelt);
kDreh=vec3(-.11*c1*g+.05*redet*sin(t*1.7+r*5.),.07*g+.025*sin(2.*ph+.6)*g+werkt*(.06+.05*w5)-.07*jubelt-.05*sitzt-.13*streckt+.09*zug.x+.2*max(steig,0.)+.06*min(steig,0.)-.06*gaehnt,.075*s1*g+.018*sin(t*.9+r*9.)*ruh*wach+.045*gw+.07*jubelt*w11-.06*winkt+.05*streckt*sin(t*1.3)-zug.y*(.06-.16*g));
kOrt=vec3(-.007*s1*g+.011*gw,g*(g*.016*(1.-cos(2.*ph-6.28318*stand))-.006)-.036*sitzt-.0025*abs(gw)+.004*streckt,0.);
if(T>=231&&T<=234){ /* Beine: Der Fuß steht, wo ihn bewegung.js hingesetzt hat, das Bein verbindet ihn mit der Hüfte */
 float s=(T&1)==1?-1.:1.,ab=s<0.?gR.w:gL.w,dreh=(s<0.?gW.x:gW.y)*(1.-sitzt)*(1.-schlaeft);vec3 F=s<0.?gR.xyz:gL.xyz,B=vec3(breit,hoch,breit);
 vec3 H=leib(vec3(s*.04,.066,0.)),A=F/B+vec3(0.,.024+(ab>0.?.042:-.02)*sin(ab),0.);
 A=mix(A,leib(vec3(s*.041,.024,.004)),schlaeft);ab=mix(ab,.25,schlaeft);A=mix(A,vec3(s*.047,.03+.004*sin(t*2.1+s+r*6.),.074),sitzt);ab=mix(ab,-1.2+.12*sin(t*2.1+s+r*6.),sitzt);
 if(T>=233){p-=vec3(s*.041,.024,0.);p.yz=dr(ab)*p.yz;n.yz=dr(ab)*n.yz;p.zx=dr(dreh)*p.zx;n.zx=dr(dreh)*n.zx;p+=A;}
 else{vec3 d=A-H;float a=-atan(d.z,-d.y);vec3 q=vec3(p.x-s*.04,0.,p.z)*sqrt(clamp(.042/length(d),.55,1.15));q.yz=dr(a)*q.yz;n.yz=dr(a)*n.yz;p=H+d*w+q;}
 p*=B;return;}
if(T==235||T==236){ /* Arme, gespiegelt gerechnet: +x ist außen. a = heben nach vorn, abspreizen, nach innen drehen, Ellbogen */
 float s=T==235?-1.:1.,v=s*c1*g,hub=.05*g*cos(2.*ph);vec4 a=vec4(.08+.7*v-.25*zug.x*ruh,.34-.06*g+.025*atem+.12*abs(zug.y),0.,.22+.3*g+.25*max(0.,v)),z=arm(kG,s,a,atem,hub,r);float lang=kLang;a=mix(arm(kV,s,a,atem,hub,r),z,kH);lang=mix(kLang,lang,kH);
 p.x*=s;n.x*=s;p-=vec3(.083,.109,0.);p.y*=lang;p.y+=.032;mat2 m=dr(-a.w*w);p.yz=m*p.yz;n.yz=m*n.yz;p.y-=.032;
 m=dr(-a.x);p.yz=m*p.yz;n.yz=m*n.yz;m=dr(a.y);p.xy=m*p.xy;n.xy=m*n.xy;m=dr(-a.z);p.zx=m*p.zx;n.zx=m*n.zx;p+=vec3(.083,.109,0.);p.x*=s;n.x*=s;
 if(gH.w>0.){ /* Hand am Griff: Der Arm schwingt sich im Bogen um den Bauch genau dorthin */
  float fest=s<0.?floor(gH.w)/1000.:fract(gH.w)/.999;if(fest>0.){vec3 S=vec3(s*.083,.109,0.),Z=leibZu((gH.xyz+vec3(s*gW.w,0.,0.))/vec3(breit,hoch,breit)),M=(S+Z)*.5+vec3(s*.03,-.012,0.),e=normalize(Z-M),W=Z-e*.022;
   vec3 q=aP-S,m2=aN;float u=clamp(-q.y/.05,0.,1.);vec3 d=normalize(mix(M-S,W-M,u)),c=u<1.?mix(mix(S,M,u),mix(M,W,u),u)-d*max(q.y,0.):W+d*(-q.y-.05);
   vec3 a=vec3(-d.z,0.,d.x);float k=1./max(1.-d.y,.2);q.y=0.;q+=cross(a,q)+cross(a,cross(a,q))*k;m2+=cross(a,m2)+cross(a,cross(a,m2))*k;
   p=mix(p,c+q,fest);n=normalize(mix(n,m2,fest));}}
 p=leib(p);n=leibR(n);p*=vec3(breit,hoch,breit);return;}
float kopf=T==240||T==246?1.:T==241||T==242?0.:smoothstep(.118,.165,p.y);
if(T==237||T==238){ /* Augen: blinzeln in unregelmäßigen Abständen, schnell zu und sanfter auf, manchmal doppelt; müde hängt das Lid */
 float b=t*mix(.27,.36,mi.x)+r*31.,i=floor(b),f=(b-i)/.27,z=.3+2.7*zuf(i+r),d=f-z,zu=smoothstep(-.07,-.01,d)*smoothstep(mix(.17,.42,mi.x),.04,d);if(zuf(i*1.7+r)>.8){d-=.3;zu=max(zu,smoothstep(-.06,0.,d)*smoothstep(.16,.04,d));}
 float froh=jubelt,x=abs(p.x)-.0415,lid=mix(.034,.004,mi.x)-.55*mi.x*x;zu=max(zu,max(max(schlaeft,gaehnt),max(froh,streckt)));
 if(T==238){float weg=max(smoothstep(.35,.85,zu),aP.y<.197?smoothstep(.1,.35,mi.x):0.);p.z-=.024*weg;p.y=mix(p.y-max(0.,.0165-mix(.034,.004,mi.x)),.197,weg);}else{p.y=.197+min(p.y-.197,lid)*mix(1.,.15,zu)+(max(schlaeft,.35*(zu-froh)*wach)-froh)*(22.*x*x-.003);n=normalize(mix(n,vec3(n.x,n.y*2.,n.z),zu));}
 float da=.2*zug.z;p.zx=dr(da)*p.zx;n.zx=dr(da)*n.zx;p.y+=.006*blick.y;}
if(T==239||T==243){ /* Mund: lächeln, erzählen, gähnen, jubeln */
 float o=max(max(jubelt,.8*winkt),max(.95*max(streckt,gaehnt),mi.y));if(T==243){o=1.-smoothstep(.12,.45,o);p.x*=1.+.32*mi.z-.2*mi.x;p.y=.1745+(p.y-.1745)*(1.+.35*mi.z-.45*mi.x);}else p.x*=mix(1.,.72,max(max(streckt,gaehnt),mi.y*redet));p=mix(vec3(0.,.1745,.08),p,o);}
if(T==240){ /* Blatt federt den Schritten nach */
 p-=vec3(0.,.283,0.);p.y+=abs(p.x-.009)*(-.35*mi.x-.2*abs(zug.x)+.22*g*sin(2.*ph-1.4)+.05*sin(t*1.7+r*5.)+.3*jubelt*w11);
 float a=w*(-.2*g+.2*g*sin(2.*ph-.6-w)+.05*sin(t*1.3+r*6.)-.75*schlaeft+1.1*zug.x),b=w*(-1.1*zug.y+.16*g*sin(ph-.9-w)+.06*sin(t*.83+r*11.)+.22*jubelt*sin(t*11.+r*6.28-1.2)+.1*winkt*sin(t*9.-1.));
 p.yz=dr(a)*p.yz;n.yz=dr(a)*n.yz;p.xy=dr(b)*p.xy;n.xy=dr(b)*n.xy;p.y+=.283+HUB[(I>>12)&15];}
if(T==241){ /* Schalzipfel weht beim Gehen nach hinten */
 vec3 K=vec3(.074,.126,-.056);p-=K;float a=w*(.05+.05*sin(t*1.4+r*8.)+g*(.75+.24*sin(2.*ph-1.-w*2.4))+jubelt*(.3+.3*w11)-.9*zug.x),b=w*(.9*zug.y+g*.16*sin(ph-1.2-w*2.)+.04*sin(t*1.1+r*4.));
 p.yz=dr(a)*p.yz;n.yz=dr(a)*n.yz;p.xy=dr(b)*p.xy;n.xy=dr(b)*n.xy;p+=K;}
if(T==242){float weg=max(ohne,max(schlaeft,sitzt));p=mix(p,vec3(0.,.09,-.06),weg);p.y+=.004*g*sin(2.*ph-1.2);} /* Rucksack wird zum Sitzen und Schlafen abgelegt */
if(T==230)p.xz*=1.+.016*atem*smoothstep(.13,.08,p.y);
if(kopf>0.){ /* Kopf: Blick kommt aus iB, dazu nickt und neigt er sich mit */
 float a=kopf*(blick.x*1.2+.07*c1*g),ne=kopf*(-.13*winkt+.03*sin(t*.7+r*4.)*ruh*wach-.05*s1*g+.05*redet*sin(t*2.1+r*3.)-.05*gw+.1*zug.y),ni=kopf*(-.5*blick.y+.05*werkt+.05*g*sin(2.*ph+2.2)-.03*g-.22*max(streckt,gaehnt)+.05*redet*sin(t*4.3+r)+.1*mi.x*wach-.08*zug.x);
 p.zx=dr(a)*p.zx;n.zx=dr(a)*n.zx;p.y-=.13;p.yz=dr(ni)*p.yz;n.yz=dr(ni)*n.yz;p.xy=dr(ne)*p.xy;n.xy=dr(ne)*n.xy;p.y+=.13;}
p.y+=.0022*atem*smoothstep(.05,.13,p.y);p=leib(p);n=leibR(n);p*=vec3(breit,hoch,breit);}
`;
    const INST = `layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec4 aC;layout(location=3) in vec4 aM;
layout(location=4) in vec3 iP;layout(location=5) in vec3 iU;layout(location=6) in vec3 iF;layout(location=7) in vec3 iS;layout(location=8) in vec3 iC;` + OUT + 'uniform vec4 uFort[24];uniform int uFn;' + FIGUR + `
void main(){vec3 a=aP,b=aN;kFarbe=aC.rgb;float z=aM.z;if(z>229.5){float w=aM.y/255.,r=dot(iP,vec3(.7,1.3,.9));
 if(z<243.5||z>245.5)figur(a,b,int(z+.5),w);
 else if(z<244.5){float d=.45*sin(uTime*.55+r)*smoothstep(-.2,.5,sin(uTime*.37+r*2.));a.z-=.08;a.zx=dr(d)*a.zx;b.zx=dr(d)*b.zx;a.z+=.08+.011*sin(uTime*3.1+r);a.y+=.004*sin(uTime*6.2+r);} /* Entenkopf nickt und schaut */
 else{float d=.42*sin(uTime*3.+r)*w;a.z+=.1;a.yz=dr(d)*a.yz;b.yz=dr(d*1.6)*b.yz;a.z-=.1;} /* Walschwanz schlägt */
 z=0.;}
float t=uTime-iS.y,g=t<=0.?0.:(t>2.?1.:1.-exp(-5.5*t)*cos(9.*t));vec3 X=cross(iU,iF),o=iP;float s=iS.x*g;
if(aM.x==8.){float f=fract(uTime*.13+iS.z);o+=iU*f*1.5+X*sin(f*5.+iS.z*9.)*.13*f+iF*f*.3;s*=sin(f*3.1416)*(1.+f*1.6);}
vec3 q=X*a.x+iU*a.y+iF*a.z;float w=z/255.*.2*aP.y;q+=X*sin(uTime*1.25+iP.x*1.3+iP.y+iP.z*.7)*w+iF*cos(uTime*.9+iP.z*1.7)*w*.6;
vec3 p=o+q*s;vD=iU;vP=p;vN=X*b.x+iU*b.y+iF*b.z;vC=kFarbe;vM=aM.x;vTag=aM.w;vTint=aM.w>254.5?iC:vec3(1);vRnd=iS.z;gl_Position=uVP*vec4(p,1.);
/* Was gerade ausblendet, zeichnet malBlass */
for(int i=0;i<uFn;i++)if(distance(iP,uFort[i].xyz)<1e-5&&abs(iS.x-uFort[i].w)<1e-5)gl_Position=vec4(2.,2.,2.,1.);}`;
    const FSH = LIGHT + `centroid in vec3 vP,vN,vC;flat in float vM;flat in float vTag;flat in vec3 vTint;flat in float vRnd;flat in vec3 vD;uniform float uAlpha;out vec4 o;
#ifdef WEICHT
/* Was die Kamera fast berührt, löst sich im festen 8x8-Raster auf. uNahe: Abstand, ab dem etwas der Kamera weicht */
uniform vec2 uNahe;
float raster(ivec2 p){int x=p.x^p.y,y=p.y;return (float(((x&1)<<5)|((y&1)<<4)|((x&2)<<2)|((y&2)<<1)|((x&4)>>1)|((y&4)>>2))+.5)/64.;}
float deck=1.;
/* Die Deckkraft wird zu Teilpunkten der Kantenglättung (ALPHA_TO_COVERAGE), das Raster verteilt nur noch die Zwischenstufen */
void weiche(){float k=smoothstep(uNahe.x,uNahe.y,length(vP-uEye));deck=clamp(k+(raster(ivec2(gl_FragCoord.xy)&7)-.5)*.25*step(k,.999),0.,1.);if(deck<.125)discard;}
#elif defined(BLASS)
uniform float uDeck;
#define deck uDeck
void weiche(){}
#else
const float deck=1.;void weiche(){}
#endif
void main(){weiche();vec3 up=normalize(vP),N=unit(vN,up),Vv=normalize(uEye-vP);float day=dayAt(vP),night=1.-day;vec3 alb=lin(vC)*lin(vTint);int M=int(vM+.5);vec3 c;
float fr=rim(abs(dot(N,Vv)),3.),fw=length(fwidth(vP));
if(M==2){vec3 H=unit(Vv+uSun,N);float sp=pow(max(0.,dot(N,H)),90.)*day*2.5;float ref=smoothstep(.55,.62,dot(reflect(-Vv,N),up))*.10;o=vec4(enc(mix(vec3(.12,.2,.34),vec3(.62,.86,.95),day)*(.5+fr)+sp+ref*2.),.10+.5*fr+sp*.5+ref);o.a*=deck;return;}
if(M==9){float pu=.5+.5*sin(uTime*4.);o=vec4(enc(lin(vC)*(.9+.5*fr)+.25),uAlpha*(.7+.3*pu));return;}
if(M==1){float lit=step(.17,fract(vTag/255.*7.31));vec3 glass=mix(vec3(.05,.08,.18),vec3(.16,.30,.46),day)+vec3(.5,.6,.7)*day*smoothstep(.3,.75,dot(reflect(-Vv,N),up))*.7;
 vec3 warm=mix(vec3(1.,.46,.13),vec3(1.,.62,.27),fract(vTag/255.*3.7))*(1.7+.12*sin(uTime*.7+vTag))*(.8+.35*max(0.,dot(N,Vv)));c=mix(glass,warm,lit*(daemmer(vP)*.93+.09));}
else if(M==3){c=lin(vC)*mix(1.25,3.1,daemmer(vP));if(uLamp.w>0.){vec3 q=uLamp.xyz-vP;c*=mix(1.,mix(.16,1.,smoothstep(.04,.29,uLamp.w)),smoothstep(1.3,.8,dot(q,q)));}}
else if(M==5)c=lin(vC)*(.35+3.6*pow(.5+.5*sin(uTime*2.6+vTag*.05),9.));
else if(M==8)c=mix(vec3(.2,.23,.42),vec3(1.25,1.2,1.2),day);
else{float k=1.;if(M==7){float hh=(length(vP)-uR)*8.5;float e=fract(hh);k=1.-.15*smoothstep(.16,.0,e)-.05*step(.5,fract(hh*.5));}

 if(M>=11&&M<=14){vec3 t=cross(vD,N);t=dot(t,t)>1e-4?normalize(t):vec3(1.,0.,0.);float u=dot(vP,t),v=length(vP)-uR,see=1.-smoothstep(.012,.05,fw);
  if(M==14){vec3 g=vP*7.;float j=h31(floor(g)),e=min(min(abs(fract(g.x)-.5),abs(fract(g.y)-.5)),abs(fract(g.z)-.5));k*=1.+see*((j-.5)*.24);k*=.93+.14*vf(vP,16.,fw);}
  else{vec2 z=M==11?vec2(.17,.083):M==12?vec2(3.,.105):vec2(.31,.167);float row=floor(v/z.y);float x=u/z.x+.5*mod(row,2.)+(M==13?h31(vec3(row,3.,5.))*.6:0.);vec2 q=vec2(fract(x),fract(v/z.y));vec2 d=min(q,1.-q)*z;float j=h31(vec3(floor(x),row,2.));
   float ln=M==12?smoothstep(.016,.004,d.y):smoothstep(.014,.004,min(d.x,d.y));k*=1.+see*((j-.5)*(M==12?.12:.22)-ln*(M==12?.3:.2));}}
 c=shade(alb*k,N,vP,M==6?.75:0.);if(M==10)c+=alb*(night*1.25+.12)*(.75+.25*sin(uTime*.8+vP.x*2.));
 if(M!=6){float hgt=length(vP)-uR;c+=alb*vec3(1.,.5,.2)*night*.5*exp(-max(hgt,0.)*1.6);}}
o=vec4(enc(c),deck);}`;
    this.program('arch', ARCH, FSH); this.program('inst', INST, FSH); this.program('archW', ARCH, '#define WEICHT\n' + FSH); this.program('instW', INST, '#define BLASS\n' + FSH);
    this.program('archS', ARCH, `void main(){}`); this.program('instS', INST, `void main(){}`);

    const GVS = `layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec3 aI;layout(location=3) in vec3 aW;uniform mat4 uVP;uniform sampler2D uCells;centroid out vec3 vP,vN;centroid out vec4 vL;centroid out float vT;
void main(){vT=length(aN)-1.;vL=texelFetch(uCells,ivec2(int(aI.x+.5),0),0)*aW.x+texelFetch(uCells,ivec2(int(aI.y+.5),0),0)*aW.y+texelFetch(uCells,ivec2(int(aI.z+.5),0),0)*aW.z;vP=aP;vN=normalize(aN);gl_Position=uVP*vec4(aP,1.);}`;
    this.program('groundS', `layout(location=0) in vec3 aP;uniform mat4 uVP;void main(){gl_Position=uVP*vec4(aP,1.);}`, `void main(){}`);
    this.program('ground', GVS, LIGHT + `centroid in vec3 vP,vN;centroid in vec4 vL;centroid in float vT;uniform vec3 uDust[2],uMoss[2];uniform float uGlow;out vec4 o;
void main(){float fw=length(fwidth(vP));vec3 up=normalize(vP),N=unit(vN,up);/* Jede Rauschstufe mischt zwei verdrehte Gitter: Ein einzelnes zieht sich dort, wo der Hang an einer Gitterachse entlangläuft, zu Streifen und Balken */
vec3 q=mat3(.36,.48,-.8,-.8,.6,0.,.48,.64,.6)*vP,r=mat3(.7071,-.5,.5,0.,.7071,.7071,-.7071,-.5,.5)*vP;
float hgt=length(vP)-uR-vT,steep=smoothstep(.16,.42,1.-dot(N,up)),n1=vn(q*1.1),n2=.5+.68*(vn(r*3.7)+vn(q*4.3)-1.),n3=fein(fw,13.)>0.?.5+.68*(vf(q,13.,fw)+vf(r,15.1,fw)-1.):.5,night=1.-dayAt(vP);
vec3 dust=mix(lin(uDust[0]),lin(uDust[1]),smoothstep(.25,.75,n1*.65+n2*.35));dust*=.88+.22*n3;dust*=1.+hgt*1.6;
float e=vL.x+(n2-.5)*.5+(n3-.5)*.16,mo=smoothstep(.40,.47,e);
vec3 ms=mix(lin(uMoss[0]),lin(uMoss[1]),smoothstep(.2,.85,n2*.6+n3*.25+vL.x*.25));ms*=.86+.26*vf(r,31.,fw);
vec3 a=mix(dust,ms,mo);a*=1.-.22*smoothstep(.33,.40,e)*(1.-mo);
float pa=smoothstep(.48,.60,vL.z+(n3-.5)*.22);a=mix(a,mix(vec3(.27,.19,.20),vec3(.38,.29,.28),n3),pa*.85);
a*=.93+.14*vf(q,67.,fw);
/* Fels: Schichten nach der Höhe, Risse und Körnung aus dem Raum, Moos nur in Nestern */
if(steep>0.&&hgt>-.2){float h=length(vP)-uR,rn=.5+.68*(vf(r,8.,fw)+vf(q,9.7,fw)-1.),ly=fract(h*3.2+n1*.8+n2*.45),ri=abs(vn(q*5.3+n2)+vn(r*4.7)-1.);
vec3 rk=mix(lin(uDust[0])*.6,lin(uDust[1])*.8,smoothstep(.08,.4,ly)*smoothstep(1.,.86,ly)*.5+rn*.3+n3*.25);rk*=1.-.3*smoothstep(.06,.0,ri)*smoothstep(.56,.72,vn(r*2.9+n3*.3))*fein(fw,14.);rk*=.86+.28*vf(r,41.,fw);
a=mix(a,mix(rk,ms*.85,mo*smoothstep(.5,.62,n2*.55+rn*.45)*.75),steep);}
float sh=smoothstep(-.03,-.22,hgt);a=mix(a,mix(vec3(.62,.52,.42),vec3(.18,.26,.32),smoothstep(-.12,-.5,hgt)),sh*.8);
float bu=fein(fw,9.);if(bu>0.){vec3 w=vec3(vn(q*9.),vn(r*9.+7.),vn(q*9.+13.))-.5;float f=fein(fw,21.);if(f>0.)w+=(vec3(vn(r*21.),vn(q*21.+7.),vn(r*21.+13.))-.5)*.5*f;N=normalize(N+w*mix(.28,.42,mo)*bu);}
vec3 c=shade(a,N,vP,0.);c+=a*vec3(1.,.50,.18)*vL.y*night*.85;if(night>0.)c+=ms*mo*night*uGlow*(.22+.75*smoothstep(.4,.8,vn(vP*2.1+4.)*.65+n2*.35));o=vec4(enc(c),1.);}`);
    this.program('water', GVS, LIGHT + `centroid in vec3 vP,vN;centroid in vec4 vL;centroid in float vT;uniform vec3 uWater;out vec4 o;
void main(){float fw=length(fwidth(vP));vec3 up=normalize(vP),Vv=normalize(uEye-vP);float day=dayAt(vP),th=smoothstep(.32,.5,vL.x+(vn(vP*2.5)-.5)*.3);
float fall=smoothstep(.015,.2,1.-dot(unit(vN,up),up));up=normalize(mix(up,unit(vN,up),fall));vec3 q=vP*3.2;vec3 w=vec3(vn(q+uTime*.35),vn(q.yzx-uTime*.3),vn(q.zxy+uTime*.27))-.5;vec3 N=normalize(up+w*.20*th*fein(fw,3.2));
float cr=abs(vn(vP*2.2)-.5)*2.;vec3 ice=mix(vec3(.62,.78,.90),vec3(.86,.94,.98),vn(vP*5.));ice*=1.-.28*smoothstep(.07,.0,cr);
vec3 wa=lin(uWater)*mix(.55,1.05,smoothstep(.95,.5,vL.w));vec3 c=shade(mix(ice,wa,th),N,vP,mix(.35,1.1,th));
float sh=smoothstep(.72,.56,vL.w+sin(uTime*1.1+vP.x*4.+vP.y*3.)*.025);c+=th*sh*mix(vec3(.05,.07,.12),vec3(.35),day)*smoothstep(.34,.50,mix(.45,vn(vP*7.+uTime*.2),fein(fw,7.)));
float fr=rim(dot(N,Vv),3.);c+=fr*mix(vec3(.05,.07,.18),uAir*.4,day);{float f=fein(fw,16.)*th;if(f>0.){vec3 R=reflect(-Vv,N);float g=pow(vn(vP*16.+uTime*.6)*.6+vn(vP*23.-uTime*.5)*.4,11.);c+=f*g*(mix(vec3(.5,.65,1.1)*.8,vec3(.9),day)+mix(vec3(2.6,1.1,.5),vec3(1.5,1.4,1.2),smoothstep(.0,.4,dot(up,uSun)))*day*9.*pow(max(0.,dot(R,uSun)),5.));for(int i=0;i<uLn;i++){vec3 q=uLat[i].xyz-vP;float l=length(q);c+=f*uLf[i]*uLat[i].w*(pow(max(0.,dot(R,q/l)),40.)*.5+g*4.)/(1.+l*l*.8);}}}c+=vec3(1.,.5,.2)*vL.y*(1.-day)*.3*th;if(fall*th>0.){float st=vn(vP*vec3(9.)+normalize(vP)*uTime*4.5)*.6+vn(vP*17.+normalize(vP)*uTime*7.)*.4;c=mix(c,mix(vec3(.16,.2,.34),vec3(1.05,1.12,1.18),day)*(.55+.6*st),fall*th*smoothstep(.25,.6,st+.12));}o=vec4(enc(c),1.);}`);

    const FULL = `out vec2 uv;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);uv=p*.5+.5;gl_Position=vec4(p,1.,1.);}`;
    this.program('nebula', FULL, `in vec2 uv;out vec4 o;uniform vec3 uF,uS,uT,uA,uB,uC;uniform float uSeed;
float h(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float n(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*n(p);p=p*2.03+vec3(3.1,1.7,5.3);a*=.5;}return s;}
void main(){vec3 d=normalize(uF+uS*(uv.x*2.-1.)+uT*(uv.y*2.-1.));vec3 q=d*1.7+uSeed;vec3 w=vec3(fb(q),fb(q+5.2),fb(q+9.1));float a=fb(q*1.2+w*2.2),b=fb(q*1.5-w*1.7+4.);
float band=exp(-pow(dot(d,normalize(vec3(.4,.8,.3)))+(w.x-.5)*.7,2.)*3.5);vec3 c=uA*(.75+.35*d.y);c=mix(c,uB,smoothstep(.36,.78,a)*(.35+.65*band));c=mix(c,uC,smoothstep(.45,.85,b)*(.25+.65*band));
c+=uB*pow(smoothstep(.45,.85,a*b*2.1),2.)*.5*band;c*=1.-.45*smoothstep(.5,.75,fb(q*2.6+w*3.))*band;o=vec4(sqrt(max(c,0.)*.6)+(h(vec3(gl_FragCoord.xy,3.))-.5)/1023.,1.);}`);
    this.program('sky', FULL, ENC + `in vec2 uv;out vec4 o;uniform samplerCube uCube;uniform mat4 uIVP;uniform vec3 uEye,uSun,uRing;uniform vec4 uB[9];uniform vec3 uC1[9],uC2[9];uniform int uKi[9];uniform float uTime,uPx,uMix;uniform samplerCube uCubeA;uniform float uNah[9];uniform vec4 uSn;uniform vec3 uSz;uniform highp sampler3D uNz;uniform float uPol;uniform vec3 uAir;
float vn(vec3 x){vec3 i=floor(x),f=x-i;f=f*f*(3.-2.*f);return textureLod(uNz,(i+f+.5)/64.,0.).r;}
/* Polarlicht: ein gewelltes Band am Himmel, in dem Strahlen nach oben auslaufen */
vec3 polar(vec3 d){vec3 u=normalize(uEye);float e=dot(d,u);if(e<.02)return vec3(0.);vec3 c=vec3(0.);for(int i=0;i<9;i++){float h=float(i)/9.;vec3 p=(d-u*e)*(1.+h*.55)/(e+.22)*1.15+u*3.;vec3 t=vec3(uTime*.018,0.,-uTime*.013);
 float w=vn(p*.8+t)+.45*vn(p*2.1-t*2.),b=smoothstep(.13,.0,abs(w-.74)),s=.45+.55*vn(p*7.+t*5.);c+=mix(mix(uAir*uAir,vec3(.18,1.,.62),.65),vec3(.62,.28,1.),h)*b*s*exp(-h*2.1);}return c*.085*smoothstep(.02,.25,e)*smoothstep(1.,.6,e);}
float h3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);} float n1(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(h(vec2(i,1.)),h(vec2(i+1.,1.)),f);}
void main(){vec4 q=uIVP*vec4(uv*2.-1.,1.,1.);vec3 d=normalize(q.xyz/q.w-uEye);vec3 c=texture(uCube,d).rgb;if(uMix>0.)c=mix(c,texture(uCubeA,d).rgb,uMix);c=c*c*.75;if(uPol>0.)c+=polar(d)*uPol;
/* Sternschnuppe: uSn Ort und Helligkeit, uSz Flugrichtung */
if(uSn.w>0.){vec3 v=d-uSn.xyz;float l=-dot(v,uSz),q=length(v+uSz*l);if(l>-.01&&l<.16)c+=vec3(.85,.93,1.)*uSn.w*smoothstep(-.003,.004,l)*exp(-l*26.)*smoothstep(uPx*2.2+.0012*(1.-l*6.),0.,q);}
float s=dot(d,uSun);
float px=uPx,near=0.;for(int i=0;i<9;i++){vec3 C=uB[i].xyz;float r=uB[i].w,b=dot(d,C);if(b<uNah[i])continue;float D=b*b-1.+r*r,sa=sqrt(max(0.,1.-b*b));vec3 ax=normalize(vec3(.32+float(i)*.13,.88,.35-float(i)*.21));float tp=1e9;
vec3 L=normalize(uSun-C*1.2);vec3 g1=uC1[i],g2=uC2[i];float cov=clamp((r-sa)/px+.5,0.,1.);int k=uKi[i];
if(cov>0.){tp=b-sqrt(max(D,0.));vec3 N=normalize(d*tp-C);float la=dot(N,ax);vec3 g;vec3 q=N*3.+float(i)*7.;q.xz=mat2(cos(uTime*.01),-sin(uTime*.01),sin(uTime*.01),cos(uTime*.01))*q.xz;
if(k==0){float bn=n1(la*13.+3.+sin(atan(N.z,N.x)*3.+uTime*.02)*.18)*.6+n1(la*31.)*.4;g=mix(g1,g2,smoothstep(.25,.75,bn));}
else if(k==1){q+=1.3*vec3(n3(q*1.7+5.),n3(q.yzx*1.7+11.),n3(q.zxy*1.7+17.));float e=n3(q)*.6+n3(q*2.1)*.3+n3(q*4.3)*.1;g=mix(g1,g2,smoothstep(.44,.56,e));float w=n3(q*vec3(1.4,2.6,1.4)+9.+uTime*.01);g=mix(g,vec3(1.),smoothstep(.58,.7,w)*.75);g=mix(g,vec3(1.),smoothstep(.8,.9,abs(la)));}
else{float e=n3(q*1.3)*.6+n3(q*3.4)*.4;g=mix(g1,g2,e);float cr=n3(q*2.4+3.);g*=1.-.3*smoothstep(.62,.7,cr);}
g*=g;float l=smoothstep(-.15,.75,dot(N,L));vec3 body=g*(l*1.7+.04)+g2*pow(1.-max(0.,dot(N,-d)),3.)*.5*(l+.08);c=mix(c,body,cov);}
if(k==0&&i==0){float dn=dot(d,ax);if(abs(dn)>1e-4){float t=dot(C,ax)/dn;vec3 p=d*t-C;float R=length(p)/r;if(t>0.&&R>1.32&&R<2.25){float kk=.35+.65*n1(R*17.);kk*=smoothstep(1.32,1.38,R)*smoothstep(2.25,2.15,R)*(1.-.85*smoothstep(.04,.0,abs(R-1.82)));vec3 qv=p/r;if(t>=tp)kk*=1.-cov;float bb=dot(qv,L);float sh=mix(1.,.12,smoothstep(0.,-.1,bb)*smoothstep(1.06,.94,sqrt(max(0.,dot(qv,qv)-bb*bb))));c=mix(c,uRing*uRing*1.15*sh,kk*.72);}}}}
/* Sonne: Scheibe mit Körnung und dunklerem Rand, darum ein weicher Strahlenkranz */
{float ca=clamp(s,-1.,1.),an=acos(ca),r0=.03;vec3 ux=normalize(cross(uSun,vec3(.3,.9,.2))),uy=cross(uSun,ux);float th=atan(dot(d,uy),dot(d,ux));if(an<1.2){float ray=.75+.25*sin(th*9.+uTime*.05)*sin(th*5.-uTime*.03);float x=max(0.,an-r0)/r0;float q=an/r0;
c+=vec3(1.,.72,.38)*(exp(-x*1.7)*1.1+exp(-x*.5)*.3*ray+exp(-x*.16)*.045);float cv=clamp((r0-an)/px+.5,0.,1.);if(cv>0.){float gr=n3(d*60.+uTime*.06)*.6+n3(d*140.-uTime*.08)*.4;vec3 sf=mix(vec3(2.6,1.05,.3),vec3(3.6,2.5,1.2),sqrt(max(0.,1.-q*q)))*(.78+.44*gr);c=mix(c,sf,cv);}}}
o=vec4(enc(c),1.);}`);
    this.program('air', `uniform mat4 uVP;uniform float uA;out vec3 vP;void main(){int k=gl_VertexID%6,i=(gl_VertexID/6)%48,j=gl_VertexID/6/48;int a=i+((k==1||k==2||k==4)?1:0),b=j+((k==2||k==4||k==5)?1:0);float u=float(a)/48.*6.28318,v=float(b)/24.*3.14159;vP=vec3(cos(u)*sin(v),cos(v),sin(u)*sin(v))*uA;gl_Position=uVP*vec4(vP,1.);}`,
      ENC + `in vec3 vP;uniform vec3 uEye,uSun,uAir;uniform float uA,uR,uLife,uRot,uSaum;out vec4 o;void main(){vec3 d=normalize(vP-uEye);float t=-dot(uEye,d);vec3 q=uEye+d*t;float b=length(q),H=(uA-uR);float x=clamp((b-uR)/H,0.,1.);float g=b>uR?pow(1.-x,2.6)*.62:pow(b/uR,9.)*.36;vec3 n=b>uR?q/b:normalize(uEye+d*(t-sqrt(max(0.,uR*uR-b*b))));if(t<0.){/* Blick nach oben, die Kamera steht in der Luft */vec3 e=normalize(uEye);float le=length(uEye);x=clamp((le-uR)/H,0.,1.);/* sanfter Einsatz am Horizont, sonst sieht man dort eine Linie */float y=max(0.,dot(d,e));y=y*y/(y+.10);g=pow(1.-x,2.6)*.62*exp(-2.4*y);n=normalize(e+d*.35*(1.-exp(-5.*y)));}float w=dot(n,uSun),s=smoothstep(-.35,.5,w),r=exp(-(w-.03)*(w-.03)*22.)*(.3+.7*pow(max(0.,.5+.5*dot(d,uSun)),2.));float ro=min(1.,r*uRot);vec3 c=uAir*uAir*g*(s*1.1+.06)*(1.-.75*ro)+mix(vec3(.95,.25,.42),vec3(1.3,.50,.16),smoothstep(.1,.95,dot(d,uSun)))*pow(g,1.4)*ro*1.25;c+=uAir*pow(1.-x,9.)*step(uR,b)*step(0.,t)*s*uSaum;o=vec4(enc(c*uLife),0.);}`);
    this.program('stars', `layout(location=0) in vec3 aP;layout(location=1) in vec4 aC;layout(location=2) in vec3 aD;uniform mat4 uVP;uniform vec3 uEye;uniform float uTime,uPx,uNight;uniform vec3 uSun,uStar;uniform vec4 uB[9];out vec4 vC;
void main(){vec3 p=aP;float a=1.,s=aD.x;if(aD.z<.5){p=uEye+aP*150.;a=.66+.24*sin(uTime*(.6+aD.y*2.)+aD.y*40.)+.1*sin(uTime*(3.1+aD.y*4.)+aD.y*91.);s*=uPx;for(int i=0;i<9;i++)if(dot(aP,uB[i].xyz)>sqrt(1.-uB[i].w*uB[i].w)-.0004)a=0.;a*=smoothstep(.9955,.985,dot(aP,uStar));}
else{float t=uTime*.4+aD.y*50.;vec3 u=normalize(p);p+=vec3(sin(t*1.3),cos(t*1.1),sin(t*.9+2.))*.45+u*(.5+.3*sin(t*.7));a=pow(.5+.5*sin(uTime*1.7+aD.y*70.),2.)*smoothstep(.15,-.15,dot(u,uSun));s*=uPx*30./length(uEye-p);}
if(aD.z<.5)a*=uNight;vC=vec4(aC.rgb,aC.a*a);gl_Position=uVP*vec4(p,1.);if(aD.z<.5)gl_Position.z=gl_Position.w*.999999;gl_PointSize=s;}`, ENC + `in vec4 vC;out vec4 o;void main(){vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);if(r>1.)discard;o=vec4(enc(vC.rgb*vC.a*(exp(-r*4.)*1.3)),0.);}`);
    /* Lichtkegel unter Laternen: oben eng, nach unten auslaufend, am Rand weich */
    this.program('kegel', `layout(location=4) in vec3 iP;layout(location=5) in vec3 iU;layout(location=6) in vec3 iF;layout(location=7) in vec3 iS;uniform mat4 uVP;out vec3 vP,vN;out float vH;
void main(){int k=gl_VertexID%6,i=gl_VertexID/6;float a=float(i+((k==1||k==2||k==4)?1:0))/18.*6.28318,h=(k==2||k==4||k==5)?1.:0.;vec3 X=cross(iU,iF),r=X*cos(a)+iF*sin(a);vH=h;vN=r;vP=iP+(iU*mix(.63,.0,h)+r*mix(.055,.36,h))*iS.x;gl_Position=uVP*vec4(vP,1.);}`,
      ENC + `in vec3 vP,vN;in float vH;uniform vec3 uEye,uSun;uniform float uR;out vec4 o;void main(){vec3 V=normalize(uEye-vP);float n=abs(dot(normalize(vN),V)),k=1.-smoothstep(-.06,.30,dot(normalize(vP),uSun));k*=smoothstep(.0,.9,n)*pow(1.-vH,1.6)*smoothstep(.15,.7,length(uEye-vP))*smoothstep(26.,8.,length(uEye-vP));o=vec4(enc(vec3(1.,.66,.32)*k*.17),0.);}`);
    /* Weiche Scheiben zur Kamera: Triebwerksglut (leuchtet) und Staub (deckt) */
    this.program('schein', `layout(location=0) in vec4 aP;layout(location=1) in vec4 aC;layout(location=2) in vec2 aA;uniform mat4 uVP;uniform vec3 uEye;out vec2 q;out vec4 vC;out vec2 vA;
void main(){q=vec2(gl_VertexID==1||gl_VertexID==2||gl_VertexID==4?1.:-1.,gl_VertexID==2||gl_VertexID==4||gl_VertexID==5?1.:-1.);vec3 z=normalize(uEye-aP.xyz),x=normalize(cross(vec3(.13,.97,.21),z)),y=cross(z,x);vC=aC;vA=aA;gl_Position=uVP*vec4(aP.xyz+(x*q.x+y*q.y)*aP.w,1.);}`,
      ENC + `in vec2 q;in vec4 vC;in vec2 vA;uniform highp sampler3D uNz;out vec4 o;void main(){float r=dot(q,q);if(r>1.)discard;float k=(1.-r)*(1.-r);if(vA.x>.5){k*=.55+.9*textureLod(uNz,vec3(q*.045+vA.y,vA.y*3.),0.).r*(1.-r);k=min(1.,k)*vC.a;o=vec4(enc(vC.rgb)*k,k);}else o=vec4(enc(vC.rgb*(k*k*.6+k*.4)*vC.a),0.);}`);
    /* Alle Puffer sind so groß wie das volle Bild; bei gesenkter Auflösung wird nur die linke untere Ecke benutzt. uK: benutzter Anteil, uM: letzter gültiger Punkt der Quelle. */
    const TEIL = `out vec2 uv;uniform vec2 uK;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);uv=(p*.5+.5)*uK;gl_Position=vec4(p,1.,1.);}`;
    this.program('tiefe', TEIL, `uniform sampler2D uD;uniform vec2 uZ;uniform int uG;out vec4 o;void main(){ivec2 m=textureSize(uD,0)-1;float d=texelFetch(uD,min(ivec2(gl_FragCoord.xy)*uG+uG/3,m),0).r;o=vec4(d>.99999?9e3:uZ.y/(d*2.-1.+uZ.x));}`);
    /* Umgebungsverdeckung in halber Auflösung. 16 Drehungen im 4x4-Muster, das Glätten danach fasst genau ein Muster zusammen, ein zweites Mal glättet weiter: kein Rauschen, das beim Bewegen kriecht. */
    this.program('ao', TEIL, `in vec2 uv;uniform sampler2D uD;uniform vec2 uK,uPR,uPS;uniform float uAR;out vec4 o;
vec3 Q(ivec2 t){vec2 S=vec2(textureSize(uD,0));t=clamp(t,ivec2(0),ivec2(S*uK-.01));float z=texelFetch(uD,t,0).r;return vec3(((vec2(t)+.5)/S/uK*2.-1.)*uPR*z,-z);}
void main(){ivec2 t=ivec2(gl_FragCoord.xy);vec3 p=Q(t);if(p.z<-8e3){o=vec4(1.,9e3,0.,0.);return;}ivec2 r=ivec2(vec2(textureSize(uD,0))*uK-.01);vec3 a=Q(t+ivec2(1,0))-p,b=p-Q(t-ivec2(1,0)),c=Q(t+ivec2(0,1))-p,d=p-Q(t-ivec2(0,1));if(t.x<1)b=a;if(t.x>=r.x)a=b;if(t.y<1)d=c;if(t.y>=r.y)c=d;
/* Halme und Schnüre, schmaler als ein Punkt: keine brauchbare Fläche, also unverdeckt */
if(max(min(abs(a.z),abs(b.z)),min(abs(c.z),abs(d.z)))>-p.z*.06+.01){o=vec4(1.,-p.z,0.,0.);return;}
vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d));ivec2 q=t&3;int x=q.x^q.y;float an=float((x&1)*8+(q.y&1)*4+(x&2)+(q.y>>1))/16.*6.2832,s=0.,A=uAR*clamp(-p.z*.22,.3,1.),K=.62/A;/* aus der Nähe nur der Fußabdruck, aus der Ferne ganze Häuserecken */vec2 R=min(A*uPS/-p.z,vec2(.11))*uK*vec2(textureSize(uD,0));
for(int i=0;i<10;i++){float f=(float(i)+.5)/10.,w=an+float(i)*2.4;vec3 v=(Q(ivec2(vec2(t)+.5+vec2(cos(w),sin(w))*f*R))-p)*K;float l=dot(v,v);s+=max(0.,dot(v,n)-.02-.0006*-p.z)/(l+.02)*smoothstep(.63,.45,l);}
o=vec4(clamp(1.-s*.225,0.,1.),-p.z,0.,0.);}`);
    this.program('blur', TEIL, `uniform sampler2D uT;uniform vec2 uK;uniform int uSt;out vec4 o;void main(){ivec2 t=ivec2(gl_FragCoord.xy),m=ivec2(vec2(textureSize(uT,0))*uK-.01);float z=texelFetch(uT,t,0).g,s=0.,g=1e-4,k=1./(z*.05+.01);for(int x=-2;x<2;x++)for(int y=-2;y<2;y++){vec2 q=texelFetch(uT,clamp(t+ivec2(x,y)*uSt+uSt/2,ivec2(0),m),0).rg;float w=max(0.,1.-abs(q.g-z)*k);s+=q.r*w;g+=w;}o=vec4(s/g,z,0.,0.);}`);
    /* Beim ersten Verkleinern zählt jeder Abtastpunkt umso weniger, je heller er ist: einzelne grelle Kantenpixel flackern so nicht im Glühen. */
    this.program('down', TEIL, DEC + `in vec2 uv;uniform sampler2D uT;uniform float uS;uniform vec2 uM;out vec4 o;vec4 tap(vec2 u,float k){vec3 c=texture(uT,min(u,uM)).rgb;if(uS>0.)c=dec(c);c=min(max(c,vec3(0.)),vec3(24.));if(uS>0.)k/=1.+max(c.r,max(c.g,c.b));return vec4(c*k,k);}
void main(){vec2 e=1./vec2(textureSize(uT,0));vec4 s=tap(uv,4.)+tap(uv+e,1.)+tap(uv-e,1.)+tap(uv+vec2(e.x,-e.y),1.)+tap(uv-vec2(e.x,-e.y),1.);vec3 c=s.rgb/s.a;if(uS>0.){float l=max(c.r,max(c.g,c.b));c*=smoothstep(uS,uS+1.2,l);}o=vec4(c,1.);}`);
    this.program('up', TEIL, `in vec2 uv;uniform sampler2D uT;uniform vec2 uM;out vec4 o;void main(){vec2 e=1./vec2(textureSize(uT,0));vec3 c=vec3(0.);for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)c+=texture(uT,min(uv+vec2(x,y)*e,uM)).rgb*float((2-abs(x))*(2-abs(y)));o=vec4(c/16.,1.);}`);
    this.program('final', TEIL, DEC + `in vec2 uv;uniform sampler2D uT,uB,uAO,uD;uniform float uTime,uAsp;uniform vec4 uW;uniform vec2 uZ,uK,uM;uniform float uAoK;out vec4 o;
/* Verdeckung in voller Auflösung: von den vier Nachbarn zählen nur die in gleicher Tiefe, sonst bekämen Figuren einen dunklen Hof */
float verdeckt(float z){vec2 S=vec2(textureSize(uAO,0)),g=uv*S-.5,f=fract(g);ivec2 b=ivec2(floor(g)),m=ivec2(S*uK-.01);float s=0.,n=0.,k=1./(z*.03+.004);for(int i=0;i<4;i++){ivec2 e=ivec2(i&1,i>>1);vec2 q=texelFetch(uAO,clamp(b+e,ivec2(0),m),0).rg,h=mix(1.-f,f,vec2(e));float w=(h.x*h.y+.002)*max(1e-4,1.-abs(q.g-z)*k);s+=q.r*w;n+=w;}return mix(1.,s/n,smoothstep(.01,.12,n));}
float hw(float n){return fract(sin(n*91.7)*4375.85);}
/* Sternenflug: weiche Lichtfäden ziehen vom Flugziel nach außen. Nur der Himmel wird überdeckt, Schiff und Kabine bleiben scharf. */
vec3 flug(vec2 p){vec2 q=(p-uW.xy)*vec2(uAsp,1.);float r=length(q)+1e-4,a=atan(q.y,q.x)/6.28318+.5,g=log(r);
vec3 c=mix(vec3(.10,.08,.24),vec3(.20,.13,.38),.5+.5*sin(a*12.566+uTime*.12));c=mix(c,vec3(.13,.24,.40),.5+.5*sin(a*18.85-uTime*.09+g*.7)*.6);c+=vec3(.42,.33,.46)*exp(-r*3.2);
for(int i=0;i<3;i++){float I=float(i),n=70.+60.*I,s=floor(a*n),f=abs(fract(a*n)-.5)*2.,h=hw(s+I*131.),z=fract(g*.42-uW.w*uTime*(.10+.07*h)+h*7.3);
c+=mix(vec3(.75,.85,1.),mix(vec3(1.,.78,.86),vec3(.72,1.,.92),hw(s+7.)),.6)*step(.62,hw(s*1.7+I))*smoothstep(0.,.3,z)*smoothstep(.95,.35,z)*smoothstep(.75,.0,f)*smoothstep(.05,.6,r)*.3;}
return c;}
float tiefe(vec2 u){float d=texture(uD,min(u,uM)).r;return d>.99999?9e3:uZ.y/(d*2.-1.+uZ.x);}
/* An Umrissen über die Nachbarn mitteln: Die Farbe ist dort kantengeglättet, die Verdeckung muss es auch sein, sonst krabbeln die Kanten */
float schatten(float z){float a=verdeckt(z);vec2 e=1./vec2(textureSize(uD,0));vec4 n=vec4(tiefe(uv+vec2(e.x,0.)),tiefe(uv-vec2(e.x,0.)),tiefe(uv+vec2(0.,e.y)),tiefe(uv-vec2(0.,e.y)));vec4 k=abs(n-z);
if(max(max(k.x,k.y),max(k.z,k.w))>z*.02){float m=(verdeckt(n.x)+verdeckt(n.y)+verdeckt(n.z)+verdeckt(n.w))*.25;a=max((a+2.*m)/3.,m-.05);}return a;}
/* Vier Teilpunkte je Bildpunkt lassen an starken Kanten noch Stufen stehen, weil Helles beim Mitteln überwiegt. Hier wird entlang der Kante in Sehhelligkeit nachgeglättet. */
vec3 seh(vec2 u){return sqrt(max(texture(uT,clamp(u,vec2(0.),uM)).rgb,0.));}
vec3 kante(float z){vec2 e=1./vec2(textureSize(uT,0));const vec3 L=vec3(.3,.59,.11);vec3 m=seh(uv);float M=dot(m,L),a=dot(seh(uv+vec2(-e.x,-e.y)),L),b=dot(seh(uv+vec2(e.x,-e.y)),L),c=dot(seh(uv+vec2(-e.x,e.y)),L),d=dot(seh(uv+e),L);
float lo=min(M,min(min(a,b),min(c,d))),hi=max(M,max(max(a,b),max(c,d)));if(hi-lo<max(.035,hi*.09)*(1.+3.*smoothstep(6.,22.,z)))return m;
vec2 k=vec2((c+d)-(a+b),(a+c)-(b+d));k*=1./(min(abs(k.x),abs(k.y))+max((a+b+c+d)*.03,.008));k=clamp(k,-6.,6.)*e;
vec3 A=.5*(seh(uv-k/6.)+seh(uv+k/6.)),B=A*.5+.25*(seh(uv-k*.5)+seh(uv+k*.5));float l=dot(B,L);return l<lo||l>hi?A:B;}
vec3 tm(vec3 x){x*=.62;return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec2 bi=uv/uK;float z=tiefe(uv);vec3 c=kante(z);c=dec(c*c);float a=uAoK>0.?mix(1.,schatten(z),uAoK):1.;c*=mix(vec3(.24,.21,.33),vec3(1.),a);c+=texture(uB,uv).rgb*.15;c=tm(c);c=pow(c,vec3(1./2.2));float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,1.12);if(uW.z>0.)c=mix(c,flug(bi),uW.z*smoothstep(12.,40.,z));vec2 q=bi-.5;c*=1.-dot(q,q)*.42;c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.23)))*43758.)-.5)/255.;o=vec4(c,1.);}`);
  }

  /* ---------- Netze ---------- */
  objLayout() { const gl = this.gl; for (const [i, n, t, nm, o] of [[0, 3, gl.FLOAT, false, 0], [1, 3, gl.BYTE, true, 12], [2, 4, gl.UNSIGNED_BYTE, true, 16], [3, 4, gl.UNSIGNED_BYTE, false, 20]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, t, nm, 24, o); } }
  dynamicMesh() { const gl = this.gl, o = { vao: gl.createVertexArray(), buf: gl.createBuffer(), count: 0 }; gl.bindVertexArray(o.vao); gl.bindBuffer(gl.ARRAY_BUFFER, o.buf); this.objLayout(); gl.bindVertexArray(null); return o; }
  upload(o, mesh) { const gl = this.gl, k = mesh.pack(); gl.bindBuffer(gl.ARRAY_BUFFER, o.buf); gl.bufferData(gl.ARRAY_BUFFER, k.buf, gl.STATIC_DRAW); o.count = k.count; }
  setCell(c, b) { const o = this.cellMesh[c] || (this.cellMesh[c] = this.neueZelle()); this.fuelleZelle(o, b); this.fern.alter = 1e9; }
  neueZelle() { return { solid: { count: 0 }, glass: { count: 0 }, pop: [0, 0], x: 0, y: 0, z: 0, r: 0 }; }
  fuelleZelle(o, b) { for (const k of ['solid', 'glass']) if (o[k].count || b[k].v.length) { if (!o[k].vao) o[k] = this.dynamicMesh(); this.upload(o[k], b[k]); } this.huelle(o, b); }
  /** Kugel um alles, was auf der Zelle steht: für den Ausschluss von Unsichtbarem */
  huelle(o, b) {
    let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
    for (const v of [b.solid.v, b.glass.v]) for (let i = 0; i < v.length; i += 13) { const x = v[i], y = v[i + 1], z = v[i + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; }
    o.x = (x0 + x1) / 2; o.y = (y0 + y1) / 2; o.z = (z0 + z1) / 2; o.r = Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2 + .05;
  }
  buildNoise() {
    const gl = this.gl, n = 64, a = new Uint8Array(n ** 3); let s = 9; for (let i = 0; i < a.length; i++) { s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d) + 0x6D2B79F5 | 0; let q = Math.imul(s ^ s >>> 12, 0x297a2d39); a[i] = (q ^ q >>> 15) >>> 24; }
    this.noise = gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D, this.noise); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage3D(gl.TEXTURE_3D, 0, gl.R8, n, n, n, 0, gl.RED, gl.UNSIGNED_BYTE, a); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_3D, k, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, k, gl.REPEAT);
  }
  buildProps() {
    const gl = this.gl, netz = f => {
      const m = new Mesh(); f(m); const o = this.dynamicMesh(); this.upload(o, m); o.mass = this.mass(m.v); o.ibuf = gl.createBuffer(); o.n = 0; o.cap = 0; gl.bindVertexArray(o.vao); gl.bindBuffer(gl.ARRAY_BUFFER, o.ibuf);
      for (let i = 0; i < 5; i++) { gl.enableVertexAttribArray(4 + i); gl.vertexAttribPointer(4 + i, 3, gl.FLOAT, false, 92, i * 12); gl.vertexAttribDivisor(4 + i, 1); }
      for (const i of [9, 10]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 92, 60 + (i - 9) * 16); gl.vertexAttribDivisor(i, 1); } gl.bindVertexArray(null); return o;
    };
    const glied = o => { o.gbuf = gl.createBuffer(); o.gcap = o.gneu = 0; o.glieder = new Float32Array(640); gl.bindVertexArray(o.vao); gl.bindBuffer(gl.ARRAY_BUFFER, o.gbuf); for (let i = 0; i < 4; i++) { gl.enableVertexAttribArray(11 + i); gl.vertexAttribPointer(11 + i, 4, gl.FLOAT, false, 64, i * 16); gl.vertexAttribDivisor(11 + i, 1); } gl.bindVertexArray(null); };
    let nr = 0; for (const n of SM.PROP_NAMES) { const o = this.inst[n] = netz(SM.FEIN[n] || SM.props[n]); o.nr = nr++; o.gesetzt = -9; if (SM.NAH?.[n]) o.nah = netz(SM.NAH[n]); if (n === 'mossling') glied(o); }
    this.laune = { nebel: 0, polar: 0, sterne: 1, rot: 0, saum: 0 }; this.lat = new Float32Array(20); this.latF = new Float32Array(15); this.nLat = 0; this.naechste = []; this.glut = []; this.glutFeld = new Float32Array(600); this.blass = new Map(); this.wandel = new Map(); this.bildNr = 0; this.schein = []; this.fort = new Float32Array(96); this.nFort = 0; this.blassBuf = gl.createBuffer(); this.blassFeld = new Float32Array(230);
  }
  /** Umriss eines Netzes als aufrechtes Ellipsoid: [Mitte über dem Fuß, halbe Höhe, Halbmesser] */
  mass(v) { let u = 1e9, o = -1e9, r = 0; for (let i = 0; i < v.length; i += 13) { const y = v[i + 1]; if (y < u) u = y; if (y > o) o = y; r = Math.max(r, v[i] ** 2 + v[i + 2] ** 2); } return v.length ? [(u + o) / 2, (o - u) / 2, Math.sqrt(r)] : [0, 0, 0]; }
  /** Teilt Bäume und Steine nach Abstand zur Kamera in feine und sparsame Fassung. Neu geteilt wird nur, wenn sich die Umgebung ändert oder die Kamera ein Stück weiter ist.
      Beim Wechsel blendet erst die neue Fassung über die alte ein, dann die alte aus: So ändert sich kein Umriss auf einen Schlag. */
  teileNah(eye, dt) {
    const Z = 23, fern = this.spar > 1, O = this.nahOrt, d2 = O ? (eye[0] - O[0]) ** 2 + (eye[1] - O[1]) ** 2 + (eye[2] - O[2]) ** 2 : 9, weit = d2 > .06 || this.nahFern !== fern, sprung = d2 > 1 || dt > .3, H = this.wandel; if (weit) { this.nahOrt = [...eye]; this.nahFern = fern; }
    if (sprung) H.clear(); for (const [k, q] of H) if ((q.t += dt * 3) >= 2) H.delete(k);
    /* Horizont: Was der Mond verdeckt, wird gar nicht erst zur Grafikkarte geschickt. Die Zugabe im Winkel reicht, bis neu ausgewählt wird. */
    const P = this.sichtOrt, le = V.len(eye), Rm = this.planet.R - .6, aE = Math.acos(Math.min(1, Rm / le)), neuSicht = !P || (eye[0] - P[0]) ** 2 + (eye[1] - P[1]) ** 2 + (eye[2] - P[2]) ** 2 > (.03 * le) ** 2; if (neuSicht) this.sichtOrt = [...eye]; this.bildNr++;
    const da = (a, k, h) => { const x = a[k], y = a[k + 1], z = a[k + 2], r = Math.sqrt(x * x + y * y + z * z) || 1, w = aE + Math.acos(Math.min(1, Rm / (r + h * a[k + 9]))) + .07; return w > 3.1 || x * eye[0] + y * eye[1] + z * eye[2] > Math.cos(w) * r * le ? 1 : 0; };
    for (const n of SM.PROP_NAMES) {
      const o = this.inst[n], h = o.mass[0] + o.mass[1] + .1, neu = o.frisch; if (o.nah || o.gbuf) continue; /* Mooslinge haben je Figur noch Glieder, die bleiben beisammen */
      if (neu) { o.frisch = false; const oft = this.bildNr - o.gesetzt < 3; o.gesetzt = this.bildNr; o.alle = null; if (oft && o.n > 3) { /* Bewegtes kommt in jedem Bild neu: an Ort und Stelle aussieben */ const a = o.feld; let m = 0; for (let i = 0; i < o.n; i++) if (da(a, i * Z, h)) { if (m < i) a.copyWithin(m * Z, i * Z, i * Z + Z); m++; } o.n = m; o.neu = m * Z; } continue; }
      if (!o.alle) { if (o.n < 6 || this.bildNr - o.gesetzt < 20) continue; o.alle = o.feld.slice(0, o.n * Z); o.zahl = o.n; o.sicht = new Uint8Array(o.zahl).fill(1); } else if (!neuSicht) continue;
      const a = o.alle, W = o.sicht; let anders = false, m = 0; for (let i = 0; i < o.zahl; i++) { const w = da(a, i * Z, h); if (w !== W[i]) { W[i] = w; anders = true; } } if (!anders) continue;
      for (let i = 0; i < o.zahl; i++) if (W[i]) { for (let j = i * Z, e = j + Z, q = m * Z; j < e;) o.feld[q++] = a[j++]; m++; } o.n = m; o.neu = m * Z;
    }
    for (const n in SM.NAH) {
      const o = this.inst[n]; if (!o) continue; let anders = o.frisch; const neu = o.frisch; if (neu) { o.frisch = false; for (const [k, q] of H) if (q.o === o) H.delete(k); const alt = o.alle; o.alle = o.feld; o.zahl = o.n; o.feld = alt && alt.length >= o.alle.length ? alt : new Float32Array(o.alle.length); o.nah.feld = new Float32Array(o.alle.length); o.wahl = new Uint8Array(o.zahl); o.sicht = new Uint8Array(o.zahl).fill(1); }
      const a = o.alle, W = o.wahl, S = o.sicht, c = o.zahl, h = o.mass[0] + o.mass[1] + .1; if (!c && !neu) continue;
      if (neuSicht || neu) for (let i = 0; i < c; i++) { const w = da(a, i * Z, h); if (w !== S[i]) { S[i] = w; anders = true; } }
      if (weit || neu) for (let i = 0, k = 0; i < c; i++, k += Z) {
        const d = (a[k] - eye[0]) ** 2 + (a[k + 1] - eye[1]) ** 2 + (a[k + 2] - eye[2]) ** 2, w = !fern && d < (W[i] ? 34 : 30) ? 1 : 0; if (w === W[i]) continue;
        if (neu || sprung || !S[i] || H.size > 13) { W[i] = w; anders = true; } else { const s = o.nr * 65536 + i; if (!H.has(s)) H.set(s, { o, i, w, t: 0 }); }
      }
      for (const q of H.values()) if (q.o === o && q.t >= 1 && W[q.i] !== q.w && !q.um) { W[q.i] = q.w; q.um = anders = true; }
      if (!anders) continue; let f = 0, m = 0; for (let i = 0; i < c; i++) { if (!S[i]) continue; const s = a.subarray(i * Z, i * Z + Z); if (W[i]) o.nah.feld.set(s, Z * m++); else o.feld.set(s, Z * f++); }
      o.n = f; o.neu = f * Z; o.nah.n = m; o.nah.neu = m * Z;
    }
  }
  /** Was zwischen Kamera und begleiteter Figur steht oder die Kamera umhüllt, wird als ganzes Stück durchsichtig, weich über Abstand und Zeit.
      Sammelt in this.schein, was malBlass zeichnet, und in this.fort, was dafür im Hauptbild fehlt. */
  loese(s, dt) {
    const B = this.blass, L = this.schein, F = this.fort, e = s.eye, g = s.figur, sprung = dt > .3 || !this.loesOrt || V.dist(e, this.loesOrt) > .8; this.loesOrt = [...e]; L.length = 0; for (const q of B.values()) q.z = 1;
    if (g && g[3] > 0 && !this.room.count) {
      const D = V.sub(g, e), l = V.len(D) || 1, bis = Math.max(.02, l - .16) / l, [x, y, z] = D;
      for (const n of SM.PROP_NAMES) {
        const o = this.inst[n], c = o.alle ? o.zahl : o.n; if (!c || SM.DRIN.has(n) || n === 'kabine' || n === 'cloud' || n === 'aster') continue; const a = o.alle || o.feld, [my, mh, mr] = o.mass, gr = my + Math.max(mh, mr);
        for (let i = 0, k = 0; i < c; i++, k += 23) {
          const S = a[k + 9], R = gr * S + l + .3, px = e[0] - a[k], py = e[1] - a[k + 1], pz = e[2] - a[k + 2]; if (px * px + py * py + pz * pz > R * R) continue;
          /* Strecke Auge–Figur in Einheiten des Ellipsoids: unter 1 geht der Blick hindurch */
          const u = a[k + 3], v = a[k + 4], w = a[k + 5], A = 1 / (mh * S + .05), C = 1 / (mr * S + .05), h = px * u + py * v + pz * w, H = x * u + y * v + z * w, h0 = (h - my * S) * A, h1 = H * A, ax = (px - u * h) * C, ay = (py - v * h) * C, az = (pz - w * h) * C, bx = (x - u * H) * C, by = (y - v * H) * C, bz = (z - w * H) * C;
          const t = clamp(-(h0 * h1 + ax * bx + ay * by + az * bz) / (h1 * h1 + bx * bx + by * by + bz * bz + 1e-9), 0, bis), q = Math.sqrt((h0 + h1 * t) ** 2 + (ax + bx * t) ** 2 + (ay + by * t) ** 2 + (az + bz * t) ** 2); if (q > 1.35) continue;
          const key = o.nr * 65536 + i, r = B.get(key), ziel = 1 - g[3] * (1 - smooth(.9, 1.35, q)); if (r) r.z = ziel; else B.set(key, { o, i, k: 1, z: ziel });
        }
      }
    }
    for (const [key, q] of B) { const n = q.o.alle ? q.o.zahl : q.o.n; q.k = sprung ? q.z : q.k + clamp(q.z - q.k, -dt * 4, dt * 3); if (q.i >= n || q.k > .995 && q.z > .995) B.delete(key); }
    let nf = 0; for (const q of [...B.values()].sort((a, b) => a.k - b.k)) { if (nf === 24) break; const a = q.o.alle || q.o.feld, k = q.i * 23; F[nf * 4] = a[k]; F[nf * 4 + 1] = a[k + 1]; F[nf * 4 + 2] = a[k + 2]; F[nf * 4 + 3] = a[k + 9]; nf++; if (q.k > .01) L.push({ o: q.o.nah && q.o.wahl[q.i] ? q.o.nah : q.o, a, k, d: q.k }); } this.nFort = nf;
    for (const [key, q] of this.wandel) if (!B.has(key)) { const d = q.um ? 2 - q.t : q.t; if (d > .01) L.push({ o: q.w === (q.um ? 0 : 1) ? q.o.nah : q.o, a: q.o.alle, k: q.i * 23, d: Math.min(1, d) }); }
    for (const q of L) q.fern = (q.a[q.k] - e[0]) ** 2 + (q.a[q.k + 1] - e[1]) ** 2 + (q.a[q.k + 2] - e[2]) ** 2; L.sort((a, b) => b.fern - a.fern);
  }
  /** Zeichnet die durchsichtigen Stücke von hinten nach vorn: erst nur die Tiefe, dann die Farbe. So scheint nichts vom eigenen Inneren durch und es braucht kein Raster. */
  malBlass(s) {
    const gl = this.gl, L = this.schein; if (!L.length) return; const D = this.blassFeld.length < L.length * 23 ? this.blassFeld = new Float32Array(L.length * 46) : this.blassFeld; L.forEach((q, i) => { for (let j = 0; j < 23; j++) D[i * 23 + j] = q.a[q.k + j]; });
    gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, this.blassBuf); gl.bufferData(gl.ARRAY_BUFFER, D, gl.DYNAMIC_DRAW); const u = this.use('instW'); this.common(u, s); gl.depthMask(true);
    L.forEach((q, i) => {
      const o = q.o; if (!o.wvao) { const t = gl.createVertexArray(); o.wvao = t; gl.bindVertexArray(t); gl.bindBuffer(gl.ARRAY_BUFFER, o.buf); this.objLayout(); for (let j = 4; j < 11; j++) { gl.enableVertexAttribArray(j); gl.vertexAttribDivisor(j, 1); } }
      gl.bindVertexArray(o.wvao); gl.bindBuffer(gl.ARRAY_BUFFER, this.blassBuf); for (let j = 0; j < 7; j++) gl.vertexAttribPointer(4 + j, j < 5 ? 3 : 4, gl.FLOAT, false, 92, i * 92 + (j < 5 ? j * 12 : 60 + (j - 5) * 16));
      if (o.gbuf) { gl.bindBuffer(gl.ARRAY_BUFFER, o.gbuf); for (let j = 0; j < 4; j++) { gl.enableVertexAttribArray(11 + j); gl.vertexAttribPointer(11 + j, 4, gl.FLOAT, false, 64, q.k / 23 * 64 + j * 16); gl.vertexAttribDivisor(11 + j, 1); } }
      gl.uniform1f(u.uDeck, q.d); gl.colorMask(false, false, false, false); gl.depthFunc(gl.LESS); gl.drawArraysInstanced(gl.TRIANGLES, 0, o.count, 1); gl.colorMask(true, true, true, true); gl.depthFunc(gl.EQUAL); gl.drawArraysInstanced(gl.TRIANGLES, 0, o.count, 1);
    }); gl.depthFunc(gl.LESS); gl.depthMask(false);
  }
  /** rows: {p,up,f,s,birth,rnd,col,a,b}; a, b und g sind iA, iB und die Glieder des Mooslings, siehe FIGUR. static = Umgebung, dynamic = bewegte Dinge */
  setInstances(type, rows) {
    const o = this.inst[type], n = rows.length * 23; if (!o.feld || o.feld.length < n) o.feld = new Float32Array(Math.max(230, Math.ceil(n * 1.3))); const a = o.feld;
    for (let i = 0, k = 0; i < rows.length; i++, k += 23) {
      const r = rows[i], p = r.p, u = r.up, f = r.f, c = r.col || C.white, b = r.a, d = r.b; a[k] = p[0]; a[k + 1] = p[1]; a[k + 2] = p[2]; a[k + 3] = u[0]; a[k + 4] = u[1]; a[k + 5] = u[2]; a[k + 6] = f[0]; a[k + 7] = f[1]; a[k + 8] = f[2];
      a[k + 9] = r.s; a[k + 10] = r.birth ?? -99; a[k + 11] = r.rnd ?? 0; a[k + 12] = c[0]; a[k + 13] = c[1]; a[k + 14] = c[2]; if (b) { a[k + 15] = b[0]; a[k + 16] = b[1]; a[k + 17] = b[2]; a[k + 18] = b[3]; } else a[k + 15] = a[k + 16] = a[k + 17] = a[k + 18] = 0;
      if (d) { a[k + 19] = d[0]; a[k + 20] = d[1]; a[k + 21] = d[2]; a[k + 22] = d[3]; } else a[k + 19] = a[k + 20] = a[k + 21] = a[k + 22] = 0;
    }
    if (o.gbuf) { const z = rows.length * 16; if (o.glieder.length < z) o.glieder = new Float32Array(z * 2); rows.forEach((r, i) => o.glieder.set(r.g || SM.GLIEDER, i * 16)); o.gneu = z; }
    o.n = rows.length; o.neu = n; o.frisch = true;
  }
  /** Lädt geänderte Instanzen einmal je Bild hoch, in Puffer mit Reserve: Ständig neu angelegte Puffer bringen manche Grafiktreiber zum Absturz */
  ladeInstanzen(s) {
    const dt = Math.max(0, s.time - (this.blassT ?? -9)); this.blassT = s.time; this.teileNah(s.eye, dt); this.loese(s, dt); this.fahrwerk(s, this.stimmung(s, dt));
    for (const n of SM.PROP_NAMES) { const o = this.inst[n]; this.ladeInst(o); if (o.nah) this.ladeInst(o.nah); }
  }
  ladeInst(o) { const gl = this.gl, z = o.neu; if (!z) return; o.neu = 0; gl.bindBuffer(gl.ARRAY_BUFFER, o.ibuf); if (z > o.cap) { o.cap = o.feld.length; gl.bufferData(gl.ARRAY_BUFFER, o.cap * 4, gl.DYNAMIC_DRAW); } gl.bufferSubData(gl.ARRAY_BUFFER, 0, o.feld, 0, z);
    if (o.gneu) { gl.bindBuffer(gl.ARRAY_BUFFER, o.gbuf); if (o.gneu > o.gcap) { o.gcap = o.glieder.length; gl.bufferData(gl.ARRAY_BUFFER, o.gcap * 4, gl.DYNAMIC_DRAW); } gl.bufferSubData(gl.ARRAY_BUFFER, 0, o.glieder, 0, o.gneu); o.gneu = 0; } }
  spriteLayout(o) { const gl = this.gl; gl.bindVertexArray(o.vao); gl.bindBuffer(gl.ARRAY_BUFFER, o.buf); [[0, 3, 0], [1, 4, 12], [2, 3, 28]].forEach(([i, n, f]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 40, f); }); gl.bindVertexArray(null); }
  buildStars() {
    const gl = this.gl, r = rng(4), a = [], o = this.stars = { vao: gl.createVertexArray(), buf: gl.createBuffer(), n: 4200 }, M = V.norm([.4, .8, .3]);
    for (let i = 0; i < o.n; i++) { const fein = i >= 2600; let z, t, q; do { z = r() * 2 - 1; t = r() * TAU; q = Math.sqrt(1 - z * z); } while (fein && Math.exp(-((V.dot(M, [q * Math.cos(t), z, q * Math.sin(t)]) / .2) ** 2)) < r()); const b = fein ? 0 : r() ** 7, c = [[1, .85, .7], [.75, .85, 1], [1, 1, 1], [.9, .8, 1]][Math.floor(r() * 4)]; a.push(q * Math.cos(t), z, q * Math.sin(t), ...c, .3 * (fein ? .35 + r() * .8 : 1) + b * 2.2, 1.7 + b * 4.5, r(), 0); }
    this.spriteLayout(o); gl.bindBuffer(gl.ARRAY_BUFFER, o.buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(a), gl.STATIC_DRAW);
  }
  setFireflies(rows) { const gl = this.gl, o = this.sprites; o.n = rows.length / 10; gl.bindBuffer(gl.ARRAY_BUFFER, o.buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(rows), gl.DYNAMIC_DRAW); }

  setPlanet(p) {
    const gl = this.gl; this.planet = p; const t = p.theme; this.col = { dust: t.dust.flatMap(hex), moss: t.moss.flatMap(hex), water: hex(t.water), air: hex(t.air), neb: t.neb.map(hex) }; this.hoehen(); this.fern.alter = 1e9;
    { const g = [['#d9a3a0', '#f2d6b8', '#e8d2c4'], ['#5f9ea8', '#bfe3d4', '#d8e6e0'], ['#e8a56a', '#f7ddae', '#f0d9bd'], ['#7a62c9', '#e39ac8', '#d6c3f0']][p.themeId].map(hex), A = SM.BODIES.map(b => b.col.map(hex)); A[0] = [g[0], g[1]];
      this.sky = { c1: A.flatMap(q => q[0]), c2: A.flatMap(q => q[1]), art: SM.BODIES.map(b => b.kind), ring: g[2], nah: new Float32Array(9) }; }
    /* Was vorbereiten() schon angelegt hat, wird nur noch eingehängt */
    const vor = this.vor?.p === p && this.vor.water ? this.vor : null; if (vor) this.vor = null; else this.verwerfen();
    const T = vor ? null : p.vorab || p.makeTerrain(); p.vorab = null; this.stride = p.stride;
    this.wegwerfen(this); this.ground = vor ? vor.ground : this.gelaende(T, 'ground'); this.water = vor ? vor.water : this.gelaende(T, 'water'); this.cellMesh = vor ? vor.cellMesh : [];
    if (this.cellTex) gl.deleteTexture(this.cellTex); this.cellData = new Float32Array(p.N * 4); this.cellTex = this.tex(p.N, 1, gl.RGBA32F, gl.RGBA, gl.FLOAT, gl.NEAREST, this.cellData); this.bakeSky(p.seed, vor?.himmel === 6);
  }
  gelaende(T, k) {
    const gl = this.gl, idx = k === 'ground' ? T.idx : T.wet, vao = gl.createVertexArray(), vb = gl.createBuffer(), ib = gl.createBuffer();
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, T[k], gl.DYNAMIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 4; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 48, i * 12); } gl.bindVertexArray(null); return { vao, count: idx.length, bufs: [vb, ib] };
  }
  /* ---------- Nächster Mond, Stück für Stück während des Flugs ---------- */
  /** Beginnt die Vorbereitung von p; eine angefangene für einen anderen Mond wird freigegeben. */
  vorbereiten(p) { if (this.vor?.p !== p) { this.verwerfen(); this.vor = { p, ground: null, water: null, cellMesh: [] }; } }
  /** Lädt Boden oder Wasser aus p.vorab hoch, ein Netz je Aufruf; true, wenn beides liegt */
  vorGelaende() { const o = this.vor, T = o.p.vorab; if (!o.ground) o.ground = this.gelaende(T, 'ground'); else if (!o.water) o.water = this.gelaende(T, 'water'); return !!o.water; }
  vorCell(c, netz) { this.fuelleZelle(this.vor.cellMesh[c] = this.neueZelle(), netz); }
  /** Malt eine Seite des nächsten Himmels in den gerade ungenutzten Würfel; true, wenn alle sechs fertig sind */
  vorHimmel() {
    const o = this.vor, N = this.nebel, t = o.p.theme; if (o.himmel === 6) return true; if (N.seite < 6 || N.mix > 0) return false; N.alt ||= this.neuerNebel(); o.himmel ??= 0;
    this.nebelSeite(N.alt, o.himmel++, t.neb.map(hex), (o.p.seed % 97) * .37); return o.himmel === 6;
  }
  hatZelle(c) { return !!this.cellMesh[c]; }
  /** Abgebrochene Vorbereitung: alles wieder freigeben */
  verwerfen() { if (this.vor) { this.wegwerfen(this.vor); this.vor = null; } }
  /** Gibt Gelände und Zellen von o frei, verteilt über die nächsten Bilder */
  wegwerfen(o) { for (const k of ['ground', 'water']) if (o[k]) { this.muell.push([o[k].vao, ...o[k].bufs]); o[k] = null; } for (const z of o.cellMesh) if (z) for (const q of [z.solid, z.glass]) if (q.vao) this.muell.push([q.vao, q.buf]); o.cellMesh = []; }
  aufraeumen(n = 12) { const gl = this.gl; while (n-- > 0 && this.muell.length) { const [v, ...b] = this.muell.pop(); gl.deleteVertexArray(v); for (const x of b) gl.deleteBuffer(x); } }
  hoehen() { this.huegel = this.planet.cells.some(o => o.alt); }
  /** Hügel oder Wasser haben sich geändert: nur diese Dreiecke neu hochladen */
  updateTerrain(ids) {
    const gl = this.gl, t = this.planet.reshape(ids), S = this.stride; this.hoehen(); this.fern.alter = 1e9; gl.bindVertexArray(null);
    for (const k of ['ground', 'water']) { gl.bindBuffer(gl.ARRAY_BUFFER, this[k].bufs[0]); for (const i of t.list) gl.bufferSubData(gl.ARRAY_BUFFER, i * S * 4, t[k], i * S, S); }
    gl.bindVertexArray(this.water.vao); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, t.wet, gl.DYNAMIC_DRAW); this.water.count = t.wet.length; gl.bindVertexArray(null);
  }
  uploadCells() { const gl = this.gl; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.cellTex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, this.planet.N, 1, gl.RGBA, gl.FLOAT, this.cellData); }
  /** Der Nebel eines neuen Mondes entsteht Seite für Seite im Hintergrund und blendet dann über; nur der allererste sofort */
  bakeSky(seed, fertig) {
    const N = this.nebel ||= { neu: this.neuerNebel(), alt: null, fb: this.gl.createFramebuffer(), seite: 6, mix: 0 }, erst = N.seite === 6 && !N.da;
    if (!erst && N.seite === 6) [N.neu, N.alt] = [N.alt || this.neuerNebel(), N.neu]; if (fertig) { N.mix = 1; N.ab = null; return; } N.da = true; N.seite = 0; N.seed = (seed % 97) * .37; N.farben = this.col.neb; N.mix = erst ? 0 : 1; if (erst) while (N.seite < 6) this.nebelSeite(N.neu, N.seite++, N.farben, N.seed);
  }
  neuerNebel() { const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_CUBE_MAP, t); gl.texStorage2D(gl.TEXTURE_CUBE_MAP, 1, gl.RGB10_A2, 1024, 1024); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_CUBE_MAP, k, gl.LINEAR); return t; }
  nebelSeite(ziel, seite, farben, seed) {
    const gl = this.gl, N = this.nebel, u = this.use('nebula'), [f, s, t] = [[[1, 0, 0], [0, 0, -1], [0, -1, 0]], [[-1, 0, 0], [0, 0, 1], [0, -1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, 1]], [[0, -1, 0], [1, 0, 0], [0, 0, -1]], [[0, 0, 1], [1, 0, 0], [0, -1, 0]], [[0, 0, -1], [-1, 0, 0], [0, -1, 0]]][seite];
    gl.bindVertexArray(this.empty); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.bindFramebuffer(gl.FRAMEBUFFER, N.fb); gl.viewport(0, 0, 1024, 1024);
    gl.uniform3fv(u.uA, farben[0]); gl.uniform3fv(u.uB, farben[1]); gl.uniform3fv(u.uC, farben[2]); gl.uniform1f(u.uSeed, seed);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + seite, ziel, 0); gl.uniform3fv(u.uF, f); gl.uniform3fv(u.uS, s); gl.uniform3fv(u.uT, t); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  resize() {
    const gl = this.gl, d = Math.min(devicePixelRatio || 1, 2), cw = Math.max(8, Math.round(innerWidth * d)), ch = Math.max(8, Math.round(innerHeight * d)), F = this.fbo;
    this.scale = Math.min(this.scale, this.platz); this.w = Math.max(8, Math.round(cw * this.scale)); this.h = Math.max(8, Math.round(ch * this.scale)); if (F && this.cw === cw && this.ch === ch && this.platz === this.platzAlt) { this.neuAb = 0; return; }
    /* Beim Ziehen am Fensterrand streckt der Browser das alte Bild, die Puffer kommen erst, wenn die Größe einen Moment steht */
    if (F && (this.cw !== cw || this.ch !== ch)) { const t = performance.now(), wie = cw + 'x' + ch; if (this.neuWie !== wie) { this.neuWie = wie; this.neuAb = t; } if (t - this.neuAb < 140) { this.w = Math.max(8, Math.round(this.cw * this.scale)); this.h = Math.max(8, Math.round(this.ch * this.scale)); return; } }
    /* Puffer in vollen 64ern: So passt jede Stufe des Glühens genau auf die nächste. Die Auflösung ändert sich danach nur noch über den benutzten Ausschnitt; platz (Anteil der vollen Größe) stellt der Taktgeber nur in ruhigen Momenten um. */
    if (this.cw !== cw || this.ch !== ch) { this.cw = this.canvas.width = cw; this.ch = this.canvas.height = ch; } const g = this.grob = cw * ch * this.platz ** 2 > 2.4e6 ? 3 : 2, r64 = g === 3 ? 192 : 64, w = this.W = Math.ceil(cw * this.platz / r64) * r64, h = this.H = Math.ceil(ch * this.platz / r64) * r64; /* grob: Verdeckung in halber, auf sehr feinen Bildschirmen in Drittelauflösung */ this.platzAlt = this.platz;
    if (F) { F.tex.forEach(t => gl.deleteTexture(t)); F.fb.forEach(f => gl.deleteFramebuffer(f)); F.rb.forEach(r => gl.deleteRenderbuffer(r)); }
    const f = this.fbo = { tex: [], fb: [], rb: [] }, cf = this.hdr ? gl.R11F_G11F_B10F : gl.RGBA8, cg = this.hdr ? gl.RGB : gl.RGBA, ct = this.hdr ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE; /* 32 statt 64 Bit je Bildpunkt spart ein Achtel der Bildzeit */
    const target = (W, H, fmt = cf, type = ct, depth = null, form = cg, filter = gl.LINEAR) => { const t = this.tex(W, H, fmt, form, type, filter), b = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, b); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); if (depth) { gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0); f.tex.push(depth); } f.tex.push(t); f.fb.push(b); return { t, b, w: W, h: H, depth }; };
    f.main = target(w, h, cf, ct, this.tex(w, h, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.NEAREST));
    const ms = gl.createFramebuffer(), n = Math.min(4, gl.getParameter(gl.MAX_SAMPLES)); gl.bindFramebuffer(gl.FRAMEBUFFER, ms); for (const [a, fm] of [[gl.COLOR_ATTACHMENT0, cf], [gl.DEPTH_ATTACHMENT, gl.DEPTH_COMPONENT24]]) { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, fm, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, a, gl.RENDERBUFFER, r); f.rb.push(r); } f.fb.push(ms); f.ms = ms;
    const W = w / g, H = h / g; if (this.hdr) { f.z = target(W, H, gl.R32F, gl.FLOAT, null, gl.RED, gl.NEAREST); f.ao = target(W, H, gl.RG16F, gl.HALF_FLOAT, null, gl.RG, gl.NEAREST); f.ao2 = target(W, H, gl.RG16F, gl.HALF_FLOAT, null, gl.RG, gl.NEAREST); } f.weiss = this.tex(1, 1, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.NEAREST, new Uint8Array([255, 255, 255, 255])); f.tex.push(f.weiss); f.bloom = []; for (let i = 0, a = w >> 2, b = h >> 2; i < 5; i++, a >>= 1, b >>= 1) f.bloom.push(target(a, b)); /* ab Viertelgröße: der erste Schritt fasst genau 4x4 Punkte */
  }

  /** Stimmung nach Sonnenstand und, beim Begleiten, nach der Uhr der Figur: Morgendunst, Sterne, Polarlicht, nahe Laternen */
  stimmung(s, dt) {
    const T = this.laune, R = this.planet.R, le = V.len(s.eye), u = V.mul(s.eye, 1 / le), nah = 1 - smooth(R + 3, R + 9, le), hs = V.dot(u, s.sun), G = SM.game, m = G?.folge?.m, h = m?.h ?? 12, drin = !!s.lamp || this.room.count > 0, q = dt > .3 ? 1 : 1 - Math.exp(-dt * .9);
    const z = { nebel: drin || !m || m.wo === 'schiff' ? 0 : nah * smooth(5.2, 6.4, h) * smooth(9.8, 7.4, h), polar: s.warp?.k > 0 || m?.wo === 'schiff' ? 0 : nah * smooth(0, -.22, hs) * (.75 + .25 * Math.sin(s.time * .06)), sterne: mix(1, 1.25 - .8 * smooth(-.15, .3, hs), nah), rot: nah * .95 + .3, saum: smooth(R + 5, R + 12, le) * .55 };
    for (const k in z) T[k] = q === 1 ? z[k] : T[k] + (z[k] - T[k]) * q; if (T.nebel < .003) T.nebel = 0; if (T.polar < .003) T.polar = 0;
    /* Die vier nächsten Laternen; ihre Kraft läuft bis zum Abstand der fünften aus, darum springt beim Wechsel nichts. Platz fünf gehört dem Triebwerk. */
    this.nLat = 0; const L = this.lat, F = this.latF, an = drin ? 0 : 1 - smooth(-.06, .3, hs), o = this.inst.lantern, a = o.alle || o.feld, lat = (p, k, f) => { const i = this.nLat++ * 4; L[i] = p[0]; L[i + 1] = p[1]; L[i + 2] = p[2]; L[i + 3] = k; F.set(f, i / 4 * 3); };
    if (an > .02 && nah > 0) {
      const f = V.norm(V.sub(s.focus, s.eye)), c = V.mad(s.eye, f, 1.8), N = this.naechste; N.length = 0; for (let i = 0; i < (o.alle ? o.zahl : o.n); i++) { const k = i * 23, d = (a[k] - c[0]) ** 2 + (a[k + 1] - c[1]) ** 2 + (a[k + 2] - c[2]) ** 2; if (d < 64) N.push([d, k]); }
      N.sort((x, y) => x[0] - y[0]); const weit = N.length > 4 ? Math.sqrt(N[4][0]) : 8; for (let i = 0; i < Math.min(4, N.length); i++) { const [d, k] = N[i], y = .655 * a[k + 9]; lat([a[k] + a[k + 3] * y, a[k + 1] + a[k + 4] * y, a[k + 2] + a[k + 5] * y], an * nah * smooth(weit, weit * .7, Math.sqrt(d)), [2.1, 1.15, .5]); }
    }
    return lat;
  }
  /** Fähren: Glut hinter den Düsen und Staub beim Aufsetzen und Abheben. Alles folgt allein aus Zeit und Lage, es gibt nichts zu merken. */
  fahrwerk(s, lat) {
    const L = SM.game?.life, D = this.glut; D.length = 0; if (!L?.ships || this.room.count) return; const e = s.eye, zu = (p, r, c, a, art, w) => D.push([p[0], p[1], p[2], r, c[0], c[1], c[2], a, art, w, (p[0] - e[0]) ** 2 + (p[1] - e[1]) ** 2 + (p[2] - e[2]) ** 2]), staub = this.col.dust.slice(3).map(x => x ** 2.2);
    for (const S of L.ships) {
      const q = S.pose, t = S.t; if (!q || t < 0 && !S.fern || V.dist(q.p, e) > 40) continue; const gross = SM.gross(S), k = (gross ? 1 : 1.15) * (S.zeig ?? 1), x = q.x, X = V.cross(q.up, q.f);
      /* Schub: kräftig beim Steigen und Bremsen, am Boden aus */
      const an = t < 8 ? smooth(8, 7.2, t) * mix(1, .55, smooth(3, -4, t)) : t < 16.4 ? 0 : smooth(16.4, 17.6, t) * mix(1, .6, smooth(26, 32, t)), w = .88 + .12 * Math.sin(s.time * 31 + S.h.c) * Math.sin(s.time * 19), kraft = an * w;
      if (kraft > .01) {
        if (S !== L.kabine) for (const [dx, dy, dz, r] of gross ? [[-.165, .47, -.64, 1], [.165, .47, -.64, 1]] : [[0, .3, -.5, .85], [-.47, .3, -.29, .5], [.47, .3, -.29, .5]]) for (let i = 0; i < 7; i++) {
          const v = i / 6, /* von hinten gesehen liegen alle Scheiben übereinander */ blick = V.norm(V.sub(e, q.p)), laengs = Math.abs(V.dot(blick, q.f)), z = dz - v * .62 * r * (.6 + .4 * w), p = V.add(V.mad(q.p, q.up, dy * k), V.add(V.mul(X, dx * k), V.mul(q.f, z * k))); zu(p, k * r * mix(.135, .05, v), [mix(.35, .4, v), mix(.95, .35, v), mix(1.2, 1.3, v)], kraft * (1 - v * .85) * mix(.75, .16, laengs ** 3), 0, 0);
        }
        if (this.nLat < 5 && V.dist(q.p, e) < 9) lat(V.add(V.mad(q.p, q.up, .4 * k), V.mul(q.f, -.95 * k)), kraft * (1 - .6 * weitTag(this.planet, q.p, s.sun)), [.45, .95, 1.25]);
      }
      /* Staubring */
      for (const [t0, von] of [[6.1, 0], [16.9, 50]]) if (t > t0 && t < t0 + 4) for (let i = 0; i < 30; i++) {
        const u = (t - t0 - hash(i, von, 1) * 2) / (1.1 + hash(i, von, 2) * .8); if (u <= 0 || u >= 1) continue; const a = i * 2.4 + hash(i, 4), r = .32 + (1 - (1 - u) ** 2) * (.55 + .5 * hash(i, von, 5)), p = V.add(V.mad(S.h.mitte, S.h.up, .1 + .22 * u * hash(i, 6)), V.add(V.mul(S.h.bug, Math.cos(a) * r), V.mul(V.cross(S.h.up, S.h.bug), Math.sin(a) * r)));
        const hell = .22 + .95 * smooth(-.16, .25, V.dot(V.norm(p), s.sun)); zu(p, .13 + .3 * u, staub.map((c, j) => mix(c, [1.25, 1.12, .98][j], .75) * hell), .9 * smooth(0, .12, u) * (1 - u) ** 1.2, 1, hash(i, 7));
      }
    }
    D.sort((a, b) => b[10] - a[10]);
  }
  malSchein(s) {
    const gl = this.gl, D = this.glut, K = this.inst.lantern; let u;
    if (K.n && this.kegelAn) { if (!K.kvao) { K.kvao = gl.createVertexArray(); gl.bindVertexArray(K.kvao); gl.bindBuffer(gl.ARRAY_BUFFER, K.ibuf); for (let i = 0; i < 4; i++) { gl.enableVertexAttribArray(4 + i); gl.vertexAttribPointer(4 + i, 3, gl.FLOAT, false, 92, i * 12); gl.vertexAttribDivisor(4 + i, 1); } } u = this.use('kegel'); this.common(u, s); gl.blendFunc(gl.ONE, gl.ONE); gl.bindVertexArray(K.kvao); gl.drawArraysInstanced(gl.TRIANGLES, 0, 108, K.n); }
    if (!D.length) return; const n = D.length, a = this.glutFeld.length < n * 10 ? this.glutFeld = new Float32Array(n * 20) : this.glutFeld; for (let i = 0; i < n; i++) for (let j = 0; j < 10; j++) a[i * 10 + j] = D[i][j];
    if (!this.glutVao) { this.glutVao = gl.createVertexArray(); this.glutBuf = gl.createBuffer(); gl.bindVertexArray(this.glutVao); gl.bindBuffer(gl.ARRAY_BUFFER, this.glutBuf); for (const [i, m, o] of [[0, 4, 0], [1, 4, 16], [2, 2, 32]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, m, gl.FLOAT, false, 40, o); gl.vertexAttribDivisor(i, 1); } }
    gl.bindVertexArray(this.glutVao); gl.bindBuffer(gl.ARRAY_BUFFER, this.glutBuf); gl.bufferData(gl.ARRAY_BUFFER, a, gl.DYNAMIC_DRAW); u = this.use('schein'); this.common(u, s); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, n);
  }
  /** Alle halbe Minute vielleicht eine Sternschnuppe, irgendwo im oberen Blickfeld */
  schnuppe(u, s) {
    const gl = this.gl, i = Math.floor(s.time / 27), t = s.time - i * 27 - 4 - hash(i, 3) * 18, d = .9, K = this.flitz ||= {}; if (t < 0 || t > d || s.warp?.k > 0 || hash(i, 5) < .35) { gl.uniform4f(u.uSn, 0, 0, 0, 0); K.i = -1; return; }
    if (K.i !== i) { K.i = i; const m = s.vp, U = V.norm([m[1], m[5], m[9]]), W = V.norm([m[0], m[4], m[8]]), f = V.norm(V.sub(s.focus, s.eye)), w = hash(i, 7) * 2 - 1; K.a = V.norm(V.add(f, V.add(V.mul(U, .16 + .1 * hash(i, 8)), V.mul(W, w * .25)))); K.z = V.tangent(V.add(V.mul(W, w > 0 ? -1 : 1), V.mul(U, -.25 - .4 * hash(i, 9))), K.a); }
    const p = V.norm(V.mad(K.a, K.z, t * .42)); gl.uniform4f(u.uSn, p[0], p[1], p[2], 1.6 * smooth(0, .15, t) * smooth(d, d * .55, t)); gl.uniform3fv(u.uSz, V.tangent(K.z, p));
  }
  /** Richtung und Größe der Planeten am Himmel */
  heaven(u, s) { this.gl.uniform4fv(u.uB, s.bodies); }
  bind(unit, tex, loc, target) { const gl = this.gl; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(target || gl.TEXTURE_2D, tex); gl.uniform1i(loc, unit); }
  common(u, s) {
    const gl = this.gl; gl.uniformMatrix4fv(u.uVP, false, s.vp); if (u.uSun) gl.uniform3fv(u.uSun, s.sun); if (u.uEye) gl.uniform3fv(u.uEye, s.eye); if (u.uAir) gl.uniform3fv(u.uAir, this.col.air); if (u.uTime) gl.uniform1f(u.uTime, s.time); if (u.uR) gl.uniform1f(u.uR, this.planet.R); if (u.uR0) gl.uniform1f(u.uR0, this.planet.R);
    if (u.uLVP) { gl.uniformMatrix4fv(u.uLVP, false, this.nah.vp); this.bind(1, this.nah.t, u.uShadow); gl.uniformMatrix4fv(u.uLVF, false, this.fern.vp); this.bind(2, this.fern.t, u.uShadowF); gl.uniform3f(u.uTexel, this.nah.px, this.fern.an ? this.fern.px : 0, this.nah.S); gl.uniform1f(u.uDunst, s.dunst || 0); gl.uniform1f(u.uNebel, this.laune.nebel); gl.uniform1i(u.uLn, this.nLat); if (this.nLat) { gl.uniform4fv(u.uLat, this.lat); gl.uniform3fv(u.uLf, this.latF); } } if (u.uNz) this.bind(3, this.noise, u.uNz, gl.TEXTURE_3D); if (u.uAlpha) gl.uniform1f(u.uAlpha, .5); if (u.uLamp) gl.uniform4fv(u.uLamp, s.lamp || this.dunkel); if (u.uCells) this.bind(0, this.cellTex, u.uCells);
  }
  /** Innenraum statt Hauszelle zeigen: die Zelle c verschwindet, solange der Raum offen ist */
  showRoom(raum, c) { if (raum) this.upload(this.room, raum.mesh); else this.room.count = 0; this.hidden = raum ? c : -1; }
  drawRoom(u) { const gl = this.gl; if (!this.room.count) return; gl.uniform3fv(u.uDir, this.planet.cells[this.hidden].dir); gl.uniform2f(u.uPop, 0, 0); gl.bindVertexArray(this.room.vao); gl.drawArrays(gl.TRIANGLES, 0, this.room.count); }
  /** Merkt sich je Zelle, ob sie zu sehen ist: außerhalb des Blickfelds oder ganz hinter dem Mond wird nichts gezeichnet */
  sichtbar(s) {
    const m = s.vp, E = this.planes; for (let i = 0; i < 5; i++) { const k = i >> 1, v = i & 1 ? -1 : 1, a = m[3] + v * m[k], b = m[7] + v * m[4 + k], c = m[11] + v * m[8 + k], d = m[15] + v * m[12 + k], l = 1 / Math.hypot(a, b, c); E[i * 4] = a * l; E[i * 4 + 1] = b * l; E[i * 4 + 2] = c * l; E[i * 4 + 3] = d * l; }
    const [ex, ey, ez] = s.eye, le = Math.hypot(ex, ey, ez), Rp = this.planet.R - .6;
    for (const o of this.cellMesh) {
      if (!o) continue; const r = o.r + Math.abs(o.pop[1]) * o.r * .5; let da = true; for (let i = 0; i < 20 && da; i += 4) da = E[i] * o.x + E[i + 1] * o.y + E[i + 2] * o.z + E[i + 3] > -r;
      if (da && le > Rp && r < Rp) { /* Kugel um die Zelle im Schatten des Mondes, von der Kamera aus */
        const q = Rp - r, h = (ex * o.x + ey * o.y + ez * o.z) / le; if (h + r < Rp * Rp / le) { const dx = o.x - ex, dy = o.y - ey, dz = o.z - ez, l = dx * dx + dy * dy + dz * dz, w = -(dx * ex + dy * ey + dz * ez); if (w > 0 && w * w > l * (le * le - q * q)) da = false; }
      }
      o.da = da;
    }
  }
  /** Stellt das Programm um, das der Kamera weicht */
  weiche(u, s, a, b) { this.common(u, s); this.gl.uniform2f(u.uNahe, a, b); }
  /** nah: undefined = alle Zellen, sonst nur die an der Kamera (true) oder nur die übrigen (false) */
  drawCells(u, s, key, karte, nah) {
    const gl = this.gl, cells = this.planet.cells, S = s.sun, L = karte && karte.vp, nacht = -.2 * (this.planet.R + SM.LEVELS + 3); let pop = 1;
    if (karte) this.drawRoom(u);
    for (let c = 0; c < this.cellMesh.length; c++) {
      const o = this.cellMesh[c]; if (!o || !o[key].count || c === this.hidden) continue;
      if (karte) { /* wirft nichts in den Ausschnitt oder steht ganz auf der Nachtseite */
        const r = o.r * 1.1, k = 1 + r * karte.k; if (Math.abs(L[0] * o.x + L[4] * o.y + L[8] * o.z + L[12]) > k || Math.abs(L[1] * o.x + L[5] * o.y + L[9] * o.z + L[13]) > k || S[0] * o.x + S[1] * o.y + S[2] * o.z + r < nacht) continue;
      } else if (!o.da || nah !== undefined && nah !== (Math.hypot(o.x - s.eye[0], o.y - s.eye[1], o.z - s.eye[2]) < o.r + .25)) continue;
      if (!karte) gl.uniform3fv(u.uDir, cells[c].dir); if (pop || o.pop[1]) { if (karte) gl.uniform3fv(u.uDir, cells[c].dir); gl.uniform2f(u.uPop, o.pop[0], o.pop[1]); pop = o.pop[1]; } gl.bindVertexArray(o[key].vao); gl.drawArrays(gl.TRIANGLES, 0, o[key].count);
    }
  }
  drawInst(shadow, drin) { const gl = this.gl; for (const n of SM.PROP_NAMES) { const o = this.inst[n]; if (!(o.n || o.nah?.n) || (shadow && (n === 'spark' || n === 'puff' || n === 'heart' || n === 'spray' || this.spar > 1 && SM.KLEINKRAM.has(n)))) continue; if (drin !== undefined && drin !== SM.DRIN.has(n)) continue; this.malInst(o); if (o.nah) this.malInst(o.nah); } }
  malInst(o) { if (!o.n) return; const gl = this.gl; gl.bindVertexArray(o.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, o.count, o.n); }
  /** Vollbild-Durchgang; src bestimmt, bis wohin gelesen werden darf */
  full(name, dst, src, setup) {
    const gl = this.gl, u = this.use(name), kx = this.w / this.W, ky = this.h / this.H; gl.bindFramebuffer(gl.FRAMEBUFFER, dst ? dst.b : null);
    if (dst) { const a = Math.ceil(dst.w * kx), b = Math.ceil(dst.h * ky); gl.viewport(0, 0, a, b); gl.uniform2f(u.uK, a / dst.w, b / dst.h); } else { gl.viewport(0, 0, this.cw, this.ch); gl.uniform2f(u.uK, kx, ky); }
    if (u.uM) gl.uniform2f(u.uM, (Math.ceil(src.w * kx) - .5) / src.w, (Math.ceil(src.h * ky) - .5) / src.h); setup(u); gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /** Blick der Sonne auf einen Ausschnitt. Die Achsen drehen stetig mit der Sonne, die Mitte rastet auf ganze Texel ein: So kriechen Schattenkanten nicht, wenn die Kamera wandert. */
  lichtBlick(K, foc, ext, sun) {
    const x = this.licht.x, y = this.licht.y, m = K.vp, px = K.px = 2 * ext / K.S, D = 2 * (this.planet.R + 14), fx = Math.round(V.dot(foc, x) / px) * px, fy = Math.round(V.dot(foc, y) / px) * px, fz = V.dot(foc, sun); K.k = 1 / ext;
    for (let i = 0; i < 3; i++) { m[i * 4] = x[i] / ext; m[i * 4 + 1] = y[i] / ext; m[i * 4 + 2] = -sun[i] / D; m[i * 4 + 3] = 0; } m[12] = -fx / ext; m[13] = -fy / ext; m[14] = fz / D; m[15] = 1;
  }
  zeichneSchatten(K, s) {
    const gl = this.gl, ls = this.ls; ls.vp = K.vp; ls.sun = s.sun; ls.eye = s.eye; ls.time = s.time;
    gl.bindFramebuffer(gl.FRAMEBUFFER, K.b); gl.viewport(0, 0, K.S, K.S); gl.clear(gl.DEPTH_BUFFER_BIT); let u = this.use('archS'); this.common(u, ls); this.drawCells(u, ls, 'solid', K); u = this.use('instS'); this.common(u, ls); this.drawInst(true);
    if (this.huegel) { u = this.use('groundS'); this.common(u, ls); gl.bindVertexArray(this.ground.vao); gl.drawElements(gl.TRIANGLES, this.ground.count, gl.UNSIGNED_INT, 0); }
  }
  schatten(s) {
    const gl = this.gl, P = this.planet, L = this.licht, ganz = P.R + SM.LEVELS + 2.5, want = s.dist * .62 + 5;
    { const d = V.dot(L.x, s.sun), q = V.mad(L.x, s.sun, -d); L.x = V.dot(q, q) < .01 ? V.tangent(Math.abs(s.sun[1]) > .7 ? [1, 0, 0] : [0, 1, 0], s.sun) : V.norm(q); L.y = V.cross(s.sun, L.x); }
    /* Ausschnitt in Stufen statt stufenlos, sonst flimmern die Kanten beim Zoomen */
    if (want > L.ext || want < L.ext / 1.5) L.ext = want * 1.15; const ext = Math.min(ganz, L.ext), alles = ext > P.R + 6;
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2);
    if (this.spar && this.nah.S > 2048) { this.gross = this.nah; this.nah = this.klein ||= this.schattenKarte(2048); } else if (!this.spar && this.gross) { this.nah = this.gross; this.gross = null; }
    this.lichtBlick(this.nah, alles ? [0, 0, 0] : s.focus, alles ? ganz : ext, s.sun); this.zeichneSchatten(this.nah, s);
    /* Außerhalb des nahen Ausschnitts: der ganze Mond, gröber und nur ab und zu neu. In den Weiten zwischen den Monden unnötig. */
    const F = this.fern; F.an = !alles && V.len(s.eye) < P.R + 40; if (F.an && (++F.alter > 9 || V.dot(F.sonne, s.sun) < .99999)) { F.alter = 0; F.sonne = s.sun; this.lichtBlick(F, [0, 0, 0], ganz, s.sun); this.zeichneSchatten(F, s); } if (!F.an) F.alter = 1e9;
    gl.disable(gl.POLYGON_OFFSET_FILL);
  }

  render(s) {
    const gl = this.gl, P = this.planet, N = this.nebel; if (this.verloren) return; this.aoK = clamp(this.aoK + (this.spar ? -.02 : .02)); this.resize(); this.ladeInstanzen(s); const F = this.fbo;
    this.aufraeumen(); if (N.seite < 6) { this.nebelSeite(N.neu, N.seite++, N.farben, N.seed); N.ab = null; } else if (N.mix > 0) N.mix = 1 - smooth(0, 1.6, s.time - (N.ab ??= s.time));
    this.kegelAn = V.len(s.eye) < P.R + 24; if (s.lamp && SM.game?.life?.kabine) s.lamp = [s.lamp[0], s.lamp[1], s.lamp[2], .55]; /* Kabine: warmes, weiches Licht */ s.dunst = s.lamp ? 0 : .5 * (1 - smooth(P.R + 3, P.R + 8, V.len(s.eye))); this.schatten(s); this.sichtbar(s); let u;
    /* Hauptbild */
    gl.bindFramebuffer(gl.FRAMEBUFFER, F.ms); gl.viewport(0, 0, this.w, this.h); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const weg = !this.room.count && s.figur && s.figur[3] > 0;
    u = this.use('arch'); this.common(u, s); this.drawCells(u, s, 'solid', null, weg ? false : undefined); u = this.use('inst'); this.common(u, s); gl.uniform4fv(u.uFort, this.fort); gl.uniform1i(u.uFn, this.nFort); this.drawInst(false, this.room.count ? false : undefined); gl.uniform1i(u.uFn, 0);
    if (weg) { gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); u = this.use('archW'); this.weiche(u, s, .1, .2); this.drawCells(u, s, 'solid', null, true); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); }
    u = this.use('ground'); this.common(u, s); gl.uniform3fv(u.uDust, this.col.dust); gl.uniform3fv(u.uMoss, this.col.moss); gl.uniform1f(u.uGlow, P.themeId === 3 ? 1 : .12); gl.bindVertexArray(this.ground.vao); gl.drawElements(gl.TRIANGLES, this.ground.count, gl.UNSIGNED_INT, 0);
    u = this.use('water'); this.common(u, s); gl.uniform3fv(u.uWater, this.col.water); gl.bindVertexArray(this.water.vao); gl.drawElements(gl.TRIANGLES, this.water.count, gl.UNSIGNED_INT, 0);
    /* Offener Innenraum zuletzt: Die Kamera steht immer darin, also verdeckt er alles außer dem Blick durch die Fenster. Erst Tiefe auf "fern", dann der Raum selbst; so ragt kein Gelände herein. */
    if (this.room.count) { u = this.use('arch'); this.common(u, s); gl.colorMask(false, false, false, false); gl.depthFunc(gl.ALWAYS); gl.depthRange(1, 1); this.drawRoom(u); gl.depthRange(0, 1); gl.depthFunc(gl.LESS); gl.colorMask(true, true, true, true); this.drawRoom(u); u = this.use('inst'); this.common(u, s); this.drawInst(false, true); }
    /* Himmel */
    gl.depthFunc(gl.LEQUAL); gl.depthMask(false); u = this.use('sky'); gl.uniformMatrix4fv(u.uIVP, false, s.ivp || M4.inv(s.vp)); gl.uniform3fv(u.uEye, s.eye); gl.uniform3fv(u.uSun, s.star); gl.uniform1f(u.uTime, s.time); const px = (s.fov || .56) / this.h; gl.uniform1f(u.uPx, px); this.heaven(u, s);
    { const Y = this.sky, B = s.bodies; for (let i = 0; i < 9; i++) Y.nah[i] = Math.max(.2, Math.cos(Math.asin(Math.min(1, B[i * 4 + 3] * (i ? 1 : 2.3))) + px * 2)); gl.uniform1fv(u.uNah, Y.nah); gl.uniform3fv(u.uC1, Y.c1); gl.uniform3fv(u.uC2, Y.c2); gl.uniform1iv(u.uKi, Y.art); gl.uniform3fv(u.uRing, Y.ring); } gl.uniform1f(u.uMix, N.mix); gl.uniform1f(u.uPol, this.laune.polar); gl.uniform3fv(u.uAir, this.col.air); this.bind(3, this.noise, u.uNz, gl.TEXTURE_3D); this.schnuppe(u, s); this.bind(4, N.neu, u.uCube, gl.TEXTURE_CUBE_MAP); this.bind(5, N.alt || N.neu, u.uCubeA, gl.TEXTURE_CUBE_MAP); gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthFunc(gl.LESS);
    /* Durchsichtiges */
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); u = this.use('stars'); this.common(u, s); gl.uniform1f(u.uPx, this.h / 900); this.heaven(u, s); gl.uniform3fv(u.uStar, s.star); gl.uniform1f(u.uNight, this.laune.sterne); gl.bindVertexArray(this.stars.vao); gl.drawArrays(gl.POINTS, 0, this.stars.n);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE); u = this.use('arch'); this.common(u, s); this.drawCells(u, s, 'glass');
    if (this.ghost.count && s.ghost) { gl.uniform1f(u.uAlpha, s.ghost.alpha); gl.uniform2f(u.uPop, 0, 0); gl.bindVertexArray(this.ghost.vao); gl.drawArrays(gl.TRIANGLES, 0, this.ghost.count); }
    this.malBlass(s); gl.blendFunc(gl.ONE, gl.ONE); if (this.sprites.n) { u = this.use('stars'); gl.bindVertexArray(this.sprites.vao); gl.drawArrays(gl.POINTS, 0, this.sprites.n); }
    u = this.use('air'); this.common(u, s); gl.uniform1f(u.uA, P.R * 1.2); gl.uniform1f(u.uLife, .28 + .72 * s.life); gl.uniform1f(u.uRot, this.laune.rot); gl.uniform1f(u.uSaum, this.laune.saum); gl.enable(gl.CULL_FACE); gl.cullFace(gl.FRONT); /* nur die Rückseite: Häuser verdecken den Schein */ gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 48 * 24 * 6); gl.cullFace(gl.BACK); gl.disable(gl.CULL_FACE); if (!this.room.count) this.malSchein(s); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
    /* Nachbearbeitung */
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, F.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, F.main.b); gl.blitFramebuffer(0, 0, this.w, this.h, 0, 0, this.w, this.h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.blitFramebuffer(0, 0, this.w, this.h, 0, 0, this.w, this.h, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    const zx = s.proj[10], zy = s.proj[14]; if (this.hdr && this.aoK > 0) {
      this.full('tiefe', F.z, F.main, q => { this.bind(0, F.main.depth, q.uD); gl.uniform2f(q.uZ, zx, zy); gl.uniform1i(q.uG, this.grob); });
      this.full('ao', F.ao, F.z, q => { this.bind(0, F.z.t, q.uD); gl.uniform1f(q.uAR, s.ao || .62); gl.uniform2f(q.uPS, s.proj[0] * .5, s.proj[5] * .5); gl.uniform2f(q.uPR, 1 / s.proj[0], 1 / s.proj[5]); }); this.full('blur', F.ao2, F.ao, q => { this.bind(0, F.ao.t, q.uT); gl.uniform1i(q.uSt, 1); }); this.full('blur', F.ao, F.ao2, q => { this.bind(0, F.ao2.t, q.uT); gl.uniform1i(q.uSt, 4); });
    }
    let src = F.main; F.bloom.forEach((b, i) => { this.full('down', b, src, q => { this.bind(0, src.t, q.uT); gl.uniform1f(q.uS, i ? 0 : .85); }); src = b; });
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = F.bloom.length - 1; i > 0; i--) this.full('up', F.bloom[i - 1], F.bloom[i], q => this.bind(0, F.bloom[i].t, q.uT)); gl.disable(gl.BLEND);
    this.full('final', null, F.main, q => { this.bind(0, F.main.t, q.uT); this.bind(1, F.bloom[0].t, q.uB); this.bind(2, this.hdr ? F.ao.t : F.weiss, q.uAO); gl.uniform1f(q.uAoK, this.hdr ? this.aoK : 0); const W = s.warp; this.bind(3, F.main.depth, q.uD); gl.uniform2f(q.uZ, zx, zy); gl.uniform1f(q.uTime, s.time % 1000);
      if (W && W.k > 0) { const M = s.vp, d = W.d, w = M[3] * d[0] + M[7] * d[1] + M[11] * d[2], z = Math.abs(w) < .02 ? .02 : w; gl.uniform4f(q.uW, .5 + .5 * (M[0] * d[0] + M[4] * d[1] + M[8] * d[2]) / z, .5 + .5 * (M[1] * d[0] + M[5] * d[1] + M[9] * d[2]) / z, W.k, W.ruhig ? 0 : Math.sign(z)); gl.uniform1f(q.uAsp, this.w / this.h); } else gl.uniform4f(q.uW, .5, .5, 0, 0); }); gl.bindVertexArray(null);
  }
};

/* Taktgeber: glättet die Zeitschritte und regelt Auflösung und Sparmodus nach der wirklich erreichten Bildrate.
   Leiter von voll bis sparsam: [Auflösung, Sparstufe]. Stufe 1 lässt die Umgebungsverdeckung weg und halbiert die Schattenkarte, Stufe 2 nimmt Blumen und Halmen den Schatten. */
SM.LEITER = [[1, 0], [.93, 0], [.86, 0], [.79, 0], [.72, 0], [.72, 1], [.65, 1], [.58, 1], [.58, 2], [.5, 2]];
SM.Takt = class {
  constructor(R) {
    Object.assign(this, { R, last: 0, rest: 0, p: 1 / 60, probe: [], pause: 40, warten: 6, ruhig: 0, seit: 0, teiler: 1, n: 0, halt: 0, dauer: 0, auge: null, still: 0, lange: 0, schlecht: 0, hoch: false, start: 0, von: 0 });
    /* Beginnt dort, wo dieses Gerät zuletzt gut lief; sehr große Bildschirme fangen etwas tiefer an und steigen, wenn es reicht */
    let i = 0; try { i = +localStorage.getItem('sternmoos-reisen.takt') || 0; } catch { } const px = innerWidth * innerHeight * Math.min(devicePixelRatio || 1, 2) ** 2, L = SM.LEITER; while (i < 4 && px * L[i][0] ** 2 > 6e6) i++;
    this.stufe = clamp(i, 0, L.length - 1); [R.scale, R.spar] = L[this.stufe]; if (R.spar) R.aoK = 0;
  }
  get ziel() { return SM.LEITER[this.stufe][0]; }
  /** Auf sehr schnellen Anzeigen, die das Gerät nicht schafft, lieber jedes zweite Bild gleichmäßig */
  aussetzen() { return this.teiler > 1 && ++this.n % this.teiler !== 0; }
  /** Zeitschritt in Sekunden. Zittert der Zeitstempel um den Anzeigetakt, zählt der Takt; die Abweichung geht nicht verloren, sie fließt langsam nach. */
  schritt(t) {
    const raw = this.last ? (t - this.last) / 1000 : this.p; this.last = t; if (!(raw > 0)) return 0; if (raw > .15) { /* Laden, Tabwechsel, Ruhezustand: zählt nicht */ this.pause = 40; this.probe.length = 0; this.rest = 0; return .05; }
    this.messen(raw); const T = this.p * this.teiler, k = Math.round(raw / T); if (k < 1 || Math.abs(raw - k * T) > .22 * T) { const dt = raw + this.rest; this.rest = 0; return clamp(dt, 0, .05); }
    this.rest += raw - k * T; const ab = this.rest * .1; this.rest -= ab; return clamp(k * T + ab, 0, .05);
  }
  messen(raw) {
    if (this.pause > 0) { this.pause--; return; } const P = this.probe; P.push(raw); this.summe = (P.length > 1 ? this.summe : 0) + raw; if (P.length < 60 && !(P.length >= 24 && this.summe > 1)) return;
    /* Anzeigetakt: das schnelle Fünftel der Bilder; wird er kürzer, sofort glauben, wird er länger, nur langsam */
    const a = P.sort((x, y) => x - y), n = a.length, m = a[n / 5 | 0]; let s = 0, z = 0, spaet = 0; for (const x of a) if (x > m * .8 && x < m * 1.3) { s += x; z++; }
    const q = clamp(s / z / this.teiler, 1 / 250, 1 / 30), dauer = this.summe, T0 = this.p; this.p = q < T0 * .97 ? q : mix(T0, clamp(q, 0, Math.min(T0 * 1.03, Math.max(T0, 1 / 58))), .5); if (this.halt) { this.p = this.halt; if ((this.dauer += dauer) > 300) this.halt = 0; }
    const T = this.p * this.teiler; for (const x of a) if (x > T * 1.45) spaet++; P.length = 0; this.seit += dauer; this.regeln(spaet / n, dauer / n, dauer);
  }
  /** spaet: Anteil verpasster Bilder, mittel: mittlere Bilddauer */
  regeln(spaet, mittel, dauer) {
    const schnell = this.p < 1 / 100 && this.teiler === 1, unten = schnell ? 4 : SM.LEITER.length - 1;
    if (spaet > .22) {
      this.ruhig = 0; if (this.hoch && this.seit < 12) { /* der letzte Schritt nach oben war zu viel: gleich zurück und länger warten */ this.warten = Math.min(600, this.warten * 2.5); this.hoch = false; this.stelle(this.stufe + 1); return; }
      if (++this.schlecht < 2) return; this.schlecht = 0; this.hoch = false; this.seit = 0;
      if (this.stufe < unten) { if (!this.start) { this.start = mittel; this.von = this.stufe; } this.stelle(Math.min(unten, this.stufe + (spaet > .8 ? 3 : spaet > .5 ? 2 : 1))); }
      else if (schnell) { this.teiler = 2; this.start = 0; this.stelle(Math.max(0, this.stufe - 3)); }
      /* Ganz unten und trotzdem nicht schneller: Dann liegt es nicht an der Grafikkarte, also zurück zum schönen Bild und fünf Minuten Ruhe */
      else if (this.start && mittel > this.start * .92 && !this.halt) { this.dauer = 0; this.halt = this.p = clamp(mittel / this.teiler, 1 / 250, .1); this.stelle(this.von); this.start = 0; }
      return;
    }
    this.schlecht = 0; if (spaet > .04) { this.ruhig = 0; return; } this.start = 0; this.ruhig += dauer;
    /* Zurück aus dem Sparmodus erst nach dreifacher Ruhe, denn das sieht man */
    if (this.stufe > 0 && this.ruhig > this.warten * (SM.LEITER[this.stufe - 1][1] < SM.LEITER[this.stufe][1] ? 3 : 1)) { this.ruhig = 0; this.seit = 0; this.hoch = true; this.stelle(this.stufe - 1); }
  }
  stelle(i) { this.stufe = i; this.pause = 24; this.probe.length = 0; this.R.spar = SM.LEITER[i][1]; try { localStorage.setItem('sternmoos-reisen.takt', Math.max(0, i - 1)); } catch { } }
  /** Je Bild: Auflösung gleitet zum Ziel; die Puffer selbst werden nur bei stehender Kamera und lange gleichem Ziel umgestellt */
  nachfuehren(eye) {
    const R = this.R, d = this.ziel - R.scale; if (d) R.scale = Math.abs(d) < .006 ? this.ziel : R.scale + Math.sign(d) * .006;
    this.still = this.auge && V.dist(this.auge, eye) < .0004 * V.len(eye) ? this.still + 1 : 0; this.auge = eye; const platz = this.ziel > .8 ? 1 : this.ziel > .66 ? .8 : this.ziel > .52 ? .66 : .5;
    if (platz === R.platz) this.lange = 0; else if (++this.lange > (platz > R.platz ? 20 : 600) && this.still > 15) { R.platz = platz; this.lange = 0; this.pause = 30; }
  }
};
