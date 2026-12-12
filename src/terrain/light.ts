const weather = /* glsl */ `
  uniform sampler2D wind;
  uniform float time, yaw, progress, aerial;
  uniform vec2 viewport;
  float noise(vec2 p) {return texture2D(wind,p).r;}
  float grain() {
    return fract(52.982 * fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))) - .5;
  }
`

export const atmosphere = {
  vertexShader: `void main() { gl_Position = vec4(position.xy,1.,1.); }`,
  fragmentShader: /* glsl */ `
  ${weather}
  float hash(vec2 p) {
    vec3 n = fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
    n += dot(n,n.yzx + 33.33);
    return fract((n.x+n.y)*n.z);
  }
  float stars(vec2 p) {
    vec2 cell = floor(p);
    float h = hash(cell);
    vec2 d = fract(p) - (.15+.7*vec2(hash(cell+8.),hash(cell-2.)));
    float r = dot(d,d);
    return smoothstep(.89,1.,h) * (.7*exp(-r*510.)+.08*exp(-r*48.));
  }
  void main(){
    vec2 uv = gl_FragCoord.xy / viewport;
    vec2 p = vec2(uv.x+.14*yaw,uv.y - .58*aerial+.25*(1.-progress));
    float light = exp(-9.*pow(abs(p.x-.84),2.));
    float glow = exp(-5.65*abs(max(.597,p.y)-.608));
    vec3 dusk = mix(vec3(.009,.042,.105),vec3(.075,.236,.396),glow);
    dusk += vec3(.32,.33,.32)*glow*glow;
    dusk += vec3(.91,.42,.092)*glow*light;
    float arc = length(vec2((p.x-.81)*.8,p.y-.641));
    dusk += vec3(.72,.49,.21)*exp(-11.*arc);
    vec2 flow = p*vec2(.7,3.8) - vec2(.002*time,.0);
    float cloud = noise(flow+noise(flow*.5)*.11);
    float haze = smoothstep(.48,.8,cloud)*(1.-smoothstep(.61,.95,p.y));
    dusk = mix(dusk, vec3(.42,.39,.45)+light*vec3(.49,.24,.05), .32*haze);
    vec2 celestial = (p-.5)*vec2(viewport.x/viewport.y,1.);
    float ridge = .464 + .11*noise(vec2(.76*p.x,.14)) + .036*noise(vec2(3.*p.x,.94));
    dusk = mix(dusk, vec3(.23,.31,.43)+light*vec3(.62,.27,.12),
      .51*(1.-smoothstep(ridge-.002,ridge+.002,p.y)));
    float hills = .355 + .17*noise(vec2(.82*p.x+.32,.94)) + .05*noise(vec2(6.*p.x,.25));
    dusk = mix(dusk, vec3(.09,.17,.26)+light*vec3(.45,.23,.17),
      .82*(1.-smoothstep(hills-.001,hills+.001,p.y)));
    dusk += (stars(celestial*35.)+.46*stars(celestial*67.)) * smoothstep(.64,.99,p.y);
    gl_FragColor = vec4(dusk+grain()*.011,1.);
  }`,
}

export const mountain = {
  vertexShader: /* glsl */ `
  uniform float progress;
  varying vec2 mapUV;
  varying vec3 slope;
  varying vec3 world;
  varying float altitude;
  void main(){
    mapUV = uv;
    slope = normal;
    altitude = position.y;
    float pulse = progress*(1.-progress);
    float wave = .38*sin(position.z*.005+position.x*.001)
               + .16*sin(position.x*.009+progress*4.) + .3*sin(position.z*.013-progress*5.);
    float rise = progress+wave*pulse;
    world = position;
    world.y = 1170. + (position.y-1170.)*rise;
    world.xz *= 1. + vec2(.46,.19)*(1.-progress);
    gl_Position = projectionMatrix * viewMatrix * vec4(world,1.);
  }`,
  fragmentShader: /* glsl */ `
  ${weather}
  uniform sampler2D chart, stone;
  varying vec2 mapUV;
  varying vec3 slope;
  varying vec3 world;
  varying float altitude;
  void main(){
    vec2 screen = gl_FragCoord.xy/viewport;
    // Packed daylight: blue fill, sunlight from the west, diffuse snow cover.
    vec3 light = texture2D(chart,mapUV).rgb;
    float d = distance(cameraPosition,world);
    // Project the same limestone across all three planes, including vertical faces.
    vec3 n = slope*slope;
    n *= n;
    n /= n.x+n.y+n.z;
    vec3 facets = vec3(texture2D(stone,world.zy*.0038).r,
                       texture2D(stone,world.xz*.0033).r,
                       texture2D(stone,world.xy*.0038).r);
    float cuts = dot(facets,n)-.5;
    float grit = texture2D(stone,vec2(world.x-.70*world.z,-world.y-.95*world.z)*.0025).r - .50;
    float rock = cuts*1.22+grit*.44;
    float snow = smoothstep(.15,.55,light.r+.123*rock);
    float reflected = light.r*(.81+rock*.54)+.15*snow+.064*light.b+.17*rock;
    vec3 ice = vec3(.022,.048,.095) + vec3(.54,.74,.98)*max(.0,reflected);
    float sun = (light.g + .05*light.b) * (1.+.93*rock);
    vec3 lit = mix(ice,vec3(.60,.34,.15) + ice*.54, smoothstep(.015,.84,sun));
    vec3 color = lit + vec3(.51,.42,.18)*sun;
    float alpine = smoothstep(1220.,1800.,altitude);
    color *= .35 + .65*alpine;
    color = mix(color, vec3(.08,.14,.24),.32*(1.-smoothstep(1220.,1610.,altitude)));
    float depth = smoothstep(2460.,4230.,d);
    vec3 haze = mix(vec3(.16,.27,.39), vec3(1.,.61,.42), .76*screen.x);
    color = mix(color,haze,depth*.87*(1.-aerial*.68));
    float glow = length(vec2((screen.x-.81+.14*yaw)*.9,screen.y-.635-.58*aerial+.25*(1.-progress)));
    color += (1.-.84*aerial)*vec3(.58,.305,.095)*exp(-19.*glow);
    vec2 drift = vec2(world.x*.0008-time*.003, world.z*.0007+world.y*.003);
    float vapour = smoothstep(.33,.86,noise(drift))*(1.-smoothstep(1270.,1630.,altitude));
    vapour *= smoothstep(1180.,2040.,d);
    vapour += (1.-smoothstep(10.,160.,abs(altitude-1390.))) * (.25+noise(drift)) * smoothstep(1240.,2230.,d);
    color = mix(color,vec3(.35,.47,.62),.36*vapour);
    float mist = (.15+.85*screen.x)*smoothstep(1850.,5600.,d) * (1.-smoothstep(.0,.68,progress));
    vec3 plain = vec3(.07,.135,.21) + .17*reflected + vec3(.52,.38,.28)*mist;
    color = mix(plain,color,smoothstep(.04,.65,progress));
    gl_FragColor = vec4(color+grain()*.012,1.);
  }`,
}
