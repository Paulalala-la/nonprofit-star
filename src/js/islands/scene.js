// /volunteer.html: the 3D map of cause islands. An enhancement: app.js works without it and loads this file only
// when WebGL is available. Brought over from docs/volunteer-islands-prototype.html with the same look and motion.
// Islands are built from data/islands.json (colors, prop set, grid cell); the land, prop and star colors below are
// scene materials and have no equivalent in atlas.css.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const stage=document.getElementById('vi'), sceneEl=document.getElementById('vi-scene'),
      canvas=document.getElementById('vi-canvas'), labelsEl=document.getElementById('vi-labels'),
      backBtn=document.getElementById('vi-back'), hint=document.getElementById('vi-hint');
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;

export function start(VI){
  let renderer;
  try{renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true});}catch(e){VI.mode3d(false);return false;}
  VI.mode3d(true);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;

  const scene=new THREE.Scene();
  scene.fog=new THREE.Fog(0xcdeee6,150,340);
  const camera=new THREE.PerspectiveCamera(35,1,0.5,400);
  scene.add(new THREE.HemisphereLight(0xfff8ec,0xf0d9b8,1.35));
  const sun=new THREE.DirectionalLight(0xffe8c8,1.45);
  sun.position.set(-18,26,12);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
  Object.assign(sun.shadow.camera,{left:-32,right:32,top:32,bottom:-32,near:1,far:100});
  sun.shadow.bias=-0.0006;sun.shadow.radius=4;scene.add(sun);

  /* helpers */
  const mats={};
  const mat=c=>mats[c]||(mats[c]=new THREE.MeshLambertMaterial({color:c,flatShading:true}));
  function add(p,geo,color,x,y,z){const m=new THREE.Mesh(geo,mat(color));m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;p.add(m);return m;}
  const box=(p,w,h,d,c,x,y,z)=>add(p,new THREE.BoxGeometry(w,h,d),c,x,y,z);
  const cyl=(p,rt,rb,h,s,c,x,y,z)=>add(p,new THREE.CylinderGeometry(rt,rb,h,s),c,x,y,z);
  const cone=(p,r,h,s,c,x,y,z)=>add(p,new THREE.ConeGeometry(r,h,s),c,x,y,z);
  const ball=(p,r,c,x,y,z)=>add(p,new THREE.IcosahedronGeometry(r,1),c,x,y,z);

  const R=4.2,S=R*1.14,G=0.18,WATER=-1.2;
  const C={sand:0xe9cfa3,cactus:0x7fa276,cactus2:0x6f9469,palo:0xbccb6c,trunk:0x8c7a4f,rock:0xcf8a63,rock2:0xdea27c,
           adobe:0xf0c9a0,adobe2:0xe6b488,roof:0xc8694a,door:0x8a5a3c,cream:0xfff5e4,teal:0x2f7f82,gold:0xe3b23c,wood:0xb98b5e,soil:0x9c7350};

  const walkers=[],hoppers=[];
  function saguaro(p,x,z,s=1){const g=new THREE.Group();
    cyl(g,.17,.2,1.5,7,C.cactus,0,.75,0);ball(g,.17,C.cactus,0,1.5,0);
    cyl(g,.09,.09,.34,6,C.cactus2,.26,.7,0).rotation.z=Math.PI/2;cyl(g,.1,.1,.5,6,C.cactus2,.42,.92,0);ball(g,.1,C.cactus2,.42,1.17,0);
    cyl(g,.08,.08,.3,6,C.cactus2,-.24,.95,0).rotation.z=Math.PI/2;cyl(g,.09,.09,.36,6,C.cactus2,-.38,1.1,0);ball(g,.09,C.cactus2,-.38,1.28,0);
    g.position.set(x,G,z);g.scale.setScalar(s);g.rotation.y=x*2.1+z;p.add(g);}
  function palo(p,x,z,s=1){const g=new THREE.Group();
    cyl(g,.07,.1,.8,6,C.trunk,0,.4,0);ball(g,.6,C.palo,0,1.05,0).scale.y=.72;ball(g,.38,0xcdd884,.35,.95,.15).scale.y=.7;
    g.position.set(x,G,z);g.scale.setScalar(s);p.add(g);}
  function mesa(p,x,z,s=1){const g=new THREE.Group();
    cyl(g,.75,1,.5,7,C.rock,0,.25,0);cyl(g,.48,.68,.42,7,C.rock2,.05,.7,0);
    g.position.set(x,G,z);g.scale.setScalar(s);g.rotation.y=x+z;p.add(g);}
  function adobe(p,x,z,w=1.4,h=.9,d=1.1,col=C.adobe,ry=0){const g=new THREE.Group();
    box(g,w,h,d,col,0,h/2,0);box(g,w+.12,.12,d+.12,C.adobe2,0,h+.02,0);
    box(g,.28,.5,.04,C.door,0,.25,d/2+.01);box(g,.2,.2,.04,C.teal,w*.3,h*.6,d/2+.01);
    g.position.set(x,G,z);g.rotation.y=ry;p.add(g);return g;}
  function critter(p,x,z,s,col,ry,tall){const g=new THREE.Group();
    box(g,.5,.24,.22,col,0,.3,0);box(g,.2,.2,.2,col,.3,.44,0);
    box(g,.06,tall?.14:.08,.05,col,.34,.58,.07);box(g,.06,tall?.14:.08,.05,col,.34,.58,-.07);
    [[.18,.07],[.18,-.07],[-.18,.07],[-.18,-.07]].forEach(a=>box(g,.07,.2,.07,col,a[0],.1,a[1]));
    box(g,.2,.06,.06,col,-.32,.4,0).rotation.z=-.6;
    hoppers.push({g,ph:(x*5.1+z*2.7)%6.28,ry});g.position.set(x,G,z);g.scale.setScalar(s);g.rotation.y=ry;p.add(g);}
  function person(p,x,z,col,ry=0,s=1,still=false){const g=new THREE.Group();g.scale.setScalar(s);
    walkers.push({g,x,z,h:ry*1.7+x,ph:(x*7.3+z*3.1)%6.28,sp:.55+((x*13+z*7)%5+5)%5*.07,amp:still?0:.34});
    cyl(g,.13,.17,.46,7,col,0,.27,0);ball(g,.13,0xe9b98f,0,.62,0);
    g.position.set(x,G,z);g.rotation.y=ry;p.add(g);}

  const props={
    animals(g){
      adobe(g,-1.2,-1.1,1.6,.9,1.2,C.adobe,.35);
      [-.2,.25,.7,1.15,1.6].forEach(x=>box(g,.07,.36,.07,C.wood,x,G+.18,-1.7));box(g,1.9,.06,.05,C.wood,.7,G+.28,-1.7);
      critter(g,.5,.2,1.15,0xc98f5a,-.5,false);critter(g,1.5,-.5,.8,0xf3e3c8,2.4,true);critter(g,-.6,1.1,.72,0x9a8f86,.9,true);
      cyl(g,.2,.16,.1,8,C.teal,1.2,G+.05,.5);
      person(g,-.3,.2,0x2f7f82,.6);saguaro(g,2.1,1.2,.95);mesa(g,-2,1.5,.7);
    },
    environment(g){
      palo(g,-1.5,-1,1.15);palo(g,.2,-1.7,.95);palo(g,1.6,-.6,1.05);saguaro(g,-2.1,.9);saguaro(g,2.2,1.1,.8);
      [[-1.2,1.5],[-.6,1.05],[.05,.75],[.7,.6],[1.3,.2]].forEach((a,i)=>{const s=box(g,.6,.04,.34,0xf5e6c4,a[0],G+.02,a[1]);s.rotation.y=.45-i*.05;s.castShadow=false;});
      cyl(g,.18,.14,.36,8,C.teal,-.1,G+.18,-.4);cyl(g,.2,.2,.05,8,C.cream,-.1,G+.38,-.4);
      mesa(g,.9,1.8,.75);person(g,.4,.2,0xc8694a,-.4);person(g,-.7,.45,0xe3b23c,.8);
    },
    food(g){
      adobe(g,-1.3,-1.2,1.7,.95,1.2,C.cream,.25);box(g,1.2,.08,.5,C.roof,-1.05,G+.78,-.42).rotation.y=.25;
      [[.9,-.6,0xd9703f],[1.5,-.3,0x9cbf5a],[1.1,.1,0xe3b23c]].forEach(a=>{box(g,.42,.3,.42,C.wood,a[0],G+.15,a[1]);
        [[-.1,-.1],[.1,-.08],[0,.1]].forEach(o=>ball(g,.1,a[2],a[0]+o[0],G+.36,a[1]+o[1]));});
      box(g,1.7,.16,.7,C.soil,-.6,G+.08,1.5);box(g,1.7,.16,.7,C.soil,1.1,G+.08,1.7).rotation.y=-.2;
      for(let i=0;i<5;i++){ball(g,.13,0x8fb86a,-1.25+i*.33,G+.24,1.5);ball(g,.11,0xa9c58a,-1.1+i*.33,G+.22,1.72);}
      person(g,.2,.5,0x2f7f82,.2);person(g,-.4,-.1,0xe3b23c,1.2);saguaro(g,2.3,.8,.85);
    },
    education(g){
      adobe(g,-.9,-1.2,2.2,1,1.2,C.adobe,.15);cyl(g,.03,.03,1.3,6,C.wood,.6,G+.65,-1.5);box(g,.36,.22,.02,C.teal,.8,G+1.15,-1.5);
      [[0xc8694a,0],[0x2f7f82,.1],[0xe3b23c,.2],[0x7cc6c9,.3]].forEach((b,i)=>box(g,.6,.1,.42,b[0],1.5,G+.05+b[1],.2).rotation.y=i*.25);
      const pencil=new THREE.Group();cyl(pencil,.09,.09,.9,6,C.gold,0,.55,0);cone(pencil,.09,.2,6,0xf3d9b0,0,1.1,0);cyl(pencil,.095,.095,.1,6,0xd98f7a,0,.05,0);
      pencil.position.set(2.1,G,-.8);pencil.rotation.z=-.25;g.add(pencil);
      box(g,.8,.06,.4,C.wood,-.2,G+.3,1.2);box(g,.06,.3,.06,C.wood,-.5,G+.15,1.2);box(g,.06,.3,.06,C.wood,.1,G+.15,1.2);
      person(g,-.2,.75,0x2f7f82,3.1);person(g,.5,1.5,0xe3b23c,2.6);person(g,-.9,1.6,0xd98f7a,2.2);
      palo(g,-2.2,.6,.9);saguaro(g,2,1.6,.75);
    },
    health(g){
      const c=adobe(g,-.9,-1.1,2,1.1,1.3,C.cream,.2);box(c,.5,.16,.04,C.teal,-.5,.8,.67);box(c,.16,.5,.04,C.teal,-.5,.8,.67);
      box(g,.9,.06,.3,C.wood,1.4,G+.28,.1);box(g,.9,.3,.05,C.wood,1.4,G+.42,-.05);box(g,.06,.26,.06,C.wood,1.05,G+.13,.1);box(g,.06,.26,.06,C.wood,1.75,G+.13,.1);
      palo(g,2,-1.2,1.1);palo(g,-2.1,1,.9);
      [[-.9,1.3],[-.4,1.6],[.2,1.8],[.8,1.75]].forEach((a,i)=>{const s=box(g,.5,.04,.3,0xf5e6c4,a[0],G+.02,a[1]);s.rotation.y=.5-i*.2;s.castShadow=false;});
      person(g,-.6,1.05,0xd98f7a,.9);person(g,.3,1.35,0x2f7f82,1.2);person(g,1.4,.45,0xe3b23c,3.3,1,true);saguaro(g,2.2,1.4,.8);
    },
    housing(g){
      const h=new THREE.Group();box(h,1.5,.8,1.2,C.adobe,0,.4,0);const r=cone(h,1.2,.65,4,C.roof,0,1.12,0);r.rotation.y=Math.PI/4;r.scale.z=.85;
      box(h,.28,.5,.04,C.door,0,.25,.61);box(h,.22,.22,.04,C.teal,.45,.5,.61);h.position.set(-1.3,G,-1);h.rotation.y=.3;g.add(h);
      const f=new THREE.Group();[[-.6,-.45],[.6,-.45],[-.6,.45],[.6,.45]].forEach(a=>box(f,.08,.85,.08,C.wood,a[0],.42,a[1]));
      box(f,1.3,.08,.08,C.wood,0,.86,-.45);box(f,1.3,.08,.08,C.wood,0,.86,.45);box(f,.08,.08,1,C.wood,-.6,.86,0);box(f,.08,.08,1,C.wood,.6,.86,0);
      box(f,1.4,.06,1.1,0xe3d2b0,0,.03,0);f.position.set(1.2,G,.2);f.rotation.y=-.2;g.add(f);
      for(let i=0;i<3;i++)box(g,.95,.08,.16,C.wood,-.4,G+.04+i*.085,1.6-i*.04).rotation.y=.2;
      person(g,.4,1.1,0xe3b23c,.4);person(g,1.9,1.2,0x2f7f82,-1);palo(g,-2.2,1.2,.9);saguaro(g,2.2,-1.3,.9);mesa(g,.3,-2,.6);
    },
    arts(g){
      const w=new THREE.Group();box(w,2.2,1.1,.16,C.cream,0,.55,0);
      [[-.75,.7,.5,.4,0xc8694a],[-.2,.5,.5,.6,0x2f7f82],[.35,.72,.45,.36,0xe3b23c],[.8,.45,.4,.5,0xb79ad1],[-.7,.3,.4,.3,0x7cc6c9]].forEach(a=>box(w,a[2],a[3],.04,a[4],a[0],a[1],.09));
      w.position.set(-1,G,-1.4);w.rotation.y=.3;g.add(w);
      const e=new THREE.Group();[[-.2,0,.12],[.2,0,.12],[0,0,-.2]].forEach(a=>{const l=cyl(e,.025,.025,.9,5,C.wood,a[0],.45,a[2]);});
      box(e,.5,.42,.04,0xfffaf0,0,.68,.14);box(e,.2,.16,.02,0xd98f7a,-.08,.72,.165);box(e,.14,.2,.02,0x7cc6c9,.12,.64,.165);
      e.position.set(.2,G,.3);e.rotation.y=-.5;g.add(e);
      cyl(g,1,1,.16,8,C.wood,1.5,G+.08,-.3);cyl(g,.03,.03,1.1,5,C.wood,.9,G+.6,-1);cyl(g,.03,.03,1.1,5,C.wood,2.2,G+.6,-.9);
      [0xc8694a,0xe3b23c,0x2f7f82,0xb79ad1,0xd98f7a].forEach((c,i)=>{const t=cone(g,.09,.18,3,c,1.02+i*.27,G+1.02,-.99+i*.02);t.rotation.x=Math.PI;});
      person(g,1.5,-.3,0xb79ad1,.4);person(g,-.2,.95,0xe3b23c,2.6);person(g,.9,1.5,0x2f7f82,3.4);saguaro(g,-2.2,.8,.9);palo(g,2,1.6,.85);
    }
  };


  function bench(p,x,z,ry=0){const b=new THREE.Group();box(b,.9,.06,.3,C.wood,0,.28,0);box(b,.9,.3,.05,C.wood,0,.42,-.15);box(b,.06,.26,.06,C.wood,-.35,.13,0);box(b,.06,.26,.06,C.wood,.35,.13,0);
    b.position.set(x,G,z);b.rotation.y=ry;p.add(b);}
  function picnic(p,x,z,ry=0){const b=new THREE.Group();box(b,1,.06,.5,C.wood,0,.4,0);box(b,1,.05,.16,C.wood,0,.22,.42);box(b,1,.05,.16,C.wood,0,.22,-.42);
    box(b,.07,.4,.7,C.wood,-.38,.2,0);box(b,.07,.4,.7,C.wood,.38,.2,0);b.position.set(x,G,z);b.rotation.y=ry;p.add(b);}
  function path(p,pts){pts.forEach((a,i)=>{const s=box(p,.5,.04,.3,0xf5e6c4,a[0],G+.02,a[1]);s.rotation.y=.5-i*.2;s.castShadow=false;});}
  Object.assign(props,{
    youth(g){
      const sw=new THREE.Group();[[-.7,-.3],[-.7,.3],[.7,-.3],[.7,.3]].forEach(a=>box(sw,.07,1.1,.07,C.wood,a[0],.55,a[1]));box(sw,1.6,.07,.07,C.wood,0,1.12,0);
      [-.3,.3].forEach(x=>{box(sw,.02,.72,.02,C.cream,x-.1,.75,0);box(sw,.02,.72,.02,C.cream,x+.1,.75,0);box(sw,.28,.04,.16,C.teal,x,.38,0);});
      sw.position.set(-1.2,G,-1.2);sw.rotation.y=.3;g.add(sw);
      const sl=new THREE.Group();[[-.2,-.2],[.2,-.2],[-.2,.2],[.2,.2]].forEach(a=>box(sl,.06,.75,.06,C.wood,a[0],.37,a[1]));box(sl,.55,.06,.55,C.roof,0,.76,0);
      const ch=box(sl,1.2,.05,.4,C.gold,.72,.4,0);ch.rotation.z=-.62;sl.position.set(1.1,G,-.9);sl.rotation.y=-.4;g.add(sl);
      box(g,1.2,.1,1.2,C.wood,-.3,G+.05,1.3);box(g,1.04,.11,1.04,0xf7e7c2,-.3,G+.055,1.3).castShadow=false;
      ball(g,.16,C.roof,.9,G+.16,.7);ball(g,.12,C.teal,-.1,G+.2,1.2);
      person(g,-.7,1.2,0xe3b23c,.8,.75);person(g,.1,.3,0xd98f7a,2,.75);person(g,1.5,.9,0x2f7f82,3.6,.75);person(g,-.9,.1,0x2f7f82,.4);
      palo(g,2.1,-1.5,.9);saguaro(g,-2.3,.9,.8);
    },
    seniors(g){
      const z=new THREE.Group();cyl(z,1.05,1.05,.1,6,C.wood,0,.05,0);
      for(let i=0;i<6;i++){const a=i/6*Math.PI*2;cyl(z,.05,.05,.95,6,C.cream,Math.sin(a)*.85,.55,Math.cos(a)*.85);}
      cone(z,1.3,.55,6,C.roof,0,1.3,0);cyl(z,.3,.3,.05,8,C.cream,0,.45,0);cyl(z,.05,.05,.4,6,C.wood,0,.25,0);
      z.position.set(-1,G,-1);g.add(z);
      person(g,-1.4,-.8,0x9db7d5,1.2);person(g,-.6,-1.2,0xe3b23c,4.2);
      bench(g,1.4,.3,-.5);person(g,1.25,.55,0xd98f7a,-.5,1,true);
      path(g,[[-.6,.3],[-.1,.7],[.5,1],[1.1,1.1]]);
      person(g,.2,1.4,0x2f7f82,1.2);person(g,.6,1.5,0x9db7d5,1.2,.9);
      palo(g,1.9,-1.4,1.1);palo(g,-2.2,1.2,.9);saguaro(g,2.2,1.5,.75);
    },
    veterans(g){
      adobe(g,-1.1,-1.2,1.9,1,1.2,C.adobe,.2);
      cyl(g,.035,.035,2,6,C.cream,1,G+1,-1.2);box(g,.55,.32,.02,C.teal,1.29,G+1.8,-1.2);ball(g,.06,C.gold,1,G+2.03,-1.2);
      box(g,.9,.14,.9,0xe6dccb,1,G+.07,.4);box(g,.6,.6,.6,0xd9cdbb,1,G+.44,.4);
      add(g,new THREE.OctahedronGeometry(.2),C.gold,1,G+.98,.4);
      [-.9,-.4,.1].forEach(x=>box(g,.26,.34,.1,0xe6dccb,x,G+.17,1.5));
      person(g,.2,.6,0x6f8f72,1.4);person(g,1.8,1,0x2f7f82,-1.2);person(g,-.4,.9,0xe3b23c,1.2);
      saguaro(g,-2.2,.7,.95);saguaro(g,2.2,-.6,.8);mesa(g,-1.6,1.9,.6);
    },
    disability(g){
      const c=adobe(g,-.8,-1.3,2,1,1.2,C.cream,.1);
      const r=box(g,1.5,.05,.5,0xe3d2b0,-.55,G+.12,-.25);r.rotation.x=.16;r.rotation.y=.1+Math.PI/2;
      path(g,[[-.4,.6],[.1,.95],[.7,1.2],[1.3,1.25]]);
      const w=new THREE.Group();box(w,.26,.06,.26,C.teal,0,.22,0);box(w,.26,.26,.05,C.teal,0,.36,-.13);
      [-.16,.16].forEach(x=>{const k=cyl(w,.17,.17,.04,10,0x3c4a4a,x,.17,0);k.rotation.z=Math.PI/2;});
      cyl(w,.11,.14,.32,7,0xe3b23c,0,.42,.02);ball(w,.12,0xe9b98f,0,.7,.02);
      w.position.set(.3,G,.55);w.rotation.y=.9;g.add(w);
      person(g,.85,.75,0x2f7f82,-2);person(g,-1,.9,0xd98f7a,1.2);
      bench(g,1.7,-.4,-.9);ball(g,.2,C.gold,-1.5,G+.2,1.5);cyl(g,.04,.04,1,6,C.wood,2,G+.5,1.2);cyl(g,.26,.26,.04,10,C.roof,2,G+1,1.2).rotation.x=Math.PI/2;
      palo(g,-2.2,.2,.95);saguaro(g,1.9,1.9,.7);
    },
    community(g){
      cyl(g,.75,.8,.26,8,C.adobe2,0,G+.13,-.1);cyl(g,.6,.6,.05,8,0x9fdcd6,0,G+.27,-.1).castShadow=false;cyl(g,.08,.1,.5,6,C.adobe,0,G+.45,-.1);ball(g,.13,C.adobe2,0,G+.75,-.1);
      picnic(g,-1.6,-1.2,.4);picnic(g,1.6,1.1,-.3);
      const b=new THREE.Group();box(b,.06,.9,.06,C.wood,-.45,.45,0);box(b,.06,.9,.06,C.wood,.45,.45,0);box(b,.95,.55,.05,C.cream,0,.68,0);
      [[-.25,.75,0xc8694a],[.05,.62,0x2f7f82],[.3,.78,0xe3b23c],[-.2,.55,0xb79ad1]].forEach(a=>box(b,.2,.16,.02,a[2],a[0],a[1],.035));
      b.position.set(1.5,G,-1.5);b.rotation.y=-.5;g.add(b);
      person(g,-1.2,-.7,0xe08e79,.6);person(g,-1.9,-1.6,0x2f7f82,3.6);person(g,1.1,.7,0xe3b23c,.3);person(g,.9,-1,0xd98f7a,-.6);person(g,-.6,1.2,0x2f7f82,2.4,.75);
      palo(g,-1.9,1.4,1);saguaro(g,2.3,-.2,.8);
    }
  });

  /* islands */
  /* one island per entry in data/islands.json: colors, prop set and grid cell all come from there */
  props.generic=function(g){adobe(g,-1,-1.1,1.6,.9,1.2,C.adobe,.25);palo(g,1.7,-1.1,1);palo(g,-2,1.1,.9);
    person(g,.3,.4,0x2f7f82,.5);person(g,1.1,1.2,0xe3b23c,2.4);person(g,-.6,1.3,0xd98f7a,1.2);};
  const islands=[];
  VI.islands.forEach(cause=>{
    const q=cause.cell;
    const g=new THREE.Group();
    g.position.set(S*Math.sqrt(3)*(q[0]+q[1]/2-1/3),0,S*1.5*(q[1]-1));
    cyl(g,R,R*.8,1.7,6,C.sand,0,-.85,0);
    const top=cyl(g,R*.94,R*.94,G,6,new THREE.Color(cause.ground).getHex(),0,G/2,0);top.castShadow=false;
    const ring=cyl(g,R*.97,R*.97,.05,6,new THREE.Color(cause.color).getHex(),0,.02,0);ring.castShadow=false;
    const foam=new THREE.Mesh(new THREE.CylinderGeometry(R*1.07,R*1.07,.04,6),new THREE.MeshBasicMaterial({color:0xe9f7f1,transparent:true,opacity:.55}));
    foam.position.y=WATER+.03;g.add(foam);
    (props[cause.props]||props.generic)(g);
    const flags=new THREE.Group();g.add(flags);
    g.traverse(o=>{o.userData.cause=cause.id;});
    scene.add(g);
    const el=document.createElement('button');el.type='button';el.className='vi-lbl';
    el.addEventListener('click',()=>VI.select(cause.id,{focus:true}));
    el.addEventListener('pointerenter',()=>{hover=cause.id;});el.addEventListener('pointerleave',()=>{hover=null;});
    labelsEl.appendChild(el);
    islands.push({cause,g,flags,el,lift:0,scale:1,home:g.position.clone(),foam});
  });

  const water=new THREE.Mesh(new THREE.PlaneGeometry(600,600),new THREE.MeshBasicMaterial({color:0x9fdcd6}));
  water.rotation.x=-Math.PI/2;water.position.y=WATER;scene.add(water);
  const shade=new THREE.Mesh(new THREE.PlaneGeometry(120,120),new THREE.ShadowMaterial({opacity:.16,color:0x1d6f73}));
  shade.rotation.x=-Math.PI/2;shade.position.y=WATER+.01;shade.receiveShadow=true;scene.add(shade);

  /* a few islets and clouds for a lived-in feel */
  [[-27,-13,1.4],[26,13,1.1],[-24,15,.9],[28,-13,1.6],[3,-21,1]].forEach(a=>{const g=new THREE.Group();
    cyl(g,a[2],a[2]*.75,.9,6,C.sand,0,WATER+.3,0);if(a[2]>1){const s=new THREE.Group();g.add(s);s.position.y=WATER+.55;saguaro(s,0,0,.8);}else mesa(g,0,0,.01);
    g.position.set(a[0],0,a[1]);scene.add(g);});
  const stars=[];
  {const sh=new THREE.Shape();for(let i=0;i<10;i++){const r=i%2?.46:1,a=i/10*Math.PI*2+Math.PI/2;sh[i?'lineTo':'moveTo'](Math.cos(a)*r,Math.sin(a)*r);}sh.closePath();
   const geo=new THREE.ExtrudeGeometry(sh,{depth:.3,bevelEnabled:true,bevelSize:.1,bevelThickness:.1,bevelSegments:1});geo.center();
   const gold=new THREE.MeshLambertMaterial({color:0xf4c95a,emissive:0xa86a10,emissiveIntensity:.35,flatShading:true});
   const pale=new THREE.MeshLambertMaterial({color:0xfbe3a0,emissive:0xb07a20,emissiveIntensity:.3,flatShading:true});
   [[-23,3,-4,1.2],[-20,4,-15,.9],[-9,4,-18,.8],[9,3.5,-17,1],[21,4,-14,.8],[21.5,3,-3,1.1],[21.5,2.5,5,.8],[-22,2.5,6,.8],[-19,1.8,11.5,.6],[21,1.8,11.5,.6],[0,5,-21,.6],[-27,3,-10,.6]]
   .forEach((a,i)=>{const m=new THREE.Mesh(geo,i%3===2?pale:gold);m.position.set(a[0],a[1],a[2]);m.scale.setScalar(a[3]);m.rotation.set(-.8,0,.15*(i%3-1));
     scene.add(m);stars.push({m,y:a[1],ph:i*1.3,sp:.25+(i%4)*.06});});}

  /* flags = nearby events */
  const poleGeo=new THREE.CylinderGeometry(.025,.025,.9,5),flagGeo=new THREE.BoxGeometry(.34,.22,.02);
  function drawFlags(){
    islands.forEach(it=>{
      it.flags.clear();
      const n=Math.min(8,VI.eventsFor(it.cause.id).near.length);
      for(let i=0;i<n;i++){const a=i/8*Math.PI*2+.4,x=Math.sin(a)*3.05,z=Math.cos(a)*3.05;
        const p=new THREE.Mesh(poleGeo,mat(C.wood));p.position.set(x,G+.45,z);p.castShadow=true;p.userData.cause=it.cause.id;
        const f=new THREE.Mesh(flagGeo,mat(i%2?C.roof:C.gold));f.position.set(x+.19,G+.78,z);f.castShadow=true;f.userData.cause=it.cause.id;
        it.flags.add(p,f);}
      {const n=VI.countText(it.cause.id);it.el.textContent=it.cause.name;if(n){const s=document.createElement('small');s.textContent=n;it.el.append(s);}}
    });
  }

  /* camera */
  const controls=new OrbitControls(camera,canvas);
  Object.assign(controls,{enablePan:false,enableZoom:false,enableDamping:true,dampingFactor:.08,rotateSpeed:.5,minPolarAngle:.45,maxPolarAngle:1.2});
  const homeDir=new THREE.Vector3(0,.74,.67).normalize(), sideDir=new THREE.Vector3(.67,.74,0).normalize(), nearDir=new THREE.Vector3(0,.6,.8).normalize();
  let tw=null,hover=null,current=null;
  const topEl=document.getElementById('vi-top'),panelEl=document.getElementById('vi-panel');
  const off={x:0,y:0,tx:0,ty:0};
  /* layout numbers the frame loop needs, read when the layout can change (resize, panel open or close), not every frame */
  const desktop=matchMedia('(min-width: 920px)'); /* same breakpoint as islands.css: panel on the right, or a bottom sheet */
  let W=0,H=0,topBox=null;
  function measure(){const sr=sceneEl.getBoundingClientRect(),tr=topEl.getBoundingClientRect();W=sceneEl.clientWidth;H=sceneEl.clientHeight;
    topBox=tr.height?{left:tr.left-sr.left,right:tr.right-sr.left,top:tr.top-sr.top,bottom:tr.bottom-sr.top}:null;}
  /* the part of the scene not covered by the title block or the panel; the camera frames the islands inside it */
  function insets(id){const w=W,h=H,desk=desktop.matches;
    const top=(topBox&&(desk||!id))?Math.min(topBox.bottom,h*.5):0;
    const right=(id&&desk)?panelEl.offsetWidth+32:0,bottom=(id&&!desk)?Math.min(panelEl.offsetHeight||h*.5,h*.56):(desk?44:112);
    return {w,h,top,right,bottom,aw:Math.max(120,w-right),ah:Math.max(120,h-top-bottom)};}
  function view(id){
    const n=insets(id),tf=Math.tan(THREE.MathUtils.degToRad(camera.fov/2)),hf=tf*n.aw/n.h,vs=n.h/n.ah;
    off.tx=n.right/2;off.ty=(n.bottom-n.top)/2;
    if(!id){if(n.aw/n.ah<1){const t=new THREE.Vector3(0,0,0),d=Math.max(54*vs,13/hf);return {t,p:t.clone().addScaledVector(sideDir,d)};}
      const t=new THREE.Vector3(0,0,.8),d=Math.max(40*vs,21/hf);return {t,p:t.clone().addScaledVector(homeDir,d)};}
    const it=islands.find(i=>i.cause.id===id),t=it.home.clone();t.y=.5;
    const d=Math.max(15.5*vs,(R*1.3)/hf);return {t,p:t.clone().addScaledVector(nearDir,d)};
  }
  function fly(id,instant){
    const v=view(id);
    if(instant||reduce){off.x=off.tx;off.y=off.ty;camera.position.copy(v.p);controls.target.copy(v.t);controls.update();tw=null;controls.enabled=true;return;}
    tw={t0:performance.now(),p0:camera.position.clone(),q0:controls.target.clone(),p1:v.p,q1:v.t};controls.enabled=false;
  }
  function sync(st){
    drawFlags();
    measure();
    if(st.cause!==current){current=st.cause;fly(current,false);}
    backBtn.hidden=!current;hint.hidden=!!current;
    islands.forEach(it=>{it.el.classList.toggle('dim',!!current);});
  }
  VI.onUpdate(sync);
  /* app.js returns keyboard focus to an island's button when its panel closes; labels are hidden while a panel is open */
  VI.labelFor=id=>{const el=islands.find(i=>i.cause.id===id).el;el.style.visibility='visible';return el;};

  /* pointer */
  const ray=new THREE.Raycaster(),ptr=new THREE.Vector2();let down=null;
  function pick(e){const r=canvas.getBoundingClientRect();ptr.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);
    ray.setFromCamera(ptr,camera);const h=ray.intersectObjects(islands.map(i=>i.g),true);return h.length?h[0].object.userData.cause:null;}
  canvas.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'){hover=down?null:pick(e);canvas.style.cursor=hover?'pointer':'grab';}});
  canvas.addEventListener('pointerleave',()=>{hover=null;});
  canvas.addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY];});
  canvas.addEventListener('pointerup',e=>{if(!down)return;const moved=Math.hypot(e.clientX-down[0],e.clientY-down[1]);down=null;
    if(moved<7){const id=pick(e);if(id&&id!==current)VI.select(id,{focus:true});}});
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();VI.mode3d(false);});

  /* size */
  function resize(){measure();const w=W,h=H;if(!w||!h)return;
    renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
    controls.minDistance=8;controls.maxDistance=500;
    fly(current,true);}
  new ResizeObserver(resize).observe(sceneEl);

  /* loop */
  let visible=true;new IntersectionObserver(a=>{visible=a[0].isIntersecting;}).observe(sceneEl);
  const v3=new THREE.Vector3(),ease=k=>k<.5?4*k*k*k:1-Math.pow(-2*k+2,3)/2;let last=performance.now();
  function frame(now){
    requestAnimationFrame(frame);
    if(document.hidden||!visible||stage.classList.contains('no3d'))return;
    const dt=Math.min(.05,(now-last)/1000);last=now;
    if(tw){const k=Math.min(1,(now-tw.t0)/850),e=ease(k);camera.position.lerpVectors(tw.p0,tw.p1,e);controls.target.lerpVectors(tw.q0,tw.q1,e);camera.lookAt(controls.target);
      if(k>=1){tw=null;controls.enabled=true;controls.update();}}
    else controls.update();
    {const k=reduce?1:Math.min(1,dt*6);off.x+=(off.tx-off.x)*k;off.y+=(off.ty-off.y)*k;camera.setViewOffset(W,H,off.x,off.y,W,H);}
    if(!reduce){const t=now/1000;
      stars.forEach(o=>{o.m.position.y=o.y+Math.sin(t*o.sp*2+o.ph)*.35;o.m.rotation.y=Math.sin(t*o.sp+o.ph)*.7;});
      walkers.forEach(o=>{const k=Math.sin(t*o.sp+o.ph)*o.amp;o.g.position.x=o.x+Math.cos(o.h)*k;o.g.position.z=o.z+Math.sin(o.h)*k;
        o.g.position.y=G+(o.amp?Math.abs(Math.sin(t*o.sp*5+o.ph))*.05:0);o.g.rotation.z=Math.sin(t*o.sp*5+o.ph)*.05;});
      hoppers.forEach(o=>{const k=Math.sin(t*1.3+o.ph);o.g.position.y=G+Math.max(0,k-.6)*.3;o.g.rotation.y=o.ry+Math.sin(t*.6+o.ph)*.35;});}
    const w=W,h=H;
    /* stars stay out of the title area: one that drifts behind the heading or the controls is hidden */
    {const b=topBox,pad=34;
     stars.forEach(o=>{v3.copy(o.m.position).project(camera);const x=(v3.x*.5+.5)*w,y=(-v3.y*.5+.5)*h;
       o.m.visible=!(b&&x>b.left-pad&&x<b.right+pad&&y>b.top-pad&&y<b.bottom+pad);});}
    islands.forEach(it=>{
      const sel=it.cause.id===current,hot=it.cause.id===hover&&!sel;
      const L=sel?.35:hot?.28:0,Sc=sel?1.06:1,k=reduce?1:Math.min(1,dt*9);
      it.lift+=(L-it.lift)*k;it.scale+=(Sc-it.scale)*k;
      it.g.position.y=it.lift;it.g.scale.setScalar(it.scale);it.foam.position.y=WATER+.03-it.lift;
      it.el.classList.toggle('hot',hot);
      v3.set(it.home.x,sel?3.6:2.9,it.home.z-(sel?1.5:0)).project(camera);
      const x=(v3.x*.5+.5)*w,y=(-v3.y*.5+.5)*h;
      it.el.style.transform='translate(-50%,-50%) translate('+x.toFixed(1)+'px,'+y.toFixed(1)+'px)';
      it.el.style.visibility=(v3.z<1&&!current)?'visible':'hidden';
    });
    renderer.render(scene,camera);
  }
  resize();sync(VI.state);requestAnimationFrame(frame);
  return true;
}
