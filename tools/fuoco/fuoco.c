/* Simulazione di fiamme in 3D (fluido a griglia: avvezione semi-lagrangiana, spinta del calore, vorticità, proiezione
   della pressione; il combustibile brucia e diventa calore e fiamma) e resa come volume che emette luce, vista di fianco.
   Stessa fisica di base del simulatore di Blender (Mantaflow), in piccolo.
   uso: fuoco <torcia|braciere> <frame> <warm> <tw> <th> <out.raw>   (out: frame*th*tw*4 float, RGB + alpha) */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
static int NX,NY,NZ; /* z verso l'alto */
#define I(x,y,z) ((x)+NX*((y)+NY*(z)))
static float *u,*v,*w,*u0,*v0,*w0,*T,*T0,*F,*F0,*FL,*FL0,*P,*DV,*S,*S0;
static unsigned rs=12345;static float rnd(){rs=rs*1664525u+1013904223u;return (rs>>8)/16777216.f;}
static float samp(const float*a,float x,float y,float z){
 if(x<0)x=0;if(y<0)y=0;if(z<0)z=0;if(x>NX-1.001f)x=NX-1.001f;if(y>NY-1.001f)y=NY-1.001f;if(z>NZ-1.001f)z=NZ-1.001f;
 int i=(int)x,j=(int)y,k=(int)z;float fx=x-i,fy=y-j,fz=z-k;
 float c00=a[I(i,j,k)]*(1-fx)+a[I(i+1,j,k)]*fx,c10=a[I(i,j+1,k)]*(1-fx)+a[I(i+1,j+1,k)]*fx,c01=a[I(i,j,k+1)]*(1-fx)+a[I(i+1,j,k+1)]*fx,c11=a[I(i,j+1,k+1)]*(1-fx)+a[I(i+1,j+1,k+1)]*fx;
 return (c00*(1-fy)+c10*fy)*(1-fz)+(c01*(1-fy)+c11*fy)*fz;}
static void advect(float*d,const float*s,float dt){
 for(int k=0;k<NZ;k++)for(int j=0;j<NY;j++)for(int i=0;i<NX;i++){int c=I(i,j,k);d[c]=samp(s,i-dt*u0[c],j-dt*v0[c],k-dt*w0[c]);}}
static void project(){int N=NX*NY*NZ;
 for(int k=1;k<NZ-1;k++)for(int j=1;j<NY-1;j++)for(int i=1;i<NX-1;i++){int c=I(i,j,k);DV[c]=-.5f*(u[c+1]-u[c-1]+v[c+NX]-v[c-NX]+w[c+NX*NY]-w[c-NX*NY]);}
 memset(P,0,N*4);
 for(int it=0;it<50;it++)for(int k=1;k<NZ-1;k++)for(int j=1;j<NY-1;j++)for(int i=1+((j+k+it)&1);i<NX-1;i+=2){int c=I(i,j,k);
   P[c]=(DV[c]+P[c-1]+P[c+1]+P[c-NX]+P[c+NX]+P[c-NX*NY]+(k<NZ-2?P[c+NX*NY]:0))/6.f;} /* rosso-nero; in alto aperto */
 for(int k=1;k<NZ-1;k++)for(int j=1;j<NY-1;j++)for(int i=1;i<NX-1;i++){int c=I(i,j,k);u[c]-=.5f*(P[c+1]-P[c-1]);v[c]-=.5f*(P[c+NX]-P[c-NX]);w[c]-=.5f*(P[c+NX*NY]-P[c-NX*NY]);}}
static void vort(float eps,float dt){int N=NX*NY*NZ;float*ox=calloc(N,4),*oy=calloc(N,4),*oz=calloc(N,4),*om=calloc(N,4);
 for(int k=1;k<NZ-1;k++)for(int j=1;j<NY-1;j++)for(int i=1;i<NX-1;i++){int c=I(i,j,k),X=1,Y=NX,Z=NX*NY;
  ox[c]=.5f*((w[c+Y]-w[c-Y])-(v[c+Z]-v[c-Z]));oy[c]=.5f*((u[c+Z]-u[c-Z])-(w[c+X]-w[c-X]));oz[c]=.5f*((v[c+X]-v[c-X])-(u[c+Y]-u[c-Y]));om[c]=sqrtf(ox[c]*ox[c]+oy[c]*oy[c]+oz[c]*oz[c]);}
 for(int k=2;k<NZ-2;k++)for(int j=2;j<NY-2;j++)for(int i=2;i<NX-2;i++){int c=I(i,j,k),X=1,Y=NX,Z=NX*NY;
  float gx=.5f*(om[c+X]-om[c-X]),gy=.5f*(om[c+Y]-om[c-Y]),gz=.5f*(om[c+Z]-om[c-Z]),l=sqrtf(gx*gx+gy*gy+gz*gz)+1e-6f;gx/=l;gy/=l;gz/=l;
  u[c]+=dt*eps*(gy*oz[c]-gz*oy[c]);v[c]+=dt*eps*(gz*ox[c]-gx*oz[c]);w[c]+=dt*eps*(gx*oy[c]-gy*ox[c]);}
 free(ox);free(oy);free(oz);free(om);}
static float ev(const char*n,float d){const char*e=getenv(n);return e?atof(e):d;}
int main(int argc,char**argv){
 int bra=!strcmp(argv[1],"braciere"),NF=atoi(argv[2]),WARM=atoi(argv[3]),TW=atoi(argv[4]),TH=atoi(argv[5]);
 if(bra){NX=NY=56;NZ=72;}else{NX=NY=40;NZ=88;}
 int N=NX*NY*NZ;float**g[]={&u,&v,&w,&u0,&v0,&w0,&T,&T0,&F,&F0,&FL,&FL0,&P,&DV,&S,&S0};for(int q=0;q<16;q++)*g[q]=calloc(N,4);
 float R=bra?NX*.3f:NX*.17f,cx=NX/2.f,cy=NY/2.f;int zh=bra?3:5;
 float *out=malloc((size_t)NF*2*TW*TH*4*4);FILE*fo=fopen(argv[6],"wb");
 float DEC=ev("DEC",bra?.80f:.84f),BUO=ev("BUO",bra?.55f:.7f),TRB=ev("TRB",bra?.5f:.22f),VRT=ev("VRT",bra?.8f:.6f);R*=ev("RAD",1);float THR=ev("THR",.5f);
 float dt=.6f;int spf=2; /* passi per fotogramma */
 /* rumore lento della sorgente: le lingue nascono in punti diversi */
 float ph[16];for(int q=0;q<16;q++)ph[q]=rnd()*6.28f;
 for(int fr=0;fr<WARM+2*NF;fr++){for(int st=0;st<spf;st++){float tt=(fr*spf+st)*.05f;
  /* sorgente: combustibile e un po' di spinta */
  for(int k=1;k<=zh;k++)for(int j=0;j<NY;j++)for(int i=0;i<NX;i++){float dx=i-cx,dy=j-cy,r=sqrtf(dx*dx+dy*dy),a=atan2f(dy,dx);
   float mod=.6f+.4f*sinf(a*3+ph[0]+tt*1.7f)*sinf(a*5+ph[1]-tt*2.3f)+.25f*sinf(a*2+ph[2]+tt*.9f);
   float rr=R*(bra?(.85f+.15f*sinf(a*4+ph[3]+tt)):1);
   if(r<rr){int c=I(i,j,k);float f=(1-r/rr);F[c]=fmaxf(F[c],(bra?.9f:1.2f)*(bra?fminf(1,f*2):f)*fmaxf(.15f,mod));w[c]=fmaxf(w[c],.35f);}}
  /* combustione: il combustibile brucia, produce calore e fiamma, poco fumo */
  for(int c=0;c<N;c++){float b=fminf(F[c],(bra?.22f:.18f)*dt);F[c]-=b;T[c]+=b*6.f;FL[c]=FL[c]*DEC+b*9.f;S[c]+=b*.3f;T[c]*=.93f;S[c]*=.985f;}
  /* spinta del calore verso l'alto */
  for(int c=0;c<N;c++)w[c]+=dt*(BUO*T[c]-.02f*S[c]);
  /* aria che si muove piano: correnti laterali che cambiano nel tempo */
  float wx=.04f*sinf(tt*.7f+ph[4])+.02f*sinf(tt*1.9f+ph[5]),wy=.04f*sinf(tt*.6f+ph[6])+.02f*sinf(tt*2.3f+ph[7]);
  for(int k=0;k<NZ;k++){float h=(float)k/NZ;for(int j=0;j<NY;j++)for(int i=0;i<NX;i++){int c=I(i,j,k);u[c]+=dt*wx*h;v[c]+=dt*wy*h;}}
  for(int k=0;k<NZ;k++)for(int j=0;j<NY;j++)for(int i=0;i<NX;i++){int c=I(i,j,k);if(T[c]<.02f)continue;float a=T[c]*TRB; /* vortici lisci che cambiano nel tempo */
   u[c]+=dt*a*sinf(j*.41f+k*.29f-tt*3.1f+ph[8])*sinf(k*.17f+tt*1.3f+ph[9]);v[c]+=dt*a*sinf(i*.37f+k*.31f-tt*2.7f+ph[10])*sinf(k*.19f-tt*1.1f+ph[11]);}
  vort(VRT,dt);
  for(int k=0;k<NZ;k++)for(int j=0;j<NY;j++)for(int i=0;i<NX;i++)if(i==0||j==0||k==0||i==NX-1||j==NY-1){int c=I(i,j,k);u[c]=v[c]=w[c]=0;}
  project();
  memcpy(u0,u,N*4);memcpy(v0,v,N*4);memcpy(w0,w,N*4);
  advect(u,u0,dt);advect(v,v0,dt);advect(w,w0,dt);
  memcpy(T0,T,N*4);advect(T,T0,dt);memcpy(F0,F,N*4);advect(F,F0,dt);memcpy(FL0,FL,N*4);advect(FL,FL0,dt);memcpy(S0,S,N*4);advect(S,S0,dt);
  for(int c=0;c<N;c++){u[c]*=.995f;v[c]*=.995f;w[c]*=.995f;}
 }
 if(fr<WARM)continue;int f=fr-WARM;float*o=out+(size_t)f*TW*TH*4;
 /* resa: raggi paralleli lungo y (vista di fianco); fiamma che emette, fumo che assorbe appena */
 for(int py=0;py<TH;py++)for(int px=0;px<TW;px++){float x=(px+.5f)/TW*(NX-1),z=(1-(py+.5f)/TH)*(NZ-1);float Lr=0,Lg=0,Lb=0,tr=1;
  for(float y=0;y<NY-1;y+=.5f){float fl=samp(FL,x,y,z),s=samp(S,x,y,z);if(fl<.002f&&s<.002f)continue;
   float th=(fl-THR*.4f)/(THR*.8f);th=th<0?0:th>1?1:th*th*(3-2*th);float e=fl*.25f*th;Lr+=tr*e;Lg+=tr*e*fminf(1,fl); /* G: quanto è calda la parte che si vede (per il colore) */
   tr*=expf(-s*.06f);}
  float*p=o+(py*TW+px)*4;p[0]=Lr;p[1]=Lg/(Lr+1e-6f);p[2]=0;p[3]=1-tr;}
 fprintf(stderr,"fotogramma %d\n",f);}
 fwrite(out,4,(size_t)NF*2*TW*TH*4,fo);fclose(fo);return 0;}
