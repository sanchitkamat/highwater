// All the GLSL. One shared block does sky, room reflections, fog and film tone, so everything sits in the same light.
export const COMMON = `
precision highp float; precision highp sampler2DArray;
uniform float uT, uWater, uRoomOn, uDim, uFogK, uHQ; uniform vec3 uSun, uEye; uniform sampler2D tRoom, tNoise; uniform vec4 uFit; uniform mat3 uView;
#define LIN(c) (c*c)
vec3 soft0(vec3 d){ // the painted sky without clouds, for blurry reflections
  float y=1.-max(d.y,0.), h=y*y*y, w=.5+.5*dot(normalize(d.xz+1e-4),normalize(uSun.xz)), s=max(dot(d,uSun),0.), s2=s*s, s4=s2*s2;
  return mix(vec3(.13,.19,.36),mix(vec3(.34,.29,.46),vec3(1.28,.60,.33),w*w),h)+vec3(1.5,.78,.36)*s4*s2*s*.34;
}
vec3 dusk(vec3 d){
  float y=max(d.y,0.), h=pow(1.-y,3.), w=.5+.5*dot(normalize(d.xz+1e-4),normalize(uSun.xz));
  vec3 c=mix(vec3(.13,.19,.36),mix(vec3(.34,.29,.46),vec3(1.28,.60,.33),w*w),h);
  vec2 q=d.xz/(d.y+.16); float n=texture(tNoise,q*.045+uT*.0012).r*.6+texture(tNoise,q*.13-uT*.002).g*.4, cl=smoothstep(.47,.72,n)*smoothstep(.0,.18,d.y);
  c=mix(c,mix(vec3(.20,.21,.31),vec3(1.5,.72,.45),w*w*(.45+.55*h)),cl*.75);
  float s=max(dot(d,uSun),0.); return c+vec3(1.5,.78,.36)*(pow(s,7.)*.32+pow(s,90.)*.8)+vec3(4.5,3.1,1.9)*smoothstep(.9988,.9994,s);
}
vec3 grade(vec3 c, float glow){ c=LIN(c); float l=dot(c,vec3(.3,.55,.15)); vec3 t=mix(vec3(.05,.10,.19),vec3(1.05,.66,.42),smoothstep(.0,.75,l))*(l*1.25+.045); return mix(t,c*vec3(1.,.86,.8),.42)*uDim+vec3(1.4,.7,.34)*glow; }
vec3 roomDir(vec3 d){ vec3 v=uView*d; vec2 p=v.xy/(1.+max(0.,-v.z))*.92; vec2 uv=.5+p*.5*uFit.zw; float s=max(dot(d,uSun),0.); return grade(texture(tRoom,uv).rgb,pow(s,7.)*.22+pow(s,120.)*1.1); }
vec3 env(vec3 d){ return uRoomOn>.5?mix(roomDir(d),soft0(d),.35):dusk(d); }
vec3 soft(vec3 d){ return uRoomOn>.5?mix(roomDir(d),soft0(d),.35):soft0(d); }
vec3 haze(vec3 d){ float w=.5+.5*dot(normalize(d.xz+1e-4),normalize(uSun.xz)); return mix(vec3(.27,.27,.41),vec3(1.02,.55,.36),w*w)*(uRoomOn>.5?.82:1.); }
vec3 fog(vec3 c, vec3 p){ vec3 v=p-uEye; float l=length(v), k=1.-exp(-pow(l*uFogK,1.35)); if(uEye.y<uWater) { k=1.-exp(-l*.16); return mix(c,vec3(.02,.10,.105),k); } return mix(c,haze(v/l),k); }
vec3 film(vec3 x){ x*=.92; x=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14); return pow(clamp(x,0.,1.),vec3(1./2.2)); }
float rings(vec2 p){ vec2 c=floor(p); float o=0.; for(int i=0;i<2;i++){ vec2 q=c+vec2(float(i)*.5,0.); vec2 h=fract(sin(vec2(dot(q,vec2(12.7,31.1)),dot(q,vec2(26.9,18.3))))*4375.5); float t=fract(uT*.9+h.x*7.); vec2 o2=fract(p+vec2(float(i)*.37,float(i)*.61))-.5-(h-.5)*.6; float r=length(o2); o+=sin((r-t*.34)*60.)*smoothstep(.05,.0,abs(r-t*.34))*(1.-t); } return o; }
`;
export const CITY_V = `
in vec3 aCol; in vec2 aLay;
#ifdef DETAIL
in vec3 aLit; in float aSway; out vec3 vLit;
#else
in vec2 aUv; out vec2 vUv;
#endif
uniform float uT; out vec3 vP, vN, vCol; flat out vec2 vLay;
void main(){ vec3 p=position; vP=p; vN=normal; vCol=pow(aCol,vec3(2.2)); vLay=aLay;
#ifdef DETAIL
vLit=aLit*aLit*4.; vLit+=vec3(.15,.137,.165)*exp(-vLit.g*6.); if(aSway>0.){ float g=sin(uT*1.7+p.x*.35+p.z*.3)*.5+sin(uT*3.1+p.x*.9)*.22; p.x+=g*.2*aSway; p.z+=cos(uT*1.3+p.z*.5)*.13*aSway; p.y+=abs(g)*.05*aSway; }
#else
vUv=aUv;
#endif
vP=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
export const CITY_F = `
uniform sampler2DArray tSurf; uniform sampler2D tLight; in vec3 vP, vN, vCol; flat in vec2 vLay; out vec4 o;
#ifdef DETAIL
in vec3 vLit;
#else
in vec2 vUv;
#endif
void main(){ vec3 n=normalize(vN), a=abs(n), V=normalize(uEye-vP); vec2 uv=a.y>.6?vP.xz:a.x>.6?vP.zy:vP.xy; uv.y=a.y>.6?uv.y:-uv.y; vec3 alb=vCol; float L=vLay.x;
#ifdef DETAIL
vec3 lit=vLit; if(L>9.5){ vec3 g=alb*(1.2+vLay.y/90.); o=vec4(film(fog(g,vP)),1.); return; } if(L>8.5){ vec3 r=reflect(-V,n); float f=.12+.88*pow(1.-max(dot(n,V),0.),4.); o=vec4(film(fog(mix(alb*.3*lit,soft(r),f),vP)),1.); return; }
if(L<7.5) alb*=texture(tSurf,vec3(uv/3.,L)).rgb*2.;
#else
vec3 lit=texture(tLight,vUv).rgb; lit=lit*lit*4.; lit+=vec3(.15,.137,.165)*exp(-lit.g*6.); alb*=texture(tSurf,vec3(uv/3.,L)).rgb*2.; 
if(uHQ>.5) alb*=.74+.52*texture(tNoise,uv/19.).r;
#endif
float up=smoothstep(.7,.95,n.y), above=vP.y-uWater, sun=0.; vec3 c=alb*(lit+.012);
#ifndef DETAIL
if(uHQ>.5){
if(up>.5){ float pd=smoothstep(.53,.66,texture(tNoise,vP.xz/13.).g*.65+texture(tNoise,vP.xz/3.7).r*.35), wet=.35+.65*pd, d=length(uEye-vP); vec3 rn=n; if(d<16.){ float r=rings(vP.xz*2.6)*.05*pd*(1.-d/16.); rn=normalize(n+vec3(r,0.,r*.7)); } vec3 R=reflect(-V,rn); float f=.03+.72*pow(1.-max(dot(rn,V),0.),4.5); c*=1.-.42*wet; c+=soft(R)*f*wet*clamp(dot(lit,vec3(.5)),.05,1.)*(pd*.9+.1); }
else { float g=1.-max(dot(n,V),0.), f=g*g*g*g*.16; if(f>.012) c+=soft(reflect(-V,n))*(f-.012)*clamp(dot(lit,vec3(.5)),.03,1.); }
}
#endif
float band=smoothstep(.55,.02,above); c*=1.-.45*band*step(0.,above);
if(above<0.){ float dp=-above; float ca=pow(texture(tNoise,vP.xz*.11+uT*.02).r*texture(tNoise,vP.xz*.13-uT*.017).g*2.6,3.); c=c*exp(-dp*vec3(.95,.42,.38))+vec3(.012,.052,.05)*(1.-exp(-dp*.9))+ca*vec3(.05,.1,.08)*exp(-dp*.7)*up; }
o=vec4(film(fog(c,vP)),1.); }`;
export const WATER_V = `out vec3 vP; void main(){ vP=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`;
export const WATER_F = `uniform sampler2D tWave, tFoam; uniform float uRise; in vec3 vP; out vec4 o;
void main(){ vec3 V=uEye-vP; float d=length(V); V/=d; float under=step(uEye.y,vP.y); vec2 p=vP.xz; vec3 a=texture(tWave,p*.071+uT*vec2(.018,.011)).rgb, b=texture(tWave,p.yx*.163-uT*vec2(.021,.027)).rgb, c0=texture(tWave,p*.021+uT*vec2(-.006,.008)).rgb; vec2 s=((a.xy+b.xy*.8+c0.xy*1.2)-1.5)*.95; 
if(uHQ>.5&&d<26.) s+=vec2(rings(p*1.9),rings(p.yx*1.9+4.))*.16*(1.-d/26.);
s*=1./(1.+d*.03); vec3 n=normalize(vec3(-s.x,1.,-s.y)); if(under>.5) n=-n; vec3 R=reflect(-V,n); R.y=under>.5?R.y:abs(R.y)+.01; R=normalize(R); float nv=max(dot(n,V),0.), f=.035+.965*pow(1.-nv,4.2); vec3 deep=vec3(.018,.062,.064)+vec3(.05,.045,.03)*max(uSun.y,0.); vec3 col=mix(deep,env(R)*.93,f); col+=vec3(3.2,1.75,.85)*pow(max(dot(R,uSun),0.),190.)*.9;
vec2 q=p/160.+.5; float foam=0.; if(max(abs(p.x),abs(p.y))<79.){ vec3 D=texture(tFoam,q).rgb; float lv=clamp((uWater-.5)/3.2,0.,2.), ds=lv<1.?mix(D.r,D.g,lv):mix(D.g,D.b,lv-1.); ds*=2.5; float nz=texture(tNoise,p*.23+uT*.03).r*.6+texture(tNoise,p*.61-uT*.05).g*.4, w=.5+.5*sin(uT*1.6-ds*9.+nz*5.); foam=smoothstep(.5+.14*w,.0,ds)*smoothstep(.36,.62,nz+.22*(1.-ds)); }
foam+=smoothstep(.70,.86,c0.b*.5+a.b*.5)*.22*(1.+uRise*1.6); col=mix(col,vec3(.62,.66,.66)*(uRoomOn>.5?.8:1.),clamp(foam,0.,.85)); float al=under>.5?.55:mix(.74,.985,f)+foam*.2; vec3 fg=fog(col,vP); float far=smoothstep(150.,310.,d); o=vec4(film(fg),clamp(al,0.,1.)*(1.-far*(uRoomOn>.5?1.:.0))); }`;
export const SKY_V = `out vec2 vS; void main(){ vS=position.xy; gl_Position=vec4(position.xy,.99999,1.); }`;
export const SKY_F = `uniform mat4 uInv; in vec2 vS; out vec4 o; void main(){ vec4 q=uInv*vec4(vS,1.,1.); vec3 d=normalize(q.xyz/q.w-uEye); vec3 c; if(uRoomOn>.5){ float s=max(dot(d,uSun),0.); c=grade(texture(tRoom,.5+vS*vec2(.5,.5)*uFit.xy).rgb,pow(s,8.)*.16+pow(s,150.)*.9); c=mix(c,haze(d),.62*smoothstep(.2,-.03,d.y)); } else c=mix(dusk(d),haze(d),smoothstep(.05,-.02,d.y)); if(uEye.y<uWater) c=vec3(.02,.10,.105); o=vec4(film(c),1.); }`;
export const RING_F = `in vec3 vP, vN, vCol; out vec4 o; void main(){ vec3 v=normalize(vP-uEye); vec3 c=mix(vCol,haze(v),.72+.2*smoothstep(20.,-2.,vP.y)); if(uEye.y<uWater) discard; o=vec4(film(c),uRoomOn>.5?.55:1.); }`;
export const BODY_V = `uniform float uT; in vec3 aCol; in vec2 aMat; in float aBone; uniform mat4 uB[11]; uniform float uSwing; out vec3 vP, vN, vCol, vO; flat out vec2 vM;
void main(){ mat4 m=uB[int(aBone+.5)]; vec3 q=position; if(aBone<.5&&q.y<.8){ float k=(.8-q.y)*5.; q.x*=1.+.06*k; q.z+=sin(uT*9.+q.x*8.)*.012*k*uSwing-uSwing*.03*k; } vec4 w=m*vec4(q,1.); vO=position; vP=w.xyz; vN=mat3(m)*normal; vCol=pow(aCol,vec3(2.2)); vM=aMat; gl_Position=projectionMatrix*viewMatrix*w; }`;
export const HERO_V = `in vec3 aCol; in vec2 aMat; out vec3 vP, vN, vCol, vO; flat out vec2 vM; void main(){
#ifdef USE_INSTANCING
mat4 M=modelMatrix*instanceMatrix;
#else
mat4 M=modelMatrix;
#endif
vec4 w=M*vec4(position,1.); vO=position; vP=w.xyz; vN=mat3(M)*normal; vCol=pow(aCol,vec3(2.2)); vM=aMat; gl_Position=projectionMatrix*viewMatrix*w; }`;
export const BODY_F = `uniform vec4 uProbe; uniform vec3 uFlash, uGlowC; uniform float uGone, uWarm; in vec3 vP, vN, vCol, vO; flat in vec2 vM; out vec4 o;
#ifdef PAINT
uniform vec3 uPA, uPB; uniform float uPK;
vec3 painted(vec3 b, vec3 p, float mt){ if(uPK<.5||mt>.6||dot(b,vec3(1.))<.01) return b; float s; if(uPK<1.5) s=step(.15,sin(p.z*92.+p.y*74.+sin(p.y*58.+p.z*20.)*1.3)); else if(uPK<2.5) s=step(p.y,.034+sin(p.z*62.)*.007); else if(uPK<3.5){ vec2 q=fract(vec2(p.z,p.y)*27.)-.5; float a=atan(q.y,q.x); s=step(length(q),.27+.13*cos(a*6.)); if(length(q)<.1) return vec3(.9,.55,.06); } else if(uPK<4.5) s=step(.9,fract(p.z*34.+p.y*16.))*step(.35,fract(p.y*22.+floor(p.z*34.+p.y*16.)*.37)); else s=smoothstep(-.2,.2,sin(p.z*40.)*sin(p.y*90.)); return mix(uPA,uPB,s); }
#endif
void main(){ float gone=0.; if(uGone>0.){ float n=texture(tNoise,vO.xy*1.3+vO.z).r*.75+vO.y*.14; if(n<uGone*1.15) discard; gone=smoothstep(uGone*1.15+.09,uGone*1.15,n); }
vec3 n=normalize(vN), V=normalize(uEye-vP), vC=vCol; float mt=max(vM.x,0.), gl=vM.y;
#ifdef PAINT
vC=painted(vCol,vO,mt); if(uPK>4.5&&mt<=.6){ mt=.9; gl=.75; }
#endif
float  nl=max(dot(n,uSun),0.), hem=.62+.38*n.y; vec3 amb=uProbe.rgb*hem*1.25+.06, sunc=vec3(3.5,2.02,1.05)*uProbe.a*nl; vec3 c=vC*(1.-mt*.75)*(amb+sunc+uFlash*max(.35,n.y*.5+.5)); vec3 R=reflect(-V,n), H=normalize(uSun+V); float f=mix(.04,.75,mt)+(1.-mix(.04,.75,mt))*pow(1.-max(dot(n,V),0.),5.)*gl; vec3 sp=env(R)*f*gl*gl*(.35+.9*clamp(dot(uProbe.rgb,vec3(.8)),0.,1.)); vec3 tint=mix(vec3(1.),vC*1.6+.12,mt); c+=sp*tint; c+=vec3(3.5,2.,1.)*uProbe.a*pow(max(dot(n,H),0.),mix(14.,170.,gl))*gl*mix(.1,1.6,mt)*tint*step(.001,nl); c+=pow(1.-max(dot(n,V),0.),3.)*haze(R)*.14*(.3+dot(uProbe.rgb,vec3(.6)));
if(vM.x<0.) c=vC*2.6; c+=uGlowC; if(gone>0.) c+=gone*vec3(3.6,1.5,.4);
#ifdef WORLD
float above=vP.y-uWater; if(above<0.) c=c*exp(above*vec3(.95,.42,.38))+vec3(.012,.052,.05)*(1.-exp(above*.9)); c=fog(c,vP);
#endif
o=vec4(film(c),1.); }`;
export const FX_V = `in vec4 aA, aB, aC; out vec2 vU; out vec4 vC; flat out float vK; void main(){ float k=floor(aB.w+.001), st=fract(aB.w)*20.; vec3 c=aA.xyz; vec4 v=viewMatrix*vec4(c,1.); vec2 q=position.xy; float a=aB.z; if(st>.02){ vec3 d=mat3(viewMatrix)*aB.xyz; vec3 e=v.xyz+d; vec2 t=normalize((e.xy/-min(e.z,-.02))-(v.xy/-min(v.z,-.02))+1e-6); vec2 s=vec2(-t.y,t.x); v.xyz+=d*(q.y+.5); float w=aA.w*max(1.,-v.z*.045); v.xy+=s*q.x*w; } else { float cs=cos(a), sn=sin(a); q=mat2(cs,sn,-sn,cs)*q; if(k>8.5){ v=viewMatrix*vec4(c+vec3(q.x,0.,q.y)*aA.w,1.); } else v.xy+=q*aA.w*vec2(1.,max(aB.x,.2)); v.z+=aB.y; } vU=position.xy+.5; vC=aC; vK=k; gl_Position=projectionMatrix*v; }`;
export const FX_F = `in vec2 vU; in vec4 vC; flat in float vK; out vec4 o; void main(){ vec2 p=vU*2.-1.; float r=length(p), a=0.; vec3 c=vC.rgb; if(vK<.5) a=smoothstep(1.,.0,r); else if(vK<1.5){ float t=atan(p.y,p.x), s=pow(abs(cos(t*2.5+vC.a*9.)),9.)*.75+.32; a=smoothstep(s,.0,r)*1.5+smoothstep(.35,0.,r)*2.; } else if(vK<2.5) a=smoothstep(.10,.0,abs(r-.86)); else if(vK<3.5){ float n=texture(tNoise,vU*.55+vC.rg*3.+fract(vC.b*7.)).r*.6+texture(tNoise,vU*1.3-vC.gb).g*.4; a=smoothstep(1.,.15,r+(n-.5)*.9)*.85; } else if(vK<4.5) a=(1.-abs(p.x))*smoothstep(0.,.25,vU.y); else if(vK<5.5){ a=smoothstep(1.,.75,r); c*=smoothstep(.2,.9,r)*.8+.1; } else if(vK<6.5) a=smoothstep(.55,.0,abs(p.x)*1.4+abs(p.y)*.25); else if(vK<7.5) a=smoothstep(1.,.3,r); else if(vK<8.5) a=pow(1.-abs(p.x),2.5)*smoothstep(0.,.05,vU.y)*pow(1.-vU.y,1.4); else if(vK<9.5) a=smoothstep(1.,.2,r); else a=smoothstep(.08,.0,abs(r-.9))+smoothstep(.05,0.,abs(r-.62))*.5;
a*=min(vC.a,1.); bool add=(vK<2.5)||(vK>3.5&&vK<4.5)||(vK>7.5&&vK<8.5)||vK>9.5; o=add?vec4(c*a,0.):vec4(c*a,a); }`;
export const RAIN_V = `uniform float uT; uniform vec3 uEye; in vec4 aSeed; uniform vec3 uBox; out float vA; void main(){ float sp=15.+aSeed.w*6.; vec3 w=uEye+mod(aSeed.xyz*uBox-uEye+vec3(uT*1.8,-uT*sp,uT*.9),uBox)-uBox*.5; w+=vec3(-1.8,sp,-.9)*.017*(position.y); vA=smoothstep(uBox.x*.5,2.,length(w-uEye)); vec4 v=viewMatrix*vec4(w,1.); v.x+=position.x*.0035*max(1.,-v.z*.16); gl_Position=projectionMatrix*v; }`;
export const RAIN_F = `in float vA; out vec4 o; void main(){ o=vec4(vec3(.62,.66,.74)*vA*.17,0.); }`;
