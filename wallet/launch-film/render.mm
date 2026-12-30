#import <Foundation/Foundation.h>
#import <Metal/Metal.h>
#import <ImageIO/ImageIO.h>
#include <cmath>
#include <map>
#include <string>
#include <algorithm>
using namespace std;
using Tex=id<MTLTexture>;
static id<MTLDevice> gpu;
static map<string,Tex> images;
Tex load(const string &name) {
    if(images.count(name)) return images[name];
    NSString *path=[NSString stringWithFormat:@"work/%s.png",name.c_str()];
    auto src=CGImageSourceCreateWithURL((__bridge CFURLRef)[NSURL fileURLWithPath:path],nil);
    if(!src){fprintf(stderr,"Missing %s\n",name.c_str());exit(1);}
    auto im=CGImageSourceCreateImageAtIndex(src,0,nil);
    size_t w=CGImageGetWidth(im),h=CGImageGetHeight(im);
    auto cs=CGColorSpaceCreateDeviceRGB();
    auto ctx=CGBitmapContextCreate(NULL,w,h,8,w*4,cs,kCGImageAlphaPremultipliedLast|kCGBitmapByteOrder32Big);
    CGContextDrawImage(ctx,CGRectMake(0,0,w,h),im);
    auto desc=[MTLTextureDescriptor texture2DDescriptorWithPixelFormat:MTLPixelFormatRGBA8Unorm width:w height:h mipmapped:NO];
    Tex img=[gpu newTextureWithDescriptor:desc];
    [img replaceRegion:MTLRegionMake2D(0,0,w,h) mipmapLevel:0 withBytes:CGBitmapContextGetData(ctx) bytesPerRow:w*4];
    CGContextRelease(ctx);CGColorSpaceRelease(cs);CGImageRelease(im);CFRelease(src);
    return images[name]=img;
}
struct Layer{float x,y,w,h,rx,ry,rz,a,kind,fx,q,r;};
struct Params{float t,mode,cx,cy,energy,zoom,flash,n;Layer layers[12];} p;
static Tex textures[12];
#include "edit.h"
int main(int argc,char**argv){ @autoreleasepool {
    int start=argc>1?atoi(argv[1]):0,end=argc>2?atoi(argv[2]):2400,step=argc>3?atoi(argv[3]):1;
    gpu=MTLCreateSystemDefaultDevice();
    NSError *err=nil;
    auto lib=[gpu newLibraryWithSource:[NSString stringWithContentsOfFile:@"light.metal" encoding:NSUTF8StringEncoding error:nil] options:nil error:&err];
    if(!lib){NSLog(@"%@",err);return 1;}
    auto pipeline=[gpu newComputePipelineStateWithFunction:[lib newFunctionWithName:@"draw"] error:&err];
    if(!pipeline){NSLog(@"%@",err);return 1;}
    auto queue=[gpu newCommandQueue];
    const int size=1920*1080*4;
    id<MTLBuffer> buf[3]; id<MTLCommandBuffer> cb[3]={};
    for(int i=0;i<3;i++)buf[i]=[gpu newBufferWithLength:size options:MTLResourceStorageModeShared];
    int count=0;
    auto flush=[&](int i){[cb[i] waitUntilCompleted]; if(cb[i].error){NSLog(@"%@",cb[i].error);exit(1);} if(fwrite(buf[i].contents,1,size,stdout)!=size)exit(1);};
    for(int frame=start;frame<end;frame+=step){@autoreleasepool{
        int i=count%3;
        if(count>=3)flush(i);
        p={};p.t=frame/60.f;p.cx=960;p.cy=540;p.zoom=1;
        cut(p.t);
        cb[i]=[queue commandBuffer];
        auto enc=[cb[i] computeCommandEncoder];[enc setComputePipelineState:pipeline];
        [enc setBuffer:buf[i] offset:0 atIndex:0];[enc setBytes:&p length:sizeof(p) atIndex:1];
        for(int j=0;j<12;j++)[enc setTexture:j<p.n?textures[j]:load("icon") atIndex:j];
        [enc dispatchThreads:MTLSizeMake(1920,1080,1) threadsPerThreadgroup:MTLSizeMake(16,16,1)];
        [enc endEncoding];[cb[i] commit]; count++;
    }}
    for(int i=max(0,count-3);i<count;i++)flush(i%3);
    return 0;
}}
