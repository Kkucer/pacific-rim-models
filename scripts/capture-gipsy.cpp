// Geometry-only shim for the original fixed-function OpenGL drawing routines.
// The importer appends those routines and calls them with the original idle pose.
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdio>
#include <vector>

using GLfloat = float;
using GLuint = unsigned;
using GLUquadricObj = int;
enum {GL_QUADS, GL_POLYGON, GL_LINES, GL_LINE_LOOP, GL_LINE_STRIP, GL_TEXTURE_2D,
  GL_LIGHT1, GL_LIGHT2, GL_POSITION, GL_SPECULAR, GL_CONSTANT_ATTENUATION,
  GL_LINEAR_ATTENUATION, GL_QUADRATIC_ATTENUATION, GL_SPOT_CUTOFF,
  GL_SPOT_DIRECTION, GL_SPOT_EXPONENT};

using Matrix = std::array<double,16>;
constexpr Matrix identity{1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1};
constexpr double tau = 6.283185307179586;
std::vector<Matrix> matrixStack{identity};
struct Vertex {double x,y,z,u,v;};
std::vector<Vertex> vertices;
unsigned texture=0;
bool textured=true;
int mode=0;
bool mirrored=false;
double u=0,v=0;

void multiply(const Matrix& right) {
  Matrix result{};
  const auto& left=matrixStack.back();
  for(int c=0;c<4;c++) for(int r=0;r<4;r++) for(int k=0;k<4;k++)
    result[c*4+r]+=left[k*4+r]*right[c*4+k];
  matrixStack.back()=result;
}
void glPushMatrix(){matrixStack.push_back(matrixStack.back());}
void glPopMatrix(){matrixStack.pop_back();}
void glTranslatef(double x,double y,double z){auto m=identity;m[12]=x;m[13]=y;m[14]=z;multiply(m);}
void glScalef(double x,double y,double z){auto m=identity;m[0]=x;m[5]=y;m[10]=z;multiply(m);}
void glRotatef(double degrees,double x,double y,double z){
  const double length=std::sqrt(x*x+y*y+z*z);
  if(length==0)return;
  x/=length;y/=length;z/=length;
  const double c=std::cos(degrees*tau/360),s=std::sin(degrees*tau/360),t=1-c;
  multiply({t*x*x+c,t*x*y+s*z,t*x*z-s*y,0,t*x*y-s*z,t*y*y+c,t*y*z+s*x,0,
    t*x*z+s*y,t*y*z-s*x,t*z*z+c,0,0,0,0,1});
}
void glEnable(int flag){if(flag==GL_TEXTURE_2D)textured=true;}
void glDisable(int flag){if(flag==GL_TEXTURE_2D)textured=false;}
void glBindTexture(int,GLuint id){texture=id;}
void glDeleteTextures(int,GLuint*){}
void glColor3f(float,float,float){}
void glLightf(int,int,float){}
void glLightfv(int,int,const GLfloat*){}
void glLineWidth(float){}
void glEvalCoord1f(float){}
void glTexCoord2f(double x,double y){u=x;v=y;}
void glBegin(int value){
  mode=value;vertices.clear();
  const auto& m=matrixStack.back();
  mirrored=m[0]*(m[5]*m[10]-m[6]*m[9])-m[4]*(m[1]*m[10]-m[2]*m[9])+m[8]*(m[1]*m[6]-m[2]*m[5])<0;
}
void glVertex3f(double x,double y,double z){
  const auto& m=matrixStack.back();
  vertices.push_back({m[0]*x+m[4]*y+m[8]*z+m[12],m[1]*x+m[5]*y+m[9]*z+m[13],
    m[2]*x+m[6]*y+m[10]*z+m[14],u,1-v});
}
void triangle(size_t a,size_t b,size_t c){
  if(mirrored)std::swap(b,c);
  std::printf("%u",textured?texture:0);
  for(auto i:{a,b,c}){const auto& p=vertices[i];std::printf(" %.8g %.8g %.8g %.8g %.8g",p.x,p.y,p.z,p.u,p.v);}
  std::puts("");
}
void glEnd(){
  if(mode==GL_QUADS)for(size_t i=0;i+3<vertices.size();i+=4){triangle(i,i+1,i+2);triangle(i,i+2,i+3);}
  if(mode==GL_POLYGON)for(size_t i=1;i+1<vertices.size();i++)triangle(0,i,i+1);
}
template<class Point> void surface(int slices,int rows,Point point){
  slices=std::max(3,slices);rows=std::max(1,rows);
  for(int j=0;j<rows;j++)for(int i=0;i<slices;i++){
    glBegin(GL_QUADS);
    for(const auto& t:{std::array<int,2>{i,j},{i+1,j},{i+1,j+1},{i,j+1}})
      point(double(t[0])/slices,double(t[1])/rows);
    glEnd();
  }
}
void gluCylinder(GLUquadricObj*,double base,double top,double height,int slices,int rows){
  surface(slices,rows,[&](double s,double t){const double r=base+(top-base)*t;glTexCoord2f(s,t);glVertex3f(r*std::cos(s*tau),r*std::sin(s*tau),height*t);});
}
void gluDisk(GLUquadricObj*,double inner,double outer,int slices,int rows){
  surface(slices,rows,[&](double s,double t){const double r=outer+(inner-outer)*t,x=r*std::cos(s*tau),y=r*std::sin(s*tau);glTexCoord2f(.5+x/(2*outer),.5+y/(2*outer));glVertex3f(x,y,0);});
}
void gluSphere(GLUquadricObj*,double r,int slices,int rows){
  surface(slices,rows,[&](double s,double t){const double p=(t-.5)*tau/2;glTexCoord2f(s,t);glVertex3f(r*std::cos(p)*std::cos(s*tau),r*std::cos(p)*std::sin(s*tau),r*std::sin(p));});
}
