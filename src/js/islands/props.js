// /volunteer.html, 3D map: what stands on each island. One function per prop set; data/islands.json picks a set
// by name ("props": "food"). Each function receives the island's group and places pieces from kit.js on it.
// Positions are in island units: the island is a hexagon about 4 units from center to corner, x to the right,
// z toward the viewer. The numbers come from docs/volunteer-islands-prototype.html and define the look.
import * as THREE from 'three';

export function createProps(kit) {
  const { add, box, cyl, cone, ball, G, C, saguaro, palo, mesa, adobe, critter, person, bench, picnic, path } = kit;
  const props = {};

  props.animals=function(g){
    adobe(g,-1.2,-1.1,1.6,.9,1.2,C.adobe,.35);
    [-.2,.25,.7,1.15,1.6].forEach(x=>box(g,.07,.36,.07,C.wood,x,G+.18,-1.7));
    box(g,1.9,.06,.05,C.wood,.7,G+.28,-1.7);
    critter(g,.5,.2,1.15,0xc98f5a,-.5,false);
    critter(g,1.5,-.5,.8,0xf3e3c8,2.4,true);
    critter(g,-.6,1.1,.72,0x9a8f86,.9,true);
    cyl(g,.2,.16,.1,8,C.teal,1.2,G+.05,.5);
    person(g,-.3,.2,0x2f7f82,.6);
    saguaro(g,2.1,1.2,.95);
    mesa(g,-2,1.5,.7);
  };

  props.environment=function(g){
    palo(g,-1.5,-1,1.15);
    palo(g,.2,-1.7,.95);
    palo(g,1.6,-.6,1.05);
    saguaro(g,-2.1,.9);
    saguaro(g,2.2,1.1,.8);
    [[-1.2,1.5],[-.6,1.05],[.05,.75],[.7,.6],[1.3,.2]].forEach((a,i)=>{
      const s=box(g,.6,.04,.34,0xf5e6c4,a[0],G+.02,a[1]);
      s.rotation.y=.45-i*.05;
      s.castShadow=false;
    });
    cyl(g,.18,.14,.36,8,C.teal,-.1,G+.18,-.4);
    cyl(g,.2,.2,.05,8,C.cream,-.1,G+.38,-.4);
    mesa(g,.9,1.8,.75);
    person(g,.4,.2,0xc8694a,-.4);
    person(g,-.7,.45,0xe3b23c,.8);
  };

  props.food=function(g){
    adobe(g,-1.3,-1.2,1.7,.95,1.2,C.cream,.25);
    box(g,1.2,.08,.5,C.roof,-1.05,G+.78,-.42).rotation.y=.25;
    [[.9,-.6,0xd9703f],[1.5,-.3,0x9cbf5a],[1.1,.1,0xe3b23c]].forEach(a=>{
      box(g,.42,.3,.42,C.wood,a[0],G+.15,a[1]);
      [[-.1,-.1],[.1,-.08],[0,.1]].forEach(o=>ball(g,.1,a[2],a[0]+o[0],G+.36,a[1]+o[1]));
    });
    box(g,1.7,.16,.7,C.soil,-.6,G+.08,1.5);
    box(g,1.7,.16,.7,C.soil,1.1,G+.08,1.7).rotation.y=-.2;
    for(let i=0;i<5;i++){
      ball(g,.13,0x8fb86a,-1.25+i*.33,G+.24,1.5);
      ball(g,.11,0xa9c58a,-1.1+i*.33,G+.22,1.72);
    }
    person(g,.2,.5,0x2f7f82,.2);
    person(g,-.4,-.1,0xe3b23c,1.2);
    saguaro(g,2.3,.8,.85);
  };

  props.education=function(g){
    adobe(g,-.9,-1.2,2.2,1,1.2,C.adobe,.15);
    cyl(g,.03,.03,1.3,6,C.wood,.6,G+.65,-1.5);
    box(g,.36,.22,.02,C.teal,.8,G+1.15,-1.5);
    [[0xc8694a,0],[0x2f7f82,.1],[0xe3b23c,.2],[0x7cc6c9,.3]].forEach((b,i)=>box(g,.6,.1,.42,b[0],1.5,G+.05+b[1],.2).rotation.y=i*.25);
    const pencil=new THREE.Group();
    cyl(pencil,.09,.09,.9,6,C.gold,0,.55,0);
    cone(pencil,.09,.2,6,0xf3d9b0,0,1.1,0);
    cyl(pencil,.095,.095,.1,6,0xd98f7a,0,.05,0);
    pencil.position.set(2.1,G,-.8);
    pencil.rotation.z=-.25;
    g.add(pencil);
    box(g,.8,.06,.4,C.wood,-.2,G+.3,1.2);
    box(g,.06,.3,.06,C.wood,-.5,G+.15,1.2);
    box(g,.06,.3,.06,C.wood,.1,G+.15,1.2);
    person(g,-.2,.75,0x2f7f82,3.1);
    person(g,.5,1.5,0xe3b23c,2.6);
    person(g,-.9,1.6,0xd98f7a,2.2);
    palo(g,-2.2,.6,.9);
    saguaro(g,2,1.6,.75);
  };

  props.health=function(g){
    const c=adobe(g,-.9,-1.1,2,1.1,1.3,C.cream,.2);
    box(c,.5,.16,.04,C.teal,-.5,.8,.67);
    box(c,.16,.5,.04,C.teal,-.5,.8,.67);
    box(g,.9,.06,.3,C.wood,1.4,G+.28,.1);
    box(g,.9,.3,.05,C.wood,1.4,G+.42,-.05);
    box(g,.06,.26,.06,C.wood,1.05,G+.13,.1);
    box(g,.06,.26,.06,C.wood,1.75,G+.13,.1);
    palo(g,2,-1.2,1.1);
    palo(g,-2.1,1,.9);
    [[-.9,1.3],[-.4,1.6],[.2,1.8],[.8,1.75]].forEach((a,i)=>{
      const s=box(g,.5,.04,.3,0xf5e6c4,a[0],G+.02,a[1]);
      s.rotation.y=.5-i*.2;
      s.castShadow=false;
    });
    person(g,-.6,1.05,0xd98f7a,.9);
    person(g,.3,1.35,0x2f7f82,1.2);
    person(g,1.4,.45,0xe3b23c,3.3,1,true);
    saguaro(g,2.2,1.4,.8);
  };

  props.housing=function(g){
    const h=new THREE.Group();
    box(h,1.5,.8,1.2,C.adobe,0,.4,0);
    const r=cone(h,1.2,.65,4,C.roof,0,1.12,0);
    r.rotation.y=Math.PI/4;
    r.scale.z=.85;
    box(h,.28,.5,.04,C.door,0,.25,.61);
    box(h,.22,.22,.04,C.teal,.45,.5,.61);
    h.position.set(-1.3,G,-1);
    h.rotation.y=.3;
    g.add(h);
    const f=new THREE.Group();
    [[-.6,-.45],[.6,-.45],[-.6,.45],[.6,.45]].forEach(a=>box(f,.08,.85,.08,C.wood,a[0],.42,a[1]));
    box(f,1.3,.08,.08,C.wood,0,.86,-.45);
    box(f,1.3,.08,.08,C.wood,0,.86,.45);
    box(f,.08,.08,1,C.wood,-.6,.86,0);
    box(f,.08,.08,1,C.wood,.6,.86,0);
    box(f,1.4,.06,1.1,0xe3d2b0,0,.03,0);
    f.position.set(1.2,G,.2);
    f.rotation.y=-.2;
    g.add(f);
    for(let i=0;i<3;i++)box(g,.95,.08,.16,C.wood,-.4,G+.04+i*.085,1.6-i*.04).rotation.y=.2;
    person(g,.4,1.1,0xe3b23c,.4);
    person(g,1.9,1.2,0x2f7f82,-1);
    palo(g,-2.2,1.2,.9);
    saguaro(g,2.2,-1.3,.9);
    mesa(g,.3,-2,.6);
  };

  props.arts=function(g){
    const w=new THREE.Group();
    box(w,2.2,1.1,.16,C.cream,0,.55,0);
    [[-.75,.7,.5,.4,0xc8694a],[-.2,.5,.5,.6,0x2f7f82],[.35,.72,.45,.36,0xe3b23c],[.8,.45,.4,.5,0xb79ad1],[-.7,.3,.4,.3,0x7cc6c9]].forEach(a=>box(w,a[2],a[3],.04,a[4],a[0],a[1],.09));
    w.position.set(-1,G,-1.4);
    w.rotation.y=.3;
    g.add(w);
    const e=new THREE.Group();
    [[-.2,0,.12],[.2,0,.12],[0,0,-.2]].forEach(a=>{
      const l=cyl(e,.025,.025,.9,5,C.wood,a[0],.45,a[2]);
    });
    box(e,.5,.42,.04,0xfffaf0,0,.68,.14);
    box(e,.2,.16,.02,0xd98f7a,-.08,.72,.165);
    box(e,.14,.2,.02,0x7cc6c9,.12,.64,.165);
    e.position.set(.2,G,.3);
    e.rotation.y=-.5;
    g.add(e);
    cyl(g,1,1,.16,8,C.wood,1.5,G+.08,-.3);
    cyl(g,.03,.03,1.1,5,C.wood,.9,G+.6,-1);
    cyl(g,.03,.03,1.1,5,C.wood,2.2,G+.6,-.9);
    [0xc8694a,0xe3b23c,0x2f7f82,0xb79ad1,0xd98f7a].forEach((c,i)=>{
      const t=cone(g,.09,.18,3,c,1.02+i*.27,G+1.02,-.99+i*.02);
      t.rotation.x=Math.PI;
    });
    person(g,1.5,-.3,0xb79ad1,.4);
    person(g,-.2,.95,0xe3b23c,2.6);
    person(g,.9,1.5,0x2f7f82,3.4);
    saguaro(g,-2.2,.8,.9);
    palo(g,2,1.6,.85);
  };

  props.youth=function(g){
    const sw=new THREE.Group();
    [[-.7,-.3],[-.7,.3],[.7,-.3],[.7,.3]].forEach(a=>box(sw,.07,1.1,.07,C.wood,a[0],.55,a[1]));
    box(sw,1.6,.07,.07,C.wood,0,1.12,0);
    [-.3,.3].forEach(x=>{
      box(sw,.02,.72,.02,C.cream,x-.1,.75,0);
      box(sw,.02,.72,.02,C.cream,x+.1,.75,0);
      box(sw,.28,.04,.16,C.teal,x,.38,0);
    });
    sw.position.set(-1.2,G,-1.2);
    sw.rotation.y=.3;
    g.add(sw);
    const sl=new THREE.Group();
    [[-.2,-.2],[.2,-.2],[-.2,.2],[.2,.2]].forEach(a=>box(sl,.06,.75,.06,C.wood,a[0],.37,a[1]));
    box(sl,.55,.06,.55,C.roof,0,.76,0);
    const ch=box(sl,1.2,.05,.4,C.gold,.72,.4,0);
    ch.rotation.z=-.62;
    sl.position.set(1.1,G,-.9);
    sl.rotation.y=-.4;
    g.add(sl);
    box(g,1.2,.1,1.2,C.wood,-.3,G+.05,1.3);
    box(g,1.04,.11,1.04,0xf7e7c2,-.3,G+.055,1.3).castShadow=false;
    ball(g,.16,C.roof,.9,G+.16,.7);
    ball(g,.12,C.teal,-.1,G+.2,1.2);
    person(g,-.7,1.2,0xe3b23c,.8,.75);
    person(g,.1,.3,0xd98f7a,2,.75);
    person(g,1.5,.9,0x2f7f82,3.6,.75);
    person(g,-.9,.1,0x2f7f82,.4);
    palo(g,2.1,-1.5,.9);
    saguaro(g,-2.3,.9,.8);
  };

  props.seniors=function(g){
    const z=new THREE.Group();
    cyl(z,1.05,1.05,.1,6,C.wood,0,.05,0);
    for(let i=0;i<6;i++){
      const a=i/6*Math.PI*2;
      cyl(z,.05,.05,.95,6,C.cream,Math.sin(a)*.85,.55,Math.cos(a)*.85);
    }
    cone(z,1.3,.55,6,C.roof,0,1.3,0);
    cyl(z,.3,.3,.05,8,C.cream,0,.45,0);
    cyl(z,.05,.05,.4,6,C.wood,0,.25,0);
    z.position.set(-1,G,-1);
    g.add(z);
    person(g,-1.4,-.8,0x9db7d5,1.2);
    person(g,-.6,-1.2,0xe3b23c,4.2);
    bench(g,1.4,.3,-.5);
    person(g,1.25,.55,0xd98f7a,-.5,1,true);
    path(g,[[-.6,.3],[-.1,.7],[.5,1],[1.1,1.1]]);
    person(g,.2,1.4,0x2f7f82,1.2);
    person(g,.6,1.5,0x9db7d5,1.2,.9);
    palo(g,1.9,-1.4,1.1);
    palo(g,-2.2,1.2,.9);
    saguaro(g,2.2,1.5,.75);
  };

  props.veterans=function(g){
    adobe(g,-1.1,-1.2,1.9,1,1.2,C.adobe,.2);
    cyl(g,.035,.035,2,6,C.cream,1,G+1,-1.2);
    box(g,.55,.32,.02,C.teal,1.29,G+1.8,-1.2);
    ball(g,.06,C.gold,1,G+2.03,-1.2);
    box(g,.9,.14,.9,0xe6dccb,1,G+.07,.4);
    box(g,.6,.6,.6,0xd9cdbb,1,G+.44,.4);
    add(g,new THREE.OctahedronGeometry(.2),C.gold,1,G+.98,.4);
    [-.9,-.4,.1].forEach(x=>box(g,.26,.34,.1,0xe6dccb,x,G+.17,1.5));
    person(g,.2,.6,0x6f8f72,1.4);
    person(g,1.8,1,0x2f7f82,-1.2);
    person(g,-.4,.9,0xe3b23c,1.2);
    saguaro(g,-2.2,.7,.95);
    saguaro(g,2.2,-.6,.8);
    mesa(g,-1.6,1.9,.6);
  };

  props.disability=function(g){
    const c=adobe(g,-.8,-1.3,2,1,1.2,C.cream,.1);
    const r=box(g,1.5,.05,.5,0xe3d2b0,-.55,G+.12,-.25);
    r.rotation.x=.16;
    r.rotation.y=.1+Math.PI/2;
    path(g,[[-.4,.6],[.1,.95],[.7,1.2],[1.3,1.25]]);
    const w=new THREE.Group();
    box(w,.26,.06,.26,C.teal,0,.22,0);
    box(w,.26,.26,.05,C.teal,0,.36,-.13);
    [-.16,.16].forEach(x=>{
      const k=cyl(w,.17,.17,.04,10,0x3c4a4a,x,.17,0);
      k.rotation.z=Math.PI/2;
    });
    cyl(w,.11,.14,.32,7,0xe3b23c,0,.42,.02);
    ball(w,.12,0xe9b98f,0,.7,.02);
    w.position.set(.3,G,.55);
    w.rotation.y=.9;
    g.add(w);
    person(g,.85,.75,0x2f7f82,-2);
    person(g,-1,.9,0xd98f7a,1.2);
    bench(g,1.7,-.4,-.9);
    ball(g,.2,C.gold,-1.5,G+.2,1.5);
    cyl(g,.04,.04,1,6,C.wood,2,G+.5,1.2);
    cyl(g,.26,.26,.04,10,C.roof,2,G+1,1.2).rotation.x=Math.PI/2;
    palo(g,-2.2,.2,.95);
    saguaro(g,1.9,1.9,.7);
  };

  props.community=function(g){
    cyl(g,.75,.8,.26,8,C.adobe2,0,G+.13,-.1);
    cyl(g,.6,.6,.05,8,0x9fdcd6,0,G+.27,-.1).castShadow=false;
    cyl(g,.08,.1,.5,6,C.adobe,0,G+.45,-.1);
    ball(g,.13,C.adobe2,0,G+.75,-.1);
    picnic(g,-1.6,-1.2,.4);
    picnic(g,1.6,1.1,-.3);
    const b=new THREE.Group();
    box(b,.06,.9,.06,C.wood,-.45,.45,0);
    box(b,.06,.9,.06,C.wood,.45,.45,0);
    box(b,.95,.55,.05,C.cream,0,.68,0);
    [[-.25,.75,0xc8694a],[.05,.62,0x2f7f82],[.3,.78,0xe3b23c],[-.2,.55,0xb79ad1]].forEach(a=>box(b,.2,.16,.02,a[2],a[0],a[1],.035));
    b.position.set(1.5,G,-1.5);
    b.rotation.y=-.5;
    g.add(b);
    person(g,-1.2,-.7,0xe08e79,.6);
    person(g,-1.9,-1.6,0x2f7f82,3.6);
    person(g,1.1,.7,0xe3b23c,.3);
    person(g,.9,-1,0xd98f7a,-.6);
    person(g,-.6,1.2,0x2f7f82,2.4,.75);
    palo(g,-1.9,1.4,1);
    saguaro(g,2.3,-.2,.8);
  };
  /* islands */
  // For a cause in data/islands.json whose props value names no set above.

  props.generic=function(g){
    adobe(g,-1,-1.1,1.6,.9,1.2,C.adobe,.25);
    palo(g,1.7,-1.1,1);
    palo(g,-2,1.1,.9);
    person(g,.3,.4,0x2f7f82,.5);
    person(g,1.1,1.2,0xe3b23c,2.4);
    person(g,-.6,1.3,0xd98f7a,1.2);
  };

  return props;
}
