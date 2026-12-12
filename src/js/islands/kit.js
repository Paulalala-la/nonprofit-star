// /volunteer.html, 3D map: the building kit. Materials, the four primitive shapes, and the pieces every island
// is made of (cactus, tree, rock, adobe building, animal, person, bench, table, path).
// The shapes and numbers come from docs/volunteer-islands-prototype.html and define the look; change them with care.
import * as THREE from 'three';

export function createKit() {
  // One material per color, shared by every mesh of that color.
  const mats={};
  const mat=c=>mats[c]||(mats[c]=new THREE.MeshLambertMaterial({color:c,flatShading:true}));
  // add(parent, geometry, color, x, y, z) puts one mesh on a parent. box, cyl, cone and ball are shorthands:
  //   box(parent, width, height, depth, color, x, y, z)
  //   cyl(parent, topRadius, bottomRadius, height, sides, color, x, y, z)
  //   cone(parent, radius, height, sides, color, x, y, z)
  //   ball(parent, radius, color, x, y, z)
  function add(p,geo,color,x,y,z){
    const m=new THREE.Mesh(geo,mat(color));
    m.position.set(x,y,z);
    m.castShadow=true;
    m.receiveShadow=true;
    p.add(m);
    return m;
  }
  const box=(p,w,h,d,c,x,y,z)=>add(p,new THREE.BoxGeometry(w,h,d),c,x,y,z);
  const cyl=(p,rt,rb,h,s,c,x,y,z)=>add(p,new THREE.CylinderGeometry(rt,rb,h,s),c,x,y,z);
  const cone=(p,r,h,s,c,x,y,z)=>add(p,new THREE.ConeGeometry(r,h,s),c,x,y,z);
  const ball=(p,r,c,x,y,z)=>add(p,new THREE.IcosahedronGeometry(r,1),c,x,y,z);
  // R: island radius. S: distance between island centers. G: height of the ground surface. WATER: height of the sea.
  const R=4.2,S=R*1.14,G=0.18,WATER=-1.2;
  // Scene colors. These are 3D materials, separate from the page palette in atlas.css.
  const C={sand:0xe9cfa3,cactus:0x7fa276,cactus2:0x6f9469,palo:0xbccb6c,trunk:0x8c7a4f,rock:0xcf8a63,rock2:0xdea27c,
    adobe:0xf0c9a0,adobe2:0xe6b488,roof:0xc8694a,door:0x8a5a3c,cream:0xfff5e4,teal:0x2f7f82,gold:0xe3b23c,wood:0xb98b5e,soil:0x9c7350};
  // People and animals register here; the frame loop in scene.js moves them.
  const walkers=[],hoppers=[];

  // ----- Desert pieces. Each takes (parent, x, z, ...) and stands on the ground at that spot. -----
  function saguaro(p,x,z,s=1){
    const g=new THREE.Group();
    cyl(g,.17,.2,1.5,7,C.cactus,0,.75,0);
    ball(g,.17,C.cactus,0,1.5,0);
    cyl(g,.09,.09,.34,6,C.cactus2,.26,.7,0).rotation.z=Math.PI/2;
    cyl(g,.1,.1,.5,6,C.cactus2,.42,.92,0);
    ball(g,.1,C.cactus2,.42,1.17,0);
    cyl(g,.08,.08,.3,6,C.cactus2,-.24,.95,0).rotation.z=Math.PI/2;
    cyl(g,.09,.09,.36,6,C.cactus2,-.38,1.1,0);
    ball(g,.09,C.cactus2,-.38,1.28,0);
    g.position.set(x,G,z);
    g.scale.setScalar(s);
    g.rotation.y=x*2.1+z;
    p.add(g);
  }
  function palo(p,x,z,s=1){
    const g=new THREE.Group();
    cyl(g,.07,.1,.8,6,C.trunk,0,.4,0);
    ball(g,.6,C.palo,0,1.05,0).scale.y=.72;
    ball(g,.38,0xcdd884,.35,.95,.15).scale.y=.7;
    g.position.set(x,G,z);
    g.scale.setScalar(s);
    p.add(g);
  }
  function mesa(p,x,z,s=1){
    const g=new THREE.Group();
    cyl(g,.75,1,.5,7,C.rock,0,.25,0);
    cyl(g,.48,.68,.42,7,C.rock2,.05,.7,0);
    g.position.set(x,G,z);
    g.scale.setScalar(s);
    g.rotation.y=x+z;
    p.add(g);
  }
  function adobe(p,x,z,w=1.4,h=.9,d=1.1,col=C.adobe,ry=0){
    const g=new THREE.Group();
    box(g,w,h,d,col,0,h/2,0);
    box(g,w+.12,.12,d+.12,C.adobe2,0,h+.02,0);
    box(g,.28,.5,.04,C.door,0,.25,d/2+.01);
    box(g,.2,.2,.04,C.teal,w*.3,h*.6,d/2+.01);
    g.position.set(x,G,z);
    g.rotation.y=ry;
    p.add(g);
    return g;
  }
  // A small four-legged animal that hops in place. tall: upright ears.
  function critter(p,x,z,s,col,ry,tall){
    const g=new THREE.Group();
    box(g,.5,.24,.22,col,0,.3,0);
    box(g,.2,.2,.2,col,.3,.44,0);
    box(g,.06,tall?.14:.08,.05,col,.34,.58,.07);
    box(g,.06,tall?.14:.08,.05,col,.34,.58,-.07);
    [[.18,.07],[.18,-.07],[-.18,.07],[-.18,-.07]].forEach(a=>box(g,.07,.2,.07,col,a[0],.1,a[1]));
    box(g,.2,.06,.06,col,-.32,.4,0).rotation.z=-.6;
    hoppers.push({g,ph:(x*5.1+z*2.7)%6.28,ry});
    g.position.set(x,G,z);
    g.scale.setScalar(s);
    g.rotation.y=ry;
    p.add(g);
  }
  // A person who paces back and forth along a short line. still: stays put (someone sitting on a bench).
  function person(p,x,z,col,ry=0,s=1,still=false){
    const g=new THREE.Group();
    g.scale.setScalar(s);
    walkers.push({g,x,z,h:ry*1.7+x,ph:(x*7.3+z*3.1)%6.28,sp:.55+((x*13+z*7)%5+5)%5*.07,amp:still?0:.34});
    cyl(g,.13,.17,.46,7,col,0,.27,0);
    ball(g,.13,0xe9b98f,0,.62,0);
    g.position.set(x,G,z);
    g.rotation.y=ry;
    p.add(g);
  }
  // ----- Furniture -----
  function bench(p,x,z,ry=0){
    const b=new THREE.Group();
    box(b,.9,.06,.3,C.wood,0,.28,0);
    box(b,.9,.3,.05,C.wood,0,.42,-.15);
    box(b,.06,.26,.06,C.wood,-.35,.13,0);
    box(b,.06,.26,.06,C.wood,.35,.13,0);
    b.position.set(x,G,z);
    b.rotation.y=ry;
    p.add(b);
  }
  function picnic(p,x,z,ry=0){
    const b=new THREE.Group();
    box(b,1,.06,.5,C.wood,0,.4,0);
    box(b,1,.05,.16,C.wood,0,.22,.42);
    box(b,1,.05,.16,C.wood,0,.22,-.42);
    box(b,.07,.4,.7,C.wood,-.38,.2,0);
    box(b,.07,.4,.7,C.wood,.38,.2,0);
    b.position.set(x,G,z);
    b.rotation.y=ry;
    p.add(b);
  }
  // Stepping stones through the points [x, z].
  function path(p,pts){
    pts.forEach((a,i)=>{
      const s=box(p,.5,.04,.3,0xf5e6c4,a[0],G+.02,a[1]);
      s.rotation.y=.5-i*.2;
      s.castShadow=false;
    });
  }

  return { mat, add, box, cyl, cone, ball, R, S, G, WATER, C, walkers, hoppers, saguaro, palo, mesa, adobe, critter, person, bench, picnic, path };
}
