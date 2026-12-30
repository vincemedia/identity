void extended(float t){
    if(t<14){
        float u=t-10,k=enter(u/.93),g=ease((u-3.52)/.51);
        scene(0,1410,520,.68,.96);
        logo(u+.1,565-1150*g,417,.84);
        title("mobile",157-1150*g,648,828,u+.01);
        phone("home",1420+465*(1-k),754+360*(1-k)+197*g,681+u*8+280*g,6,-21+4*u,8-1.6*u);
    }else if(t<19){
        float u=t-14,turn=ease((u-2.34)/.58);
        if(u<2.66){
            scene(1,960,495,.96,.72+.18*u);
            float k=enter(u/.7);
            title("twenty",960,426,582+150*(1-k),u,1,true);
            title("words",960,764,825,u-.22,1,true);
            p.flash=turn;
        }else{
            float k=enter((u-2.66)/.71);
            scene(0,538,477,.65,1.04);
            p.flash=.48*(1-k);
            phone("backup",503-285*(1-k),840-48*u,666+24*u,4,22-3*u,-4);
            pairTitle("paper","private",1010,394,660,686,164,u-2.67);
        }
    }else if(t<21){
        float u=t-19,k=enter(u/.71);
        scene(0,1430,534,.65,1.12);
        phone("scan",1454+230*(1-k),790+87*u,745+38*u,0,-13+6*u,5-u*2);
        pairTitle("passport1","passport2",135,401,710,749,169,u);
    }else if(t<24){
        float u=t-21,k=enter(u/.7);
        scene(1,520,490,.96,.84+.086*u);
        phone(u<1.53?"chipnew":"found",517-360*(1-k),810-40*u,736-12*u,1,16-4*u,-5+u);
        pairTitle("read1","read2",1020,391,683,470,176,u);
    }else if(t<26.6){
        float u=t-24,k=enter(u/.86);
        scene(0,959,500,.82,1.19);
        if(u<.5)layer("passport",960,448,935,2,4,8+75*ease(u/.51),-6);
        else layer("issued",960,446,935+38*u,3,4,-78+86*enter((u-.5)/1.01),-6+3*u);
        title("signed",960,890,847,u-.41,1,true);
    }else if(t<30){
        float u=t-26.6,k=enter(u/.8);
        scene(0,952,540,.41,1.56);
        phone("qr",262-500*(1-k),619,405+14*u,3,14-3*u,-7+u);
        phone("ask",1658+500*(1-k),551,405+14*u,5,-12+2*u,7-u);
        title("two",960,434,796,u+.05,1,true);
        title("service",960,596,813,u-.27,1,true);
    }else if(t<60){
        float u=t-56,k=enter(u/.83);
        scene(0,1410,520,.68,1.12);
        phone("renew",1407+363*(1-k),889-37*u,772-11*u,1,-17+3*u,4-u);
        pairTitle("remind","reminders",142,398,516,758,174,u);
    }else if(t<61.55){
        float u=t-60;
        scene(2,965,550,.93,1.21-.25*u);
        title("new",960,540,1190,u,1,true);
    }else{
        bool file=t>=64;
        float u=file?t-64:t-61.55,k=enter(u/.64);
        scene(0,file?1420:515,540,.65,1);
        if(file){
            phone("move",1424+271*(1-k),766-51*u,695-25*u,2,-14+3*u,6-u);
            pairTitle("file1","file2",111,411,802,855,138,u);
        }else{
            phone("recovery",516-240*(1-k),845-67*u,768+10*u,5,14-4*u,-5+u);
            pairTitle("open1","open2",993,411,565,819,138,u);
        }
    }
}
