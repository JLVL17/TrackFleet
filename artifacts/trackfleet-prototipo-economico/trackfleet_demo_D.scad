// TrackFleet Demo D. mm. Seleccionar base o tapa; F6 y exportar STL.
part="base"; $fn=64;
posts=[[5,5],[115,5],[5,75],[115,75]];
module rb(a,b,h,r){ hull(){for(x=[r,a-r],y=[r,b-r]) translate([x,y,0]) cylinder(h=h,r=r);}}
module port(x,z,d){translate([x,3,z])rotate([90,0,0])cylinder(h=4,d=d);}
module base(){difference(){union(){difference(){rb(120,80,30,4);translate([2,2,2])rb(116,76,30,2);}for(p=posts)translate([p[0],p[1],1.9])cylinder(h=28.1,r=3.4);}for(p=posts)translate([p[0],p[1],23.5])cylinder(h=7,d=2.6);for(x=[50,65,80])port(x,17,5.2);port(95,17,16.4);translate([13,-1,7])cube([14,4,10]);}}
module tapa(){difference(){union(){rb(120,80,2,4);difference(){translate([2.3,2.3,1.9])rb(115.4,75.4,2.1,2);translate([3.5,3.5,1.8])rb(113,73,2.4,2);for(p=posts)translate([p[0],p[1],1.8])cylinder(h=2.4,r=4);}}for(p=posts)translate([p[0],p[1],-.1])cylinder(h=5,d=3.4);}}
if(part=="base")base();if(part=="tapa")tapa();
