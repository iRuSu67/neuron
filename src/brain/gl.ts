import { type Vector3, Matrix4 } from "three";
import {
  budget,
  density,
  energy,
  visible,
  type Frame,
  type Painter,
} from "./paint.ts";
import type { Wire } from "./anatomy.ts";

const common = `
uniform mat4 viewProj;
uniform vec2 viewport;
uniform float px;
uniform float lens;

uniform float fade;
out vec3 tint;
vec3 spectrum(vec3 p) {
  vec3 blue = mix(vec3(.035,.89,1.),vec3(.13,.40,1.),smoothstep(-3.3,.85,p.x-.32*p.y));
  vec3 c = mix(blue,vec3(.66,.29,1.),smoothstep(-1.,3.5,p.x-.24*p.y));
  float stem = smoothstep(1.52,2.55,-p.y)*(1.-smoothstep(.65,1.65,abs(p.x-.23)));
  return mix(c,vec3(1.,.48,.115),stem);
}
float depthLight(float d) {
  return smoothstep(.06,.52,d) * (1.-.79*smoothstep(12.,19.,d));
}
`;
// Extrude each centerline normal in screen space. The soft shoulders keep
// subpixel fibers legible at oblique angles without wide-line extensions.
const fiberVS = `#version 300 es
precision highp float;
layout(location=0) in vec3 p;
layout(location=1) in vec3 tangent;
layout(location=2) in vec4 info;
${common}
out float across;

void main(){
  vec4 clip=viewProj*vec4(p,1.);
  vec4 v=viewProj*vec4(tangent,0.);
  vec2 path=(v.xy*clip.w-clip.xy*v.w)*viewport;
  vec2 perp=vec2(-path.y,path.x)/max(.000001,length(path));
  across=mod(float(gl_VertexID),2.)*2.-1.;
  float t=info.x, phase=info.y, power=info.z, special=info.w;
  float zoom=clamp(lens/max(.1,clip.w),.55,4.5);
  float width=(1.42+.56*power+special*1.15)*sqrt(zoom);
  clip.xy+=2.*perp*across*width*px*clip.w/viewport;
  gl_Position=clip;
  vec3 c=spectrum(p);
  float grain=.8+.2*sin(t*13.+phase*83.);
  float gain=(.082+.212*power)*(.65+.9*phase)*grain*fade;
  gain+=.29*power*smoothstep(.91,1.,phase)*grain*fade;

  if(special>0.){
    gain=special>1.? .9 : .19+power*.42;
    c=special>1.?vec3(1.,.59,.15):mix(c,vec3(.5,.8,1.),.27);

  }
  tint=c*gain*depthLight(clip.w)*smoothstep(.0,.12,min(t,1.-t)+.051);
}
`;
const fiberFS = `#version 300 es
precision highp float;
in vec3 tint;
in float across;

out vec4 frag;
void main(){
  float x=abs(across);
  float beam=exp(-x*x*15.)+.13*exp(-x*x*3.3);
  frag=vec4(tint*beam,1.);
}`;
const lightVS = `#version 300 es
precision highp float;
layout(location=0) in vec3 p;
layout(location=1) in vec4 attr;
${common}
out float spike;
out float radius;
void main(){
  vec4 clip=viewProj*vec4(p,1.);
  gl_Position=clip;
  float power=attr.x,layer=attr.y,style=attr.z,alpha=attr.w;
  float zoom=clamp(lens/max(.1,clip.w),.51,4.8);
  float size=(layer==0.?24.:37.)+(layer==0.?51.:69.)*sqrt(power);
  vec3 c=spectrum(p);
  if(layer==1.) c=mix(c,vec3(.28,.53,1.),.39);
  if(layer==2.) c=mix(c,vec3(.72,.46,1.),.6);
  if(layer==3.) c=vec3(1.,.5,.12);
  float strength=.55+2.35*sqrt(power);
  spike=power;

  if(style==2.){
    size=104.;
    strength=2.95;
    c=vec3(1.,.57,.16);
    spike=1.;
  }
  if(style==3.){size*=1.3;strength+=.72;}
  radius=size*sqrt(zoom)*px;
  gl_PointSize=radius;
  tint=c*strength*alpha*depthLight(clip.w);
}
`;
const lightFS = `#version 300 es
precision highp float;
in vec3 tint;
in float radius;
in float spike;
out vec4 frag;
void main(){
  vec2 q=abs(gl_PointCoord-.5)*2.;
  float d=length(q);
  float core=1.-smoothstep(.049,.082+1./radius,d);
  float halo=.59*exp(-12.*d)+.15*exp(-4.9*d)+.034*exp(-2.*d);
  float rays=spike*.31*exp(-4.*d)*(exp(-110.*q.y)+.65*exp(-170.*q.x));
  frag=vec4((tint*(core+halo+rays)+pow(tint,vec3(1.4))*core*.75)*(1.-smoothstep(.7,1.,d)),1.);
}`;

// Three supplies the camera and world transforms. Two small WebGL programs
// draw the whole scene, with no post-processing targets or texture assets.
export function webgl(gl: WebGL2RenderingContext): Painter {
  const release: (() => void)[] = [];
  const dispose = () => {
    for (const fn of release.splice(0)) fn();
  };
  function program(v: string, f: string, fields: number[]) {
    const prog = gl.createProgram()!;
    release.push(() => gl.deleteProgram(prog));
    for (const [type, src] of [
      [gl.VERTEX_SHADER, v],
      [gl.FRAGMENT_SHADER, f],
    ] as const) {
      const sh = gl.createShader(type)!;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      gl.attachShader(prog, sh);
      gl.deleteShader(sh);
    }
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS))
      throw Error(gl.getProgramInfoLog(prog) ?? "WebGL shader");
    const vao = gl.createVertexArray(),
      buffer = gl.createBuffer();
    release.push(() => {
      gl.deleteVertexArray(vao);
      gl.deleteBuffer(buffer);
    });
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    const stride = fields.reduce((a, b) => a + b) * 4;
    let offset = 0;
    fields.forEach((size, i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, size, gl.FLOAT, false, stride, offset);
      offset += size * 4;
    });
    const loc = (name: string) => gl.getUniformLocation(prog, name);
    const matrix = loc("viewProj"),
      dims = loc("viewport"),
      pixel = loc("px"),
      lens = loc("lens"),
      fade = loc("fade");
    return (frame: Frame, gain: number) => {
      gl.useProgram(prog);
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.uniformMatrix4fv(matrix, false, projection.elements);
      gl.uniform2f(dims, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.uniform1f(pixel, frame.ratio);
      gl.uniform1f(
        lens,
        (frame.height * frame.camera.projectionMatrix.elements[5]) / 146,
      );
      gl.uniform1f(fade, gain);
    };
  }
  const projection = new Matrix4();
  try {
    const fibers = program(fiberVS, fiberFS, [3, 3, 4]);
    const lights = program(lightVS, lightFS, [3, 4]);
    const indices = gl.createBuffer();
    release.push(() => gl.deleteBuffer(indices));
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    let cached: Frame["scene"] | undefined;
    let extra = 0;
    const floats = new Float32Array(7 * 4250);
    let cursor = 0;
    function light(
      p: Vector3,
      power: number,
      layer: number,
      style: number,
      alpha: number,
    ) {
      floats[cursor++] = p.x;
      floats[cursor++] = p.y;
      floats[cursor++] = p.z;
      floats[cursor++] = power;
      floats[cursor++] = layer;
      floats[cursor++] = style;
      floats[cursor++] = alpha;
    }
    const draw = (f: Frame) => {
      const { scene: s, follow, focus } = f;
      const count = budget(f),
        following = follow !== null;
      const area = density(f);
      const gain =
        (following ? 0.28 : focus ? 0.48 : 1) *
        (s.large ? 0.71 * area : 1.04) *
        Math.pow(2200 / count, 0.6);
      projection.multiplyMatrices(
        f.camera.projectionMatrix,
        f.camera.matrixWorldInverse,
      );
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.clear(gl.COLOR_BUFFER_BIT);
      fibers(f, gain);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indices);
      if (cached !== s) {
        const max = s.graph.wires.length + s.links.length + s.route.length;
        const data = new Float32Array(max * 98 * 10),
          index = new Uint32Array(max * 99);
        let j = 0,
          k = 0;
        function add(w: Wire, kind: number) {
          const p = w.points,
            power = energy(s, w);
          for (let m = 0; m <= 48; m++) {
            const a = 3 * Math.max(0, m - 1),
              b = 3 * Math.min(48, m + 1);
            for (let side = 0; side < 2; side++) {
              index[k++] = j / 10;
              data[j++] = p[3 * m];
              data[j++] = p[3 * m + 1];
              data[j++] = p[3 * m + 2];
              data[j++] = p[b] - p[a];
              data[j++] = p[b + 1] - p[a + 1];
              data[j++] = p[b + 2] - p[a + 2];
              data[j++] = m / 48;
              data[j++] = w.phase;
              data[j++] = power;
              data[j++] = kind;
            }
          }
          index[k++] = 0xffffffff;
        }
        for (const w of s.links) add(w, 1);
        for (const w of s.route) add(w, 2);
        extra = s.links.length + s.route.length;
        for (const w of s.graph.wires) add(w, 0);
        gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
        cached = s;
      }
      const strips = (start: number, length: number) =>
        gl.drawElements(
          gl.TRIANGLE_STRIP,
          length * 99,
          gl.UNSIGNED_INT,
          start * 99 * 4,
        );
      strips(extra, count);
      if (following) strips(s.links.length, s.route.length);
      else if (focus) strips(0, s.links.length);
      lights(f, 1);
      cursor = 0;
      for (const layer of s.graph.nodes)
        for (const n of layer) {
          if (!visible(s, n, f.detail)) continue;
          const on = s.selected === n || (following && s.path.includes(n));
          const alpha =
            on || s.isWinning(n)
              ? 1
              : (s.large && n.layer > 0 ? 0.21 * area : 1) *
                (following ? 0.34 : focus ? 0.56 : 1);
          light(
            n.p,
            s.activity(n),
            n.layer,
            s.isWinning(n) ? 2 : on ? 3 : 0,
            alpha,
          );
        }

      gl.bufferData(
        gl.ARRAY_BUFFER,
        floats.subarray(0, cursor),
        gl.DYNAMIC_DRAW,
      );
      gl.drawArrays(gl.POINTS, 0, cursor / 7);
    };
    return { draw, dispose };
  } catch (e) {
    dispose();
    throw e;
  }
}
