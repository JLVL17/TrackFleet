// TrackFleet enclosure Rev C. All dimensions in mm.
// Editable CSG source matching the delivered STL files.
// Choose base, closed_base, lid, tray, assembly or exploded. Render F6, export STL.
part = "exploded";
length = 160;
width = 110;
height = 45;
wall = 3;
floor_thickness = 3;
lid_thickness = 3;
outer_radius = 4;
lip_clearance = 0.30; // Per side, nominal FDM fit.
lip_thickness = 1.4;
lip_height = 3;
pilot_diameter = 2.6;
screw_clearance = 3.4;
sos_diameter = 16.4;
led_diameter = 3.2;
sma_diameter = 6.5;
power_diameter = 12.4;
port_z = 30.5;
tray_bottom = 17.6;
tray_thickness = 2.4;
lid_posts = [[5,5], [155,5], [5,105], [155,105]];
tray_posts = [[16,16], [144,16], [16,94], [144,94]];
$fn = 96;

module rounded_box(size, radius) {
    union() {
        translate([radius,0,0]) cube([size[0]-2*radius,size[1],size[2]]);
        translate([0,radius,0]) cube([size[0],size[1]-2*radius,size[2]]);
        for (x=[radius,size[0]-radius], y=[radius,size[1]-radius])
            translate([x,y,0]) cylinder(h=size[2],r=radius);
    }
}

module wall_port(x, y, diameter) {
    translate([x,y+4,port_z]) rotate([90,0,0]) cylinder(h=5,d=diameter);
}

module enclosure_base(ports=true) {
    base_height = height-lid_thickness;
    difference() {
        union() {
            difference() {
                rounded_box([length,width,base_height],outer_radius);
                translate([wall,wall,floor_thickness])
                    rounded_box([length-2*wall,width-2*wall,base_height],1);
            }
            for (p=lid_posts)
                translate([p[0],p[1],floor_thickness-0.1])
                    cylinder(h=base_height-floor_thickness+0.1,r=3.4);
            for (p=tray_posts)
                translate([p[0],p[1],floor_thickness-0.1])
                    cylinder(h=tray_bottom-floor_thickness+0.1,r=4);
        }
        for (p=lid_posts)
            translate([p[0],p[1],base_height-10]) cylinder(h=11,d=pilot_diameter);
        for (p=tray_posts)
            translate([p[0],p[1],tray_bottom-6]) cylinder(h=7,d=pilot_diameter);
        if (ports) {
            wall_port(25,0,sos_diameter);
            for (x=[65,82,99,116]) wall_port(x,0,led_diameter);
            wall_port(140,0,power_diameter); // M12 x 1.5 cable gland
            for (x=[30,80,130]) wall_port(x,width-3,sma_diameter);
        }
    }
}

module enclosure_lid() {
    // Print with the exterior face at z=0 and lip upwards.
    offset = wall+lip_clearance;
    difference() {
        union() {
            rounded_box([length,width,lid_thickness],outer_radius);
            difference() {
                translate([offset,offset,lid_thickness-0.1])
                    rounded_box([length-2*offset,width-2*offset,lip_height+0.1],1);
                translate([offset+lip_thickness,offset+lip_thickness,lid_thickness-0.2])
                    rounded_box([length-2*(offset+lip_thickness),width-2*(offset+lip_thickness),lip_height+0.4],1);
                for (p=lid_posts)
                    translate([p[0],p[1],lid_thickness-0.2]) cylinder(h=lip_height+0.4,r=4);
                translate([13,3,2.8]) cube([24,7,3.4]); // Clearance for SOS body/nut
            }
        }
        for (p=lid_posts) {
            translate([p[0],p[1],-0.1]) cylinder(h=7,d=screw_clearance);
            translate([p[0],p[1],-0.1]) cylinder(h=1.9,d=6.2);
        }
    }
}

module mounting_tray() {
    // Local STL origin at the tray's front-left corner.
    translate([-12,-12,0]) difference() {
        translate([12,12,0]) rounded_box([136,86,tray_thickness],3);
        for (p=tray_posts) {
            translate([p[0],p[1],-0.1]) cylinder(h=3,d=screw_clearance);
            translate([p[0],p[1],0.9]) cylinder(h=1.5,d1=3.4,d2=6.4);
        }
        for (x=[36,80,124],y=[22,88])
            translate([x-6,y-1.5,-0.1]) rounded_box([12,3,3],1);
    }
}

if (part=="base") enclosure_base();
if (part=="closed_base") enclosure_base(false);
if (part=="lid") enclosure_lid();
if (part=="tray") mounting_tray();
if (part=="assembly" || part=="exploded") {
    gap = part=="exploded" ? 40 : 0;
    color("DarkSeaGreen") enclosure_base();
    color("Tan") translate([12,12,tray_bottom+gap*0.7]) mounting_tray();
    color("SeaGreen") translate([0,0,height+gap]) mirror([0,0,1]) enclosure_lid();
}
