float sat(float x){return clamp(x,0.f,1.f);}
float ease(float x){x=sat(x);return x*x*x*(x*(x*6-15)+10);}
float enter(float x){return 1-pow(1-sat(x),4.f);}
float between(float a,float b,float t){return a+(b-a)*t;}
void scene(int mode,float x=960,float y=540,float intensity=.67,float zoom=1){
    p.mode=mode;p.cx=x;p.cy=y;p.energy=intensity;p.zoom=zoom;
}
void layer(string name,float x,float y,float w,int kind=0,float rx=0,float ry=0,float rz=0,float opacity=1,int fx=0,float q=0,float r=0){
    if(opacity<=0||w<=0)return;
    Tex tex=load(name);
    textures[int(p.n)]=tex;
    float h=w*tex.height/tex.width;
    p.layers[int(p.n++)]={x,y,w,h,rx*.01745329f,ry*.01745329f,rz*.01745329f,sat(opacity),float(kind),float(fx),q,r};
}
void title(string s,float x,float y,float width,float elapsed,float alpha=1,bool center=false){
    float k=enter(elapsed/.63f);
    layer(s,x+(center?0:width*.5),y+68*(1-k),width*(.96+.04*k),0,0,0,0,alpha*sat(elapsed*6));
}
void pairTitle(string a,string b,float x,float y,float w1,float w2,float gap,float u){
    title(a,x,y,w1,u);title(b,x,y+gap,w2,u-.13);
}
void phone(string s,float x,float y,float w,float pitch,float yaw,float twist,int fx=0,float q=0,float r=0){
    layer(s,x,y,w,1,pitch,yaw,twist,1,fx,q,r);
}
void logo(float u,float x,float y,float scale){
    float k=enter(u/.75),arrive=ease((u-.17)/.64);
    layer("icon",x-(385*arrive)*scale,y,(334-110*arrive)*scale,4,0,-55*(1-k),-12*(1-k),k);
    layer("word",x+155*scale,y,697*scale,0,0,0,0,sat((arrive-.5)*2),5,arrive*1.1);
}
void scanRequest(float u){
    scene(0,1410,520,.75,.93);
    float k=enter(u/.89),go=ease((u-2.95)/1.07);
    phone("qr",1430+465*(1-k)-470*go,610+360*(1-k)+422*go,519+u*7+765*go,7-7*go,-21+4*u,8-1.6*u,1,sat((u-.72)/2.3));
    title("live",170,270,211,u,1-go);
    title("scanThe",160-980*go,460,695,u-.08);
    title("request",160-980*go,646,697,u-.24);
}
void shared(float t){
    if(t<2){
        float u=t/2;
        scene(2);
        // Rapid macro moves across print, photo and machine-readable type.
        if(t<.75)layer("passport",1250+290*t,95+90*t,3270,2,17,-17,-10);
        else if(t<1.38)layer("passport",1550+520*(t-.75),723,2590,2,-14,23,9);
        else layer("passport",380+430*(t-1.38),1100-380*(t-1.38),2780,2,18,-9,-11);
    }else if(t<4){
        float u=t-2,k=enter(u/1.05),out=ease((u-1.25)/.76);
        scene(0,970,520,.7,1.05);
        layer("passport",960,550+(1-k)*355,between(2520,1100,k)-u*24,2,13-10*k,-24+u*15,-11+u*3,1,4,out*1.16);
        p.flash=.48*ease((u-1.78)/.22);
    }else if(t<8){
        float u=t-4,k=enter(u/.72);
        scene(1,930,540,1,1.7-.85*k+.23*u);
        layer("one",960,407,640+75*(1-k)+u*5,0,0,0,0,k);
        title("answer",960,674,1050+u*8,u-.48,1,true);
        p.flash=.37*(1-k);
    }else if(t<10){
        float u=t-8;
        scene(2,980,550,.68,1.17-.1*u);
        title("is",960,403,838,u,1,true);
        title("active",960,641,683,u-.23,1,true);
    }else if(t<14)scanRequest(t-10);
    else if(t<17){
        float u=t-14,k=enter(u/.69),z=ease((u-2.4)/.6);
        scene(1,960,470,.6,.85);
        float lock=enter((u-.39)/.73);
        title("match",960,274-360*z,983,u,1-z,true);
        layer("leftCode",507-(1-k)*665-420*z,576+65*(1-lock),796+8*u,3,6*(1-lock),30*(1-lock),-7*(1-lock));
        layer("rightCode",1413+(1-k)*665+420*z,576+65*(1-lock),796+8*u,3,6*(1-lock),-30*(1-lock),7*(1-lock));
        layer("matched",960,840+100*(1-lock),144*lock,0,0,0,0,lock*(1-z));
    }else if(t<22){
        float u=t-17,k=enter(u/.85),scroll=ease((u-1.65)/.74),fly=ease((u-4.39)/.65);
        scene(0,1408,580,.21,1.16);
        phone("ask",1408-76*(1-k),672+130*k-157*scroll-300*fly,882-48*k+26*u,0,-7+u*1.7,1.8-u*.61,3,.35+.15*scroll,.64);
        if(u<2.04){
            pairTitle("they","status",127-1150*ease((u-1.72)/.36),402,557,747,168,u);
        }else{
            float a=u-2.04;
            title("issuer",123,367,696,a);title("both",123,510,667,a-.1);title("number",123,634,784,a-.2);
        }
    }else if(t<26){
        float u=t-22,k=enter(u/1.36),zoom=ease((u-1.49)/.72);
        scene(2,990,620,.48,1.09);
        float w=1460-170*k-334*zoom;
        phone("ask",960+442*zoom,440-w*.784+60*zoom,w,-2,14-13*k,-8+8*k+4*zoom,2,u<3.19?1:sat((u-3.19)/.72));
        if(u>1.82)title("i",453,513,633,u-1.82,1,true);
        p.flash=.85*ease((u-3.79)/.21);
    }else if(t<30){
        float u=t-26,k=enter(u/1.02),out=ease((u-3.3)/.72);
        scene(1,579,552,.59,.82+.04*u);
        p.flash=.85*(1-enter(u/.32));
        phone("received",522-180*(1-k)-500*out,622+620*(1-k),605+17*u+390*out,7-2*u,29-7*u,-7+1.65*u);
        pairTitle("ok","yes",982,386,488,778,176,u-.12);
        title("no",986,726,634,u-.48);
    }else if(t<34){
        float u=t-30;
        int idx=u<1.19?0:u<2.54?1:2;
        float a=u-(idx==0?0:idx==1?1.19:2.54);
        float k=enter(a/.47);
        scene(2,1300,520,.67,1.14);
        title(idx==0?"name":idx==1?"num":"pic",106,540,idx==0?635:715,a);
        for(int i=0;i<=idx;i++){
            float v=idx==i?k:1,lag=idx-i;
            layer(i==0?"detailName":i==1?"detailNumber":"detailPhoto",1340+lag*17+880*(1-v),526+lag*36+180*(1-v),870,3,7,-17+7*a,-6+lag*8+9*(1-v),1,4,i<idx?1.2:ease((a-.6)/.59)*1.17);
        }
    }else if(t<36){
        float u=t-34,k=enter(u/.84),g=ease((u-1.35)/.7);
        scene(0,1380-420*g,540,.6,1.22-.26*k);
        for(int i=0;i<3;i++)layer("detailPhoto",1380+55*i*(1-k),530+60*i*(1-k),870-625*k,3,7,-10,-6+7*i,1-k,4,1.2);
        layer("icon",1380-420*g,540,352+90*k-112*g,4,0,-22+12*u,-6+3*u,k);
        title("stay",135-1000*g,535,835,u-.13);
    }else{
        float u=t-36;
        scene(0,960,505,.32,1.23+.065*u);
        logo(u+.19,960,455,1.07);
        float show=enter((u-1.86)/.52);title("your",960-191*show,694,529,u-.78,1,true);
        if(u>1.86){
            float a=enter((u-1.86)/.52);
            // The final line appears as a single lockup.
            layer("call",1246,694,344,0,0,0,0,a);
        }
    }
}
#include "extra.h"
void cut(float t){
    if(t>=120){
        scene(0,1430,510,.87,1.16);
        logo(2,509,423,.75);
        title("tag",129,625,757,1);
        phone("home",1449,693,562,9,-18,8);
        layer("issued",1420,551,762,3,4,-8,-7);
        return;
    }
    bool full=!getenv("SHORT");
    if(!full||t<10){shared(t);return;}
    if(t>=68){shared(t-32);return;}
    if(t>=30&&t<56){shared(t-20);return;}
    extended(t);
}
