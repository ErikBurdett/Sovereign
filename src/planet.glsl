varying vec2 screen;
uniform sampler2D terrain;
uniform sampler2D lights;
uniform vec3 east, north, normal;
uniform vec2 size;
uniform float pitch, radius, focal;
uniform bool lit;
float noise2(vec2 p){
  vec3 k=fract(p.xyx*vec3(.1031,.103,.0973));
  k+=dot(k,k.yzx+33.33);
  return fract((k.x+k.y)*k.z);
}
float stars(vec2 p,float freq){
  vec2 c=floor(p);
  float n=noise2(c);
  vec2 delta=fract(p)-.18-.62*vec2(noise2(c+7.),noise2(c+21.));
  return step(freq,n)*exp(-dot(delta,delta)*mix(50.,620.,noise2(c+5.)))*(.1+.74*noise2(c+9.));
}
void main(){
  vec2 p=(screen-.5)*size;
  vec2 r=p/focal;
  vec3 v=normalize(vec3(r.x,sin(pitch)+r.y*cos(pitch),-cos(pitch)+r.y*sin(pitch)));
  float b=-radius*v.z;
  float d=b*b+1.-radius*radius;
  float edge=d*focal/(2.*sqrt(radius*radius-1.));
  float glareX=(p.x-min(size.y*.43,size.x*.29));
  float g=length(vec2(glareX,edge*1.65));
  vec3 col=vec3(.008,.019,.036);
  if(d<=0. || b<0.){
    col+=vec3(.015,.036,.062)*exp(-abs(edge)*.008);
    col+=vec3(.74,.87,1.)*(stars(p/13.,.93)+stars(p/27.,.945));
  }else{
    vec3 hit=v*(b-sqrt(d));
    vec3 w=hit.x*east+hit.y*north+(radius+hit.z)*normal;
    vec2 uv=vec2(.5+atan(w.x,w.z)/6.2831853,.5+asin(clamp(w.y,-1.,1.))/3.14159265);
    vec3 day=texture2D(terrain,uv).rgb;
    vec3 night=texture2D(lights,uv).rgb;
    float land=1.-smoothstep(.035,.18,day.b-day.g);
    vec3 ocean=day*vec3(.09,.37,.55)+vec3(.003,.032,.066);
    float luma=dot(day,vec3(.32,.56,.12));
    vec3 ground=vec3(.024,.041,.062)+luma*vec3(.45,.54,.62)+day*.18;
    float intensity=max(0.,night.r-.13);
    vec3 towns=vec3(1.35,.88,.39)*pow(intensity,1.16)*1.19;
    col=mix(ocean,ground,land);
    col=lit ? mix(day*.83,col,.25) : col+towns;
    // Fade the graticule into the open water and out at the limb.
    vec2 grid=uv*vec2(72.,36.);
    vec2 distToLine=abs(fract(grid-.5)-.5)/max(fwidth(grid),vec2(.0001));
    float line=1.-smoothstep(.12,1.,min(distToLine.x,distToLine.y));
    if(!lit)col+=vec3(.024,.061,.087)*line*(1.-land)*smoothstep(10.,95.,edge);
    col*=.78+.22*smoothstep(-.3,.5,r.x);
    col=mix(col,vec3(.052,.135,.25),.58*exp(-edge*.023));
  }
  float dist=abs(edge);
  col+=vec3(.045,.29,.69)*(.44*exp(-dist/18.)+.85*exp(-dist/4.));
  col+=vec3(.65,.87,1.)*exp(-dist/1.32);
  col+=vec3(.30,.56,.94)*exp(-g/68.)+vec3(1.,.94,.86)*1.9*exp(-g/9.);
  col+=vec3(.44,.71,1.)*exp(-abs(glareX)/122.-abs(edge)/2.);
  gl_FragColor=vec4(col,1.);
}
