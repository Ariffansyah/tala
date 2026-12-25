import { FALLOFF, rampFor, sheetReach, SHEETS, type Hill, type Ripple } from "./stack";
import { MAX_ZONES } from "./plan";
import { mix } from "./theme";

const MAX_RIPPLES = 4;

const VERTEX = "#version 300 es\nin vec2 a;void main(){gl_Position=vec4(a,0.,1.);}";

const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 size, origin;
uniform float unit, time, night, step_, tight, tall, heat;
uniform int hills;
uniform vec4 box[${MAX_ZONES}];
uniform vec3 kind[${MAX_ZONES}];
uniform vec4 ripple[${MAX_RIPPLES}];
uniform vec3 quiet[${SHEETS}], murmur[${SHEETS}], loud[${SHEETS}], pale[2];
out vec4 colour;

float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
}
float fbm(vec2 p){
  float a=.5,s=0.;
  mat2 m=mat2(1.6,1.2,-1.2,1.6);
  for(int i=0;i<4;i++){s+=a*noise(p);p=m*p+7.3;a*=.5;}
  return s;
}

// x, y as a share of the picture, how steep, how high.
const vec4 ART[6]=vec4[6](vec4(.70,.30,5.2,.95),vec4(.12,.72,8.,.62),vec4(1.62,.62,6.4,.72),
  vec4(2.30,.26,5.2,.95),vec4(2.95,.70,7.,.66),vec4(3.70,.32,5.2,.92));

vec3 field(vec2 u){
  vec3 at=vec3(0.,heat,0.);
  if(hills==0){
    float grain=fbm(u*2.1+time*.025)*.62+fbm(u*4.6-time*.02)*.12;
    at.x=grain*(.46+.26*heat)-.22+.10*heat;
    for(int i=0;i<6;i++){
      vec2 middle=vec2(ART[i].x+.03*sin(time*.12+float(i)*2.),ART[i].y*tall+.02*sin(time*.1+float(i)));
      float d=length((u-middle)*vec2(1.,1.14));
      at.x+=ART[i].w*exp(-d*d*ART[i].z);
    }
  }else{
    vec2 sway=(vec2(noise(u*.55+time*.05),noise(u*.55+40.-time*.04))-.5)*.42;
    for(int i=0;i<hills;i++){
      vec2 d=(u-box[i].xy-box[i].zw*.5)/(box[i].zw*.5)+sway;
      float high=kind[i].x*exp(-dot(d,d)*${FALLOFF});
      if(high>at.x)at=vec3(high,kind[i].yz);
    }
  }
  for(int i=0;i<${MAX_RIPPLES};i++){
    float d=(length(u-ripple[i].xy)-ripple[i].z)*tight;
    at.x+=ripple[i].w*exp(-d*d);
  }
  return at;
}

vec3 sheet(float k,vec3 at){
  int i=int(max(k,0.));
  vec3 live=at.y<.5?mix(quiet[i],murmur[i],at.y*2.):mix(murmur[i],loud[i],at.y*2.-1.);
  return mix(live,mix(pale[0],pale[1],k/6.),at.z);
}

void main(){
  vec2 u=origin+vec2(gl_FragCoord.x,size.y-gl_FragCoord.y)*unit;
  vec3 at=field(u);
  float f=at.x*${SHEETS}.,k=clamp(floor(f),0.,${SHEETS - 1}.),w=fwidth(f);
  float cut=k<1.?1.:smoothstep(0.,w*1.4,f-k);
  // The art lies on a full first sheet. On a map the floor shows through until sheet one.
  float first=hills==0?0.:1.;
  float upper=step(first,k),lower=step(first,k-1.);
  vec3 c=mix(lower*sheet(k-1.,at),upper*sheet(k,at),cut);
  float cover=mix(lower,upper,cut);
  float shade=0.;
  for(int i=1;i<=5;i++){
    float above=floor(field(u+vec2(.55,-1.)*float(i)*step_).x*${SHEETS}.);
    shade+=step(k+.5,min(above,${SHEETS - 1}.))*(1.-float(i)/6.5);
  }
  shade*=mix(.115,.2,night);
  c*=1.-shade;
  c=mix(c,vec3(cover),smoothstep(w*3.,0.,f-k)*step(.5,k)*mix(.16,.07,night));
  c+=cover*((hash(floor(gl_FragCoord.xy))-.5)*.014+(noise(gl_FragCoord.xy*.45)-.5)*.018);
  colour=vec4(c+(1.-cover)*shade*vec3(.02,.12,.15),cover+(1.-cover)*shade);
}`;

type Painter = {
  gl: WebGL2RenderingContext;
  at: (name: string) => WebGLUniformLocation | null;
  night: boolean | null;
};

let painter: Painter | null | undefined;

function openPainter(): Painter | null {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl2", { antialias: false });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn("The paper could not be drawn with WebGL", gl.getProgramInfoLog(program));
    return null;
  }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, "a");
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
  // Phones drop the context while a page sleeps. The next picture opens a new one.
  canvas.addEventListener("webglcontextlost", () => (painter = undefined));
  const known = new Map<string, WebGLUniformLocation | null>();
  return {
    gl,
    at(name) {
      if (!known.has(name)) known.set(name, gl.getUniformLocation(program, name));
      return known.get(name) ?? null;
    },
    night: null,
  };
}

const channels = (hexes: readonly string[]) =>
  new Float32Array(
    hexes.flatMap((hex) => [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16) / 255))
  );

const PALE = { day: ["#f3f7f6", "#b9c9c8"], night: ["#143540", "#54727b"] } as const;

export type Scene = {
  width: number;
  height: number;
  ratio: number;
  seconds: number;
  dark: boolean;
  /** How many units the picture is wide. */
  across: number;
  left?: number;
  top?: number;
  hills: readonly Hill[];
  ripples?: readonly Ripple[];
  /** Draws the free artwork instead of hills. */
  art?: { heat: number; tall: number };
};

function drawFlat(context: CanvasRenderingContext2D, scene: Scene) {
  const { width, height, across, left = 0, top = 0, dark, art } = scene;
  const scale = width / across;
  const ramp = rampFor(dark);
  const state = (heat: number) => (heat < 0.25 ? "Quiet" : heat < 0.75 ? "Murmur" : "Loud");
  const hills: readonly Hill[] = art
    ? [{ x: 0.15, y: art.tall * 0.3 - 0.6, w: 1.1, h: 1.2, rise: 1, heat: art.heat, pale: 0 }]
    : scene.hills;
  if (art) {
    context.fillStyle = ramp[state(art.heat)][0];
    context.fillRect(0, 0, width, height);
  }
  for (let sheet = 1; sheet < SHEETS; sheet += 1)
    for (const { x, y, w, h, rise, heat, pale } of hills) {
      const reach = sheetReach(rise, sheet);
      if (reach === 0) continue;
      const [low, high] = PALE[dark ? "night" : "day"];
      context.fillStyle = pale > 0.5 ? mix(low, high, sheet / 6) : ramp[state(heat)][sheet];
      context.beginPath();
      context.ellipse(
        (x + w / 2 - left) * scale,
        (y + h / 2 - top) * scale,
        (reach * w * scale) / 2,
        (reach * h * scale) / 2,
        0,
        0,
        Math.PI * 2
      );
      context.fill();
    }
}

export function drawPaper(context: CanvasRenderingContext2D, scene: Scene) {
  const { width, height, ratio, seconds, dark, across, left = 0, top = 0, hills, art } = scene;
  context.clearRect(0, 0, width, height);
  if (!art && hills.every(({ rise }) => rise < 0.01)) return;
  if (painter === undefined) painter = openPainter();
  if (!painter) return drawFlat(context, scene);

  const { gl, at } = painter;
  const across_ = Math.round(width * ratio);
  const down = Math.round(height * ratio);
  if (gl.canvas.width < across_) gl.canvas.width = across_;
  if (gl.canvas.height < down) gl.canvas.height = down;
  gl.viewport(0, 0, across_, down);
  gl.clear(gl.COLOR_BUFFER_BIT);
  if (painter.night !== dark) {
    painter.night = dark;
    const ramp = rampFor(dark);
    gl.uniform3fv(at("quiet"), channels(ramp.Quiet));
    gl.uniform3fv(at("murmur"), channels(ramp.Murmur));
    gl.uniform3fv(at("loud"), channels(ramp.Loud));
    gl.uniform3fv(at("pale"), channels(PALE[dark ? "night" : "day"]));
    gl.uniform1f(at("night"), dark ? 1 : 0);
  }
  const ripples = new Float32Array(MAX_RIPPLES * 4);
  scene.ripples
    ?.slice(-MAX_RIPPLES)
    .forEach(({ x, y, radius, lift }, index) => ripples.set([x, y, radius, lift], index * 4));
  gl.uniform2f(at("size"), across_, down);
  gl.uniform2f(at("origin"), left, top);
  gl.uniform1f(at("unit"), across / across_);
  gl.uniform1f(at("time"), seconds);
  gl.uniform1f(at("step_"), art ? 0.0085 : 0.13);
  gl.uniform1f(at("tight"), art ? 13 : 1.1);
  gl.uniform1f(at("tall"), art?.tall ?? 1);
  gl.uniform1f(at("heat"), art?.heat ?? 0);
  gl.uniform4fv(at("ripple"), ripples);
  gl.uniform1i(at("hills"), art ? 0 : hills.length);
  if (!art) {
    gl.uniform4fv(at("box"), hills.flatMap(({ x, y, w, h }) => [x, y, w, h]));
    gl.uniform3fv(at("kind"), hills.flatMap(({ rise, heat, pale }) => [rise, heat, pale]));
  }
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  context.drawImage(
    gl.canvas as HTMLCanvasElement,
    0,
    gl.canvas.height - down,
    across_,
    down,
    0,
    0,
    width,
    height
  );
}
