#include <metal_stdlib>
using namespace metal;
struct Layer{float x,y,w,h,rx,ry,rz,a,kind,fx,q,r;};
struct Params{float t,mode,cx,cy,energy,zoom,flash,n;Layer layers[12];};
float box(float2 p,float2 b,float radius){
    float2 d=abs(p)-b+radius;
    return length(max(d,0.f))+min(max(d.x,d.y),0.f)-radius;
}
float2 rot(float2 v,float angle){
    return float2(v.x*cos(angle)-v.y*sin(angle),v.y*cos(angle)+v.x*sin(angle));
}
float sq(float a){return a*a;}
float bell(float x){return exp(-x*x);}
float3 studio(float2 xy,constant Params &p){
    float t=p.t;
    float2 d=(xy-float2(p.cx,p.cy))/(1030*p.zoom);
    float rad=length(d),a=atan2(d.y,d.x);
    float2 u=xy/float2(1920,1080);
    float3 col;
    if(p.mode==0){
        col=mix(float3(.816,.875,.986),float3(1,.997,.983),saturate(.6+u.x*.32-u.y*.41+.14*sin(6*u.x+t)));
        col+=float3(.02,.035,.02)*bell(rad*1.6);
    }else if(p.mode==1){
        col=mix(float3(.008,.04,.32),float3(.026,.255,1.),bell(rad*1.23));
        col+=float3(0,.15,.23)*bell((d.y+.46+.14*sin(t*.71+4*d.x))*4.3);
    }else{
        col=mix(float3(.009,.015,.066),float3(.035,.124,.395),bell(rad*1.83));
    }
    // Interference of two ink paths like a passport's guilloche. Fade lines out before aliasing.
    float fold=rad+.048*sin(5*a+.6*t+4*rad)+.033*sin(3*a-.45*t-6*rad);
    float k=fold-.55-.055*sin(a*2-1.6*t);
    float z=fold+.045*sin(10*a+9*rad-t);
    float l=pow(saturate(.5+.5*cos(438*fold-t*3)),6.f)*bell(k*5.);
    float j=pow(saturate(.5+.5*cos(362*z+t*3)),9.f)*bell((z-.57)*6.);
    float s=(l+.7*j)*smoothstep(.2,.48,rad)*(.55+.45*cos(a*3+t));
    col+=p.energy*(s+.36*bell(10*k))*(p.mode==0?float3(-.25,-.16,-.02):float3(.2,.48,.6));
    return col;
}
kernel void draw(device uchar4 *pixels [[buffer(0)]],constant Params &p [[buffer(1)]],
    array<texture2d<float>,12> images [[texture(0)]],uint2 id [[thread_position_in_grid]]){
    float2 xy=float2(id)+.5;
    float3 col=studio(xy,p);
    constexpr sampler samp(address::clamp_to_edge,filter::linear);
    for (int i=0;i<int(p.n);i++){
        Layer b=p.layers[i];
        float2 delta=xy-float2(b.x,b.y);
        float2 dim=float2(b.w,b.h);
        float2 v=rot(delta,-b.rz);
        float X=b.rx,Y=b.ry;
        // Intersect a perspective camera ray with the rotated glass and its offset chassis.
        float3 ray=float3(v/3600.,-1.);
        float3 ex=float3(cos(Y),0,-sin(Y));
        float3 ey=float3(sin(X)*sin(Y),cos(X),sin(X)*cos(Y));
        float3 n=cross(ex,ey);
        float denom=dot(ray,n);
        if(denom>=-.03)continue;
        float3 hit=float3(0,0,3600)+ray*(-3600*n.z/denom);
        float2 pos=float2(dot(hit,ex),dot(hit,ey));
        float2 uv=pos/dim+.5;
        float3 c=col;
        bool phone=b.kind==1, doc=b.kind==2, tile=b.kind==3, app=b.kind==4;
        if(phone||doc||tile||app){
            float cr=b.w*(phone?.122:doc?.023:tile?.059:.235);
            float2 h=dim*.5;
            float a=box(pos,h,cr);
            float2 par=float2(dot(ray,ex),dot(ray,ey))/denom;
            float2 edge=par*b.w*(phone?.084:doc?.006:app?.059:.012);
            float side=box(pos+edge,h,cr);
            float dist=min(min(side,a),box(pos+.5*edge,h,cr));
            if(dist>320) continue;
            float ao=box(pos+edge*.65-float2(12.,b.w*.058),h,cr);
            float shade=exp(-max(0.f,ao)/(b.w*.068))*.24+exp(-max(0.f,ao)/(b.w*.17))*.12;
            c*=1-shade*float3(.98,.86,.61);
            if(dist<1.){
                float2 normal=normalize(sign(pos)*max(abs(pos)-h+cr,float2(.001)));
                float facing=dot(normal,float2(-.76,-.65));
                float line=dot(pos/dim,float2(.43,1.))+.16*sin(.88*p.t)+Y;
                float gleam=bell((line+.25)*11.)+.7*bell((line-.34)*6.);
                float shine=.33+.18*facing+.31*cos(facing*7)+gleam*.63;
                float3 metal=phone?float3(.11,.135,.18)+shine*float3(.67,.68,.71):float3(.63,.71,.83);
                if(app)metal=float3(.05,.2,.77)+shine*.28;
                if(phone && abs(pos.x)>h.x*.92 && abs(abs(pos.y)-.39*b.h)<.004*b.w)metal*=.33;
                metal+=.39*bell((dist+1.55)/1.3);
                c=mix(c,metal,saturate(.55-dist));
                float bevel=b.w*(phone?.008:.002);
                if(a<1.){
                    float3 face=float3(.019,.025,.042)+.021*gleam;
                    face+=.22*bell((a+bevel*.56)/max(1.,.24*bevel))*(.51+gleam);
                    float pad=phone?.032*b.w:0.;
                    float glass=box(pos,h-pad,cr-pad);
                    float2 coord=pos/(dim-2*pad)+.5;
                    float3 img=images[i].sample(samp,coord).rgb;
                    if(phone){
                        float island=box(pos-float2(0,-h.y+b.w*.081),float2(.021*b.w),.021*b.w);
                        img=mix(img,float3(.022,.024,.036),saturate(.5-island));
                        if(b.fx==1){
                            float y=coord.y;
                            float bar=.27+.24*b.q;
                            float scan=bell((y-bar)*340.)+.22*bell((y-bar)*42.);
                            img=mix(img,float3(.03,.44,1),scan*smoothstep(0.f,.07f,b.q)*smoothstep(0.f,.07f,1.-b.q)*smoothstep(.15,.23,coord.x)*smoothstep(.15,.23,1-coord.x));
                        }
                        if(b.fx==2){
                            float2 q=(coord-float2(.633,.882))*float2(1.,2.167);
                            float r=length(q);
                            float ring=bell((r-.012-.20*b.q)/.005);
                            img=mix(img,float3(.82,.94,1.),saturate((ring+.42*bell(r/.039))*(1-b.q)));
                        }
                        if(b.fx==3){
                            float radius=abs(coord.y-b.q);
                            img*=1.-.33*smoothstep(.06,.12,radius)*b.r;
                        }
                    }else if(doc||tile){
                        float wave=sin(coord.x*13+coord.y*8+p.t);
                        img+=(doc?.098:.024)*bell((line-.08)*3.)*cos(float3(0,2,4)+wave+line*9.);
                        if(b.fx==4){
                            float smear=smoothstep(.0,.08,b.q-coord.x);
                            float3 blue=mix(float3(.03,.22,1),float3(.08,.51,1),coord.x);
                            img=mix(img,blue,smear);
                            float dots=length(float2(fract(coord.x*8)-.5,(coord.y-.5)*5));
                            img+=smear*.8*saturate((.09-dots)*90);
                        }
                    }
                    face=mix(face,img,saturate(.5-glass));
                    float sheen=bell((line+.37)*8.)+.22*bell((line-.2)*5.);
                    face+=sheen*(phone?.038:.098)+.024*pow(abs(sin(Y)),4.f);
                    c=mix(c,face,saturate(.5-a-bevel));
                }
            }
        }else if(all(uv>=0)&&all(uv<=1)){
            float4 tex=images[i].sample(samp,uv);
            if(b.fx==5)tex*=smoothstep(0.f,.06f,b.q-uv.x);
            c=col*(1.-tex.a)+tex.rgb;
        }
        col=mix(col,c,b.a);
    }
    float grain=fract(52.982f*fract(dot(xy+float2(13.,47.)*floor(p.t*60.),float2(.06711056,.00583715))))-.5;
    col=mix(col,float3(.965,.986,1.),p.flash)+grain*.012;
    pixels[id.y*1920+id.x]=uchar4(uchar3(saturate(col.bgr)*255.f+.5),255);
}
