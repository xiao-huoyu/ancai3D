varying vec3 pigment;
varying vec3 detail;
varying vec3 p;
varying vec2 coverage;
#ifdef WINDOWS
uniform sampler2D windows;
#endif

// Float-space joints with a fading edge for distant or nearly edge-on surfaces.
float groove(float x, float w) {
  float aa = max(fwidth(x)*.59,.0001);
  return (1.-smoothstep(w-aa,w+aa,abs(fract(x+.5)-.5)))*(1.-smoothstep(.07,.43,aa));
}

vec3 cladding(vec3 c, vec3 n, float dist, int kind) {
  vec2 xy = vec2(n.z*p.x-n.x*p.z,p.y);
  float fade = 1.-smoothstep(28.,115.,dist);
  if (kind == 4 || kind == 5) {
    vec2 tile = xy*(kind==4 ? vec2(.81,1.43) : vec2(3.77,11.8));
    if(kind==5) tile.x+=.5*mod(floor(tile.y),2.);
    float seam=max(groove(tile.x,kind==4?.004:.021),groove(tile.y,kind==4?.007:.057));
    float face=hash(floor(tile));
    c*=1.+(face-.5)*(kind==4?.06:.165)*fade;
    c*=1.-seam*.21;
  }
  // Tiled bridge, iron-grey bands, weathered planks and splash-stained
  // granite. World-space sampling keeps seams continuous on graded panels.
  if(kind==30 && abs(n.y)>.6) {
    vec2 slab=p.xz*vec2(1.25,2.5);
    slab.x+=.5*mod(floor(slab.y),2.);
    float seam=max(groove(slab.x,.004),groove(slab.y,.009));
    float key=hash(floor(slab));
    float edging=1.-smoothstep(.0,.044,abs(abs(p.x-40.)-5.056)-.104);
    float band=groove((p.z-169.2)/8.,.031);
    if(abs(p.x-40.)>3.372&&abs(p.x-40.)<4.796) {
      seam=groove(p.z*1.28,.007);
      band=0.;
    }
    c*=1.+(.126*(key-.5)-.273*seam)*fade;
    if(p.z<165.) {
      float across=groove((abs(p.x-40.)+.68)/5.36,.037);
      float narrow=groove((abs(p.x-40.)+1.234)/5.36,.009);
      c*=1.-.209*across-.19*narrow-.123*groove((p.z-154.2)/10.,.01);
    } else {
      c*=1.-.181*band-.102*edging;
      c*=.816+.184*smoothstep(0.,.33,abs(abs(p.x-40.)-4.1)-.647);
    }
    if(dist<38.) {
      float fleck=noise(p.xz*83.)*.63+noise(p.xz*168.)*.37;
      c+=vec3(.209*(fleck-.5)*(1.-smoothstep(7.,31.,dist)));
    }
  }
  if(kind==31) {
    vec2 wood=abs(n.y)>.68?p.xz:xy;
    // Butt joints, grain and narrow grooves in parallel outdoor planks.
    float strips=wood.x*6.58;
    float board=floor(strips);
    float shift=.5*mod(floor(board*.5),2.);
    vec2 part=vec2(strips,wood.y/3.64+shift);
    float joint=max(groove(part.x,.023),groove(part.y,.0017));
    float seed=hash(floor(part));
    float wear=.49*noise(wood*vec2(1.3,.44))+.51*noise(wood*vec2(5.,1.9));
    float fibre=noise(vec2(wood.x*119.+wear*6.,wood.y*3.7));
    c*=1.+(.17*(seed-.48)+.42*(wear-.5)+.231*(fibre-.5)-.45*joint)*fade;
    float edge=abs(fract(part.y+.5)-.5);
    float stud=length(vec2(abs(fract(strips)-.5)*.152-.043,edge*3.64-.036));
    c*=1.-.58*(1.-smoothstep(.004,.011,stud))*(1.-smoothstep(3.,9.,dist));
  }
  if(kind==32) {
    vec2 stone=abs(n.y)>.58?p.xz:xy;
    float key=floor(stone.x*1.67);
    float grain=noise(stone*vec2(7.9,.9))*.56+noise(stone*vec2(19.,2.))*.44;
    float vein=max(groove(stone.x*1.67,.007),groove((stone.y+.04)*2.29,.008));
    c*=1.+((hash(vec2(key,floor(stone.y*2.29)))-.5)*.123+(grain-.5)*.29-.234*vein)*fade;
    c*=.61+.39*smoothstep(-1.55,-1.2,p.y+.144*grain);
    if(dist<34.)c+=vec3(.096,.089,.078)*smoothstep(.55,.84,grain);
  }
  if(kind==33) {
    float blade=noise(p.xz*vec2(117.,83.));
    float lawn=.57*noise(p.xz*6.3)+.43*noise(p.xz*18.2);
    c*=.7+.56*lawn+.38*(blade-.5)*fade;
    c=mix(c,c*vec3(.659,.93,.56),smoothstep(.54,.84,lawn)*.67);
  }
  if (kind == 6) {
    float rib = groove(p.x*1.91,.041);
    c *= 1.-.18*rib;
  }
  if (dist < 52.) {
    vec2 st = mix(xy,p.xz,abs(n.y));
    float grain = (noise(st*6.1)-.5)*.056 + (noise(st*63.)-.5)*.09;
    if (kind==7 || kind==17) grain += (noise(xy*vec2(32.,2.5))-.5)*.35;
    if (kind==18) {
      // Object-independent stone grain remains continuous across folded faces.
      vec2 rock=(abs(n.y)>.64?p.xz:abs(n.x)>.64?p.zy:p.xy)*12.;
      float chips=noise(rock)*.49+noise(rock*3.7)*.33+noise(rock*15.8)*.18;
      grain+=(chips-.50)*.33;
      grain-=.068*(1.-smoothstep(.26,.34,chips));
    }
    if (kind==17) {
      // Mottled bark by the east gate. World coordinates keep the patches
      // continuous across trunk facets. Suppress sub-pixel detail at distance.
      vec2 bark = p.xz * 5.6 + vec2(2.3, -1.87)*p.y;
      float flakes = .66*noise(bark) + .23*noise(bark*2.61) + .11*noise(bark*6.71);
      float aa=.018+min(.19,.7*fwidth(flakes));
      vec3 base=mix(vec3(.295,.254,.182),vec3(.59,.51,.343),smoothstep(.38-aa,.38+aa,flakes));
      base=mix(base,vec3(.832,.77,.64),smoothstep(.57-aa,.57+aa,flakes));
      c=mix(base,c,smoothstep(13.,36.,dist));
    }
    c *= 1.+grain*(1.-smoothstep(7.,52.,dist));
  }
  return c;
}

// Average radiance of whatever lies in front of a window, below its horizon.
#ifdef MOONLIGHT
  const vec3 FORECOURT=vec3(.0062,.0072,.0088);
#elif defined(CLEAR_GROUND)
  const vec3 FORECOURT=vec3(.235,.232,.170);
#else
  const vec3 FORECOURT=vec3(.470,.480,.505);
#endif

// Height-field reflections use the real campus plan and planted tree positions.
// The cell is about a metre. Edge softening avoids hard bands at oblique angles.
vec3 surroundings(vec3 base,vec3 r,float dist) {
  float roof=0.,tree=0.;
  if(r.y<.68 && dist<165.) {
    for(int i=0;i<14;i++){
      float t=3.8+float(i)*(2.45+float(i)*.79);
      vec3 tap=p+r*t;
      if(tap.y<-.1 || tap.y>43.)break;
      vec2 here=vec2(.5+tap.x/1024.,1.-(tap.z+670.)/1280.);
      vec2 height=textureLod(skyline,here,0.).rg*51.;
      float clear=1.-smoothstep(55.,196.,t);
      vec2 top = smoothstep(vec2(.0),vec2(1.75),height-tap.y)*clear;
      roof=max(roof,top.r);
      tree=max(tree,top.g);
    }
  }
  float distanceMask=1.-smoothstep(93.,165.,dist);
  // The reflected walls face the viewer's side, so they catch or miss the
  // same sun as the scene in front of the glass.
  vec2 away=normalize(r.xz+vec2(.0001));
  float facing=max(0.,-dot(away,normalize(sunward.xz)));
  vec3 daylit=SIDEFILL+KEY*.52*facing;
  base=mix(base,vec3(.46,.43,.39)*daylit,roof*distanceMask*.90);
  base=mix(base,vec3(.062,.070,.036)*daylit*1.5,tree*distanceMask*.88);
  return base;
}

// Linear radiance of a pane: a coated outer leaf that mirrors the actual sky
// and campus, over a recessed interior.
vec3 glass(vec3 base, vec3 dir, vec3 n, float sun, bool lit) {
  vec2 uv=detail.yz;
  #ifdef WINDOWS
    uv=fract(uv*vec2(16.,8.));
  #endif
  float distanceToPane=length(p-cameraPosition);
  float facing=abs(dot(n,dir));
  // Panes are never quite in one plane. The deviation is a few milliradians.
  vec2 bay=floor(vec2(n.z*p.x-n.x*p.z,p.y)*vec2(.62,.41));
  vec3 lean=n+(vec3(hash(bay),hash(bay+7.3),hash(bay+15.1))-.5)*.0085;
  vec3 r=reflect(dir,normalize(lean));
  float fresnel=.045+.955*pow(1.-facing,5.);
  float spec=distance(r,sunward);
  vec3 reflected=mix(FORECOURT,skyRadiance(vec3(r.x,max(.004,r.y),r.z),3),smoothstep(-.035,.02,r.y));
  reflected=surroundings(reflected,r,distanceToPane);
  #ifdef MOONLIGHT
  bool booth=detail.x>28.5;
  if (booth) {
    // South gate glass as dimensioned in scripts/site-assets/south.py.
    float x=abs(p.x-39.)-18.56;
    float z=p.z-506.3;
    if(abs(n.z)>.7) uv=.5+vec2((abs(x)-.701)/1.345,(p.y-1.475)/2.213);
    else if(x>1.75) uv=.5+vec2(z/2.86,(p.y-1.398)/2.766);
    else uv=.5+vec2((z-round(z/1.023)*1.023)/.963,(p.y-1.475)/2.083);
  }
  reflected+=vec3(.55,.56,.55)*exp(-spec*spec*9841.);
  if (r.y<-.135 && p.y<7. && distanceToPane<38.) {
    vec3 pavement=p-r*(p.y/r.y);
    vec3 bounce=vec3(.115,.112,.105)*(SKYFILL+lampEnergy(pavement,vec3(0.,1.,0.)));
    reflected=mix(reflected,bounce,smoothstep(.135,.46,-r.y)*(1.-smoothstep(17.,38.,distanceToPane)));
  }
  float fade=1.-smoothstep(54.,146.,distanceToPane);
  float frame=smoothstep(.0,.057,min(uv.x,1.-uv.x))*smoothstep(0.,.084,1.-uv.y);
  vec2 at=uv+vec2(dot(dir,vec3(n.z,0.,-n.x)),dir.y)/max(.31,facing)*vec2(.193,.137);
  float room=smoothstep(-.04,.02,min(min(at.x,1.-at.x),min(at.y,1.-at.y)));
  vec3 inside;
  if(lit) {
    float row=noise(vec2((p.y+.23)*.278,(p.x+p.z)*.128));
    vec3 lamp=mix(vec3(.955,.668,.392),vec3(.923,.837,.733),clamp(.85*base.g+.61*row-.34,0.,1.));
    inside=lamp*(.655+.285*clamp(at.y,0.,1.))*(.79+.21*row);
    inside*=mix(1.,.53+.47*room,fade)*(1.-.098*fade*groove(at.y*10.6,.116));
    inside+=vec3(.269,.239,.203)*smoothstep(.755,.842,at.y)*(1.-smoothstep(.856,.918,at.y))*room*fade;
    inside=toLinear(inside)*1.06;
  } else {
    inside=toLinear(base)*(SIDEFILL*.55+lampEnergy(p,n)*.20);
  }
  if(booth)inside*=vec3(.46,.54,.63)*(.69+.31*room);
  vec3 c=mix(inside,reflected,min(1.,(booth?.16:lit?.045:.14)+fresnel));
  return c*mix(1.,.74+.26*frame,fade);
  #else
  // Recess, jambs, and a shallow interior plane behind the outer pane.
  float fade=1.-smoothstep(41.,126.,distanceToPane);
  float frame=smoothstep(0.,.066,min(uv.x,1.-uv.x))*smoothstep(0.,.094,1.-uv.y);
  vec2 at=uv+vec2(dot(dir,vec3(n.z,0.,-n.x)),dir.y)/max(.31,facing)*vec2(.23,.16);
  float room=smoothstep(-.03,.01,min(min(at.x,1.-at.x),min(at.y,1.-at.y)));
  float edge=clamp(.49+at.y*.52,0.,1.);
  float shade=1.-.19*fade*groove(at.y*9.3,.088);
  // Rooms are several stops darker than the street. A lit room reads as a
  // quiet warm tone in daylight and only becomes a lamp after dusk.
  float cosine=max(0.,dot(n,sunward));
  if(lit) base=mix(base,vec3(dot(base,vec3(.36,.44,.20)))*vec3(1.02,1.,.94),.42);
  vec3 inside=toLinear(base)*(lit ? .44+.24*edge : .30+.26*edge);
  inside*=mix(1.,.62+.38*room,fade)*shade;
  inside+=toLinear(base)*KEY*sun*cosine*(lit?.20:.24)*(.55+.45*room);
  if (lit) inside+=vec3(.20,.145,.075)*smoothstep(.82,.88,at.y)*(1.-smoothstep(.88,.92,at.y))*room*fade;
  vec3 c=mix(inside,reflected,min(1.,(lit?.10:.185)+fresnel));
  c*=mix(1.,.80+.20*frame,fade);
  c+=KEY*sun*(3.4*exp(-spec*spec*2100.)+.30*exp(-spec*spec*70.));
  return c;
  #endif
}

// Leaves share the crown's broad form. The height plan supplies its slope and
// depth, so one side catches the light and the inside stays quietly dark.
vec3 crown(vec3 albedo,vec3 dir,float load) {
  // Evergreens in December are olive rather than lawn green.
  albedo=mix(albedo,vec3(dot(albedo,vec3(.36,.52,.12)))*vec3(1.08,1.,.74),.30*(1.-load));
  vec3 outward=vec3(0.,1.,0.);
  float buried=0.;
  if(!mobile) {
    vec2 here=vec2(.5+p.x/1024.,1.-(p.z+670.)/1280.);
    float top=textureLod(skyline,here,1.).g;
    float east=textureLod(skyline,here+vec2(1.7/1024.,0.),1.).g;
    float south=textureLod(skyline,here-vec2(0.,1.7/1280.),1.).g;
    outward=normalize(vec3((top-east)*51.,2.1,(top-south)*51.));
    buried=1.-exp(-max(0.,top*51.-p.y)*.30);
  }
  #ifdef MOONLIGHT
    // The same dark adaptation as the turf keeps leaf masses apart from the sky.
    albedo*=mix(vec3(1.26,1.52,1.66),vec3(1.),load);
    buried*=.72;
  #endif
  float shadow=sunlight(p,vec3(0.,1.,0.));
  float wrap=.34+.66*max(0.,dot(outward,sunward));
  vec3 light=skyFill(outward)*(1.-.52*buried)*(1.-.18*load)+KEY*shadow*wrap;
  #ifdef MOONLIGHT
    light+=lampEnergy(p,vec3(0.,1.,0.))*.87;
  #endif
  vec3 c=albedo*light;
  // Backlit leaves glow through their own pigment, never as a white veil.
  float through=pow(max(0.,dot(dir,sunward)),5.);
  c+=(albedo+vec3(.010,.012,.002))*vec3(1.25,1.12,.42)*KEY*shadow*through*(1.-load)*.85;
  return c;
}

// Modelled leaves and dry reeds. Each blade is a single facet, so its own slope
// only adds a glint; the clump decides how much sun and sky it receives.
vec3 blades(vec3 albedo,vec3 n,vec3 dir,float load,bool reed) {
  float glint=.84+.36*abs(dot(n,sunward));
  if(!reed) {
    // Broad glossy leaves pass light on to the ones below them.
    return crown(albedo*mix(vec3(1.62,1.50,1.30),vec3(1.),load),dir,load)*glint;
  }
  vec3 up=vec3(0.,1.,0.);
  float shadow=sunlight(p,up);
  vec3 light=skyFill(up)*(.42+.50*detail.y)+KEY*shadow*(.30+.38*detail.y)*glint;
  #ifdef MOONLIGHT
    light+=lampEnergy(p,up)*.80;
  #endif
  float through=pow(max(0.,dot(dir,sunward)),4.);
  return albedo*(light+KEY*vec3(1.,.90,.62)*shadow*through*(1.-load)*.60);
}

// Dyed cloth on the flag pole. The face turned from the light falls into
// shade; a thin weave lets a little of the sun through its own red.
vec3 cloth(vec3 albedo,vec3 n,vec3 dir) {
  float front=dot(n,sunward);
  float shadow=sunlight(p,front>0.?n:-n);
  vec3 weave=albedo*(.93+.07*noise(p.xy*61.+p.z*23.));
  // Thin cloth scatters light a little way around each fold.
  float lit=max(0.,(front+.22)/1.22);
  vec3 light=skyFill(n)*.92+KEY*shadow*lit*sqrt(lit)*.94;
  #ifdef MOONLIGHT
    light+=lampEnergy(p,n);
  #endif
  vec3 c=weave*light;
  c+=weave*weave*KEY*shadow*max(0.,-front)*.34;
  // Polyester has a faint satin edge along the folds.
  c+=.018*KEY*shadow*pow(max(0.,dot(reflect(dir,n),sunward)),9.);
  return c;
}

// Opal lamp covers, light strips and small daytime colour plates.
vec3 diffuser(vec3 tint,vec3 n,vec3 dir) {
  float view=abs(dot(dir,n));
  #ifdef MOONLIGHT
    // Brightest where the sight line crosses the most milk glass, dimmer at
    // the rim. The housing, borders and louvres stay readable in front.
    vec3 shade=toLinear(mix(tint,vec3(.994,.91,.762),.22));
    if(tint.g<.45) return toLinear(tint)*(skyFill(n)*2.+.16);
    return shade*(.50+.44*view);
  #else
    // By day the same cover is an unlit white plate in the sun.
    vec3 albedo=toLinear(tint)*.90;
    float cosine=dot(n,sunward);
    float shadow=sunlight(p,n);
    vec3 light=skyFill(n)*1.06+KEY*shadow*(.92*max(0.,cosine)+.22*max(0.,-cosine));
    return albedo*light;
  #endif
}

#include <logdepthbuf_pars_fragment>
void main(){
  #include <logdepthbuf_fragment>
  vec3 n=normalize(cross(dFdx(p),dFdy(p)));
  vec3 ray=p-cameraPosition;
  #ifdef MIRROR
    // Reflect about the actual surface. Leave the upper portion of the
    // sub-grade quay, quay steps and piers visible above their waterline.
    if(p.y<=WATER_Y+.001) discard;
    ray.y = p.y+cameraPosition.y-2.*WATER_Y;
    n=-n;
  #endif
  vec3 dir=normalize(ray);
  float d=length(ray);
  int kind=int(detail.x+.5);
  vec3 c=pigment;
  #ifdef WINDOWS
    vec4 lights=texture2D(windows, detail.yz);
    if(lights.a<.43)discard;
    c=lights.rgb;
    kind = c.b>c.r+.058 ? 2 : c.r>c.b+.19 ? 3 : 0;
  #endif
  if (kind>=8 && kind<=16) {
    vec3 branch=spray(detail);
    float load=smoothstep(.39,.82,branch.b);
    #ifdef CLEAR_GROUND
    if(kind==15 || kind==13 || kind==14) {
      c*=branch*1.44;
      load=0.;
    #else
    if(kind==15) {
      // World-space snow drifts avoid a repeated white band on each spray.
      float coarse=noise(p.xz*1.14);
      float medium=noise(p.xz*3.72);
      float detailWeight=1.-smoothstep(4.,27.,d);
      float flake=mix(.5,noise(p.xz*14.),detailWeight);
      float field=.52*coarse+.32*medium+.16*flake;
      float aa=.039+min(.18,.52*fwidth(field));
      load=smoothstep(.54-aa,.54+aa,field);
      vec3 leaves=mix(branch,vec3(.50,.61,.39),smoothstep(.54,.77,branch.b));
      c=mix(c*leaves*1.5,vec3(.93,.96,.99)*(.93+.09*flake),load);
    } else if(kind==13 || kind==14) {
      float snowMask=smoothstep(.60,.76,branch.b);
      if(kind==14) {
        branch=mix(branch,vec3(.49,.57,.38),snowMask);
        snowMask=0.;
      }
      c=mix(c*branch*1.45,branch,snowMask);
      load=snowMask;
    #endif
    } else if(kind==10 && c.r>1.4*c.g) {
      c=mix(vec3(1.57,.58,.36)*branch.g,branch,load);
    } else {
      c*=branch;
    }
    c=crown(toLinear(min(c,vec3(1.))),dir,load);
  } else if(kind==27) {
    c=cloth(toLinear(c),n,dir);
  #ifdef MOONLIGHT
  } else if(kind==21) {
    // The freestanding brushed-metal characters reflect the front wash.
    vec3 src;
    vec3 incident=lampEnergy(p,n,src);
    c=toLinear(c)*(skyFill(n)*1.4+incident*.92);
    c+=incident*.16*pow(max(0.,dot(reflect(dir,n),src)),10.);
  #endif
  } else if(kind==1) {
    c=diffuser(c,n,dir);
  } else {
    float cosine=max(0.,dot(n,sunward));
    float sun=cosine>.001 || kind==2 || kind==3 || kind==22 || kind==23 || kind==25 ? sunlight(p,n) : 0.;
    if(kind==22 || kind==23 || kind==25) {
      // B209 north facade. Trace the opposing gym's broad south eave as
      // a finite strip so it slides out of frame with the viewer. No photo.
      vec3 incident=reflect(dir,n);
      vec3 hit=p+incident*((p.z-1.29)/max(.001,-incident.z));
      vec3 base=c;
      c=glass(base,dir,n,sun,false);
      float az=abs(hit.x+239.33);
      float eave=(1.-smoothstep(31.,34.,az))*smoothstep(13.7,14.6,hit.y)*
        (1.-smoothstep(22.1,22.65,hit.y));
      float frame=1.-smoothstep(.01,.045,min(min(detail.y,1.-detail.y),min(detail.z,1.-detail.z)));
      float sill=1.-smoothstep(.0,.15,abs(hit.y-15.13));
      float uprights=1.-smoothstep(.015,.055,abs(fract(hit.x*.223)-.5));
      #ifndef MOONLIGHT
        vec3 daylit=skyFill(n)+KEY*sun*cosine;
        if (kind==22) {
          c=mix(c,toLinear(base*vec3(.91,1.03,1.11))*daylit*2.1,.40);
          c+=vec3(.014,.022,.028)*smoothstep(7.5,15.,p.y);
        }
        if(kind==23) {
          vec3 band=mix(vec3(.341,.449,.508),vec3(.788,.365,.236),smoothstep(15.03,15.2,hit.y));
          band*=1.-.18*uprights-.22*sill;
          c=mix(c,toLinear(band)*daylit*2.0,.66*eave);
        }
        if(kind==25)c=mix(c,toLinear(base)*daylit*2.0,.46);
      #else
        if(kind==22 || kind==23) {
          float lit=smoothstep(.006,.058,detail.y)*(1.-smoothstep(.93,1.,detail.y));
          float slot=step(.64,hash(vec2(floor((p.x+255.6)/1.085),floor(p.y*.27))));
          c+=vec3(.40,.245,.120)*slot*lit*(.48+.33*detail.z);
        }
        if(kind==23)c+=eave*vec3(.0075,.0024,.0013);
      #endif
      c*=1.-.135*frame;
    }
    else if(kind==2 || kind==3 || kind==29) c=glass(c,dir,n,sun,kind!=2);
    else if(kind==26) {
      // The metal guards are visible at the entrance, not resolved from afar.
      float bands=.5+.5*cos((p.x+p.y*.012)*144.);
      c*=.74+.29*bands*(1.-smoothstep(8.,27.,d));
      vec3 incident=skyFill(n)+KEY*sun*cosine;
      #ifdef MOONLIGHT
        incident+=lampEnergy(p,n);
      #endif
      c=toLinear(c)*incident;
    }
    else {
      c=cladding(c,n,d,kind);
      float cover=0.;
      #ifndef CLEAR_GROUND
      // The same snow field follows world space across instanced and built
      // geometry. Never coat glazing, sign faces, vertical walls or lamps' bulbs.
      if(kind==19 || kind==20 || n.y>.31) {
        vec2 q=p.xz+vec2(.36,-.25)*p.y;
        float bank=.63*noise(q*1.58)+.37*noise(q*5.73);
        float ice=0.;
        if(kind==19) {
          // Individual blades are double-sided. Use their slope and height
          // plus a clump-scale drift, not the viewing direction.
          float field=.36*abs(n.y)+.42*detail.y+.67*bank;
          ice=smoothstep(.71,.94,field)*.98;
        } else if(kind==20) {
          float seed=detail.y+.58*(bank-.5)+.16*abs(n.y);
          ice=.86*smoothstep(.58,1.07,seed);
        } else {
          float slope=smoothstep(kind==7||kind==17?.32:.53,.93,n.y);
          float rough=kind==18?.73:kind==7||kind==17?.8:.93;
          ice=slope*smoothstep(.09,.58,bank+.15)*rough;
          if(kind==30 || kind==31) {
            // Packed footprints and wind expose patches of paving; avoid a
            // featureless white slab even when the adjacent lawns are white.
            float lane=kind==30?abs(abs(p.x-40.)-5.96):abs(abs(p.x-40.)-23.);
            float trodden=.34*bank+.66*noise(q*.78);
            ice*=mix(.32,.91,smoothstep(.19,.81,trodden+.19*smoothstep(.21,1.31,lane)));
          }
        }
        vec3 layer=vec3(.943,.966,.991)*(.912+.112*bank);
        c=mix(c,max(c,layer),ice);
        cover=ice;
      }
      #endif
      if(kind==4 && p.z>163.86 && p.z<164.49 && abs(p.x-40.)<7.52 && p.y<.61)
        c*=.84+.31*noise((p.xz+p.y*vec2(.81,-.57))*178.);
      vec3 albedo=toLinear(clamp(c,0.,1.));
      if(kind==19 || kind==20) c=blades(albedo,n,dir,cover,kind==20);
      else {
      float open=openness(p,n);
      // Trodden dust and splash darken the lowest courses.
      open*=.86+.14*smoothstep(0.,1.2,p.y);
      vec3 light=skyFill(n)*open+KEY*sun*cosine;
      vec3 gloss=vec3(0.);
      #ifdef MOONLIGHT
      vec3 src;
      vec3 local=lampEnergy(p,n,src);
      if((kind==31||kind==32) && p.y<.15 && p.z>157. && p.z<173.) {
        float u=abs(p.x-40.);
        float lip=172.21-.00652*u*u;
        vec2 toStep=vec2(u-24.1,p.z-lip+6.28);
        // A shielded low wall fitting sits at the stairs in 0341 f165.
        float fall=1.-smoothstep(.4,4.5,length(toStep));
        local+=vec3(.129,.078,.037)*fall*fall*max(.23,n.y);
        float spread=smoothstep(8.,10.,u)*(1.-smoothstep(28.,31.,u));
        local+=vec3(.018,.013,.011)*spread*max(.13,n.y);
      }
      if((kind==30 || kind==33) && p.z>165. && p.z<233. && p.x>31. && p.x<49.) {
        // Low louvred bollards beside the pollards. Re-use the actual
        // spacing of the ten shades, applying a strictly local falloff.
        float dz=p.z-167.98;
        dz-=clamp(floor(dz/14.14+.5),0.,4.)*14.14;
        float dx=abs(p.x-40.)-4.1;
        float l2=dx*dx+dz*dz;
        local+=vec3(.17,.114,.054)*max(n.y,0.)*max(0.,1.-l2*.116)/(.66+l2);
      }
      light+=local;
      if(kind==6) {
        vec3 reflected=reflect(dir,n);
        gloss+=KEY*sun*1.4*pow(max(dot(reflected,sunward),0.),51.);
        gloss+=local*.19*pow(max(dot(reflected,src),0.),21.);
      }
      #else
      if(kind==6) {
        vec3 reflected=reflect(dir,n);
        gloss+=KEY*sun*(.13*pow(max(dot(reflected,sunward),0.),14.)+.42*pow(max(dot(reflected,sunward),0.),120.));
        gloss+=.05*skyGradient(vec3(reflected.x,abs(reflected.y),reflected.z));
      }
      #endif
      c=albedo*light+gloss;
      }
    }
  }
  gl_FragColor=vec4(display(atmosphere(c,ray)),1.);
  #ifdef ALPHA_TO_COVERAGE
    gl_FragColor.a=leafCoverage;
  #endif
  // All models use the same static pixel pattern and disjoint intervals.
  // Apply it after texture derivatives so the mask cannot affect mip selection.
  if (coverage.x>0. || coverage.y<1.) {
    float u=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    if(u<coverage.x || u>=coverage.y) discard;
  }
}
