import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { createDetailBuilders } from './refinedDetails.js';

// Illustrative liquid-cooled, two-level, three-phase traction inverter.
// Geometry is authored for teaching; dimensions and ratings are not a product design.
// Power-stage form references: Wolfspeed CAB450M12XM3 outline and terminal layout;
// KEMET C4DE cylindrical film capacitor package; Rogers ROLINX insulated laminated bars.
// https://assets.wolfspeed.com/uploads/2024/01/Wolfspeed_CAB450M12XM3_data_sheet.pdf
// https://content.kemet.com/datasheets/KEM_F3059_C4DE.pdf
// https://www.rogerscorp.com/advanced-electronics-solutions/technical-expertise/busbar-technology
export function createInverter(THREE) {
  const group = new THREE.Group();
  group.name = 'Traction inverter assembly';
  const parts = [];
  const mat = (color, metalness, roughness) => new THREE.MeshStandardMaterial({ color, metalness, roughness });
  const m = {
    dark: mat(0x26343b, .48, .4), black: mat(0x171e24, .12, .48),
    copper: mat(0xc67a4d, .83, .26), bus: mat(0xd69968, .84, .23),
    silver: mat(0xb8c5c7, .82, .24), plastic: mat(0x252d31, .05, .54),
    insulation: mat(0xded9cd, .04, .65), label: mat(0xb5c2bb, .03, .8),
  };
  for (const [name, mat] of Object.entries(m)) mat.name = name;
  const box = (parent, size, pos, material, name = '') => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
    mesh.position.set(...pos); mesh.name = name; mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh;
  };
  const rounded = (parent, size, pos, radius, material, name = '') => {
    const mesh = new THREE.Mesh(new RoundedBoxGeometry(...size, 3, radius), material);
    mesh.position.set(...pos); mesh.name = name; mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh;
  };
  const cylinder = (parent, radius, height, pos, material, segments = 20) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, segments), material);
    mesh.position.set(...pos); mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh;
  };
  const screw = (parent, x, y, z, radius = .045) => {
    cylinder(parent, radius, .025, [x, y, z], m.silver, 12);
    box(parent, [radius * 1.2, .005, .012], [x, y + .014, z], m.dark);
  };
  const component = (id, name, category, description, offset, build) => {
    const p = new THREE.Group(); p.name = name; p.userData.partId = id;
    build(p);
    // Assign the id to every descendant so simple raycasters can resolve the component.
    p.traverse(child => { child.userData.partId = id; });
    group.add(p); parts.push({ id, name, category, description, group: p, explodedOffset: offset }); return p;
  };

  const details = createDetailBuilders(THREE);
  const detailed = (id, name, category, offset) => {
    const { description, build } = details[id];
    component(id, name, category, description, offset, build);
  };
  detailed('housing', 'Cast housing', 'Enclosure', [-.2, -.25, 0]);
  detailed('coldplate', 'Liquid-cooled cold plate', 'Thermal management', [0, -.55, 0]);
  // Each group is one enclosed half-bridge package. Internal dies are deliberately
  // not shown: each enclosure contains the high- and low-side devices.
  for (let phase = 0; phase < 3; phase++) {
    const x = -.93 + phase * .93;
    component(`phase-${phase + 1}`, `${['U', 'V', 'W'][phase]} phase power switches`, 'Power stage', `An enclosed ${['U', 'V', 'W'][phase]} half-bridge module contains high-side and low-side switches. Its DC and phase terminals carry power; the smaller pins connect to the gate driver.`, [(-1 + phase) * .42, .8, .25], p => {
      // Metal mounting flange and molded body with three elevated power lugs.
      rounded(p, [.78, .055, .90], [x, .32, .35], .025, m.silver, 'Mounting base');
      rounded(p, [.68, .235, .77], [x, .463, .35], .035, m.plastic, 'Half-bridge module body');
      rounded(p, [.57, .015, .67], [x, .59, .35], .018, m.dark, 'Molded top');
      for (const dx of [-.31, .31]) for (const dz of [-.34, .34]) screw(p, x + dx, .36, .35 + dz, .027);
      // DC+ and DC− at the rear, and the AC phase lug at the front.
      for (const dx of [-.17, .17]) {
        rounded(p, [.15, .07, .16], [x + dx, .635, -.005], .012, m.silver, 'DC lug');
        cylinder(p, .034, .024, [x + dx, .68, -.005], m.dark, 6);
      }
      rounded(p, [.22, .06, .16], [x, .625, .66], .012, m.silver, 'AC output lug');
      cylinder(p, .041, .025, [x, .668, .66], m.dark, 6);
      // Two banks of fine signal pins are visually distinct from the power lugs.
      for (const dx of [-.30, .30]) for (let n=0; n<4; n++) {
        cylinder(p, .012, .085, [x + dx, .64, .16 + n*.095], m.silver, 8);
      }
      box(p, [.25, .004, .08], [x, .601, .39], m.label, 'Module identification area');
    });
  }
  component('dc-link', 'DC-link capacitor bank', 'DC link', 'A bank of representative film capacitors supplies the high-frequency switching current close to the power stage. Cylindrical cases and paired terminals make the DC-link assembly easy to identify.', [-2.1, .9, 1.25], p => {
    for (let i = 0; i < 5; i++) {
      const x = -1.12 + i * .56;
      // Cylindrical resin-filled film-capacitor cans with twin flat busbar tabs.
      const can = cylinder(p, .195, .43, [x, .525, -.68], m.plastic, 40); can.name = 'Film capacitor case';
      can.userData.designator = 'C' + (i+1);
      cylinder(p, .196, .016, [x,.32,-.68], m.black, 40);
      cylinder(p, .194, .026, [x, .751, -.68], m.dark, 40);
      cylinder(p, .172, .012, [x, .769, -.68], m.silver, 40);
      cylinder(p, .146, .009, [x, .779, -.68], m.black, 40);
      for (const z of [-.78, -.58]) {
        rounded(p, [.11, .03, .085], [x, .791, z], .008, m.copper, 'Flat capacitor terminal');
        cylinder(p, .026, .017, [x, .814, z], m.silver, 8);
      }
      rounded(p, [.21, .005, .06], [x, .786, -.68], .008, m.label, 'Capacitor label area');
    }
  });
  component('dc-busbars', 'Laminated DC busbars', 'DC link', 'Two closely spaced DC conductors connect the capacitor bank and the half-bridge modules. An insulating layer separates the overlapping conductors; the bends and lugs are illustrative.', [0, .75, .05], p => {
    // A broad conductor assembly with an explicit dielectric between layers.
    rounded(p, [2.72, .028, .23], [0, .84, -.78], .012, m.copper, 'DC positive layer');
    rounded(p, [2.76, .018, .32], [0, .862, -.68], .008, m.insulation, 'Lamination dielectric');
    rounded(p, [2.72, .028, .24], [0, .885, -.59], .012, m.bus, 'DC negative layer');
    for (let i = 0; i < 5; i++) {
      const x = -1.12 + i * .56;
      // Opposite capacitor terminals reach their respective insulated layers.
      box(p, [.09, .025, .10], [x, .826, -.78], m.copper);
      box(p, [.09, .07, .10], [x, .852, -.58], m.bus);
      screw(p, x, .868, -.78, .022); screw(p, x, .913, -.58, .022);
    }
    for (let phase = 0; phase < 3; phase++) {
      const x = -.93 + phase * .93;
      rounded(p, [.14, .027, .72], [x - .17, .84, -.40], .01, m.copper, 'Positive branch');
      rounded(p, [.14, .027, .53], [x + .17, .885, -.30], .01, m.bus, 'Negative branch');
      box(p, [.14, .17, .12], [x - .17, .755, -.01], m.copper);
      box(p, [.14, .215, .12], [x + .17, .778, -.01], m.bus);
      screw(p, x - .17, .86, -.005, .029); screw(p, x + .17, .905, -.005, .029);
    }
  });
  component('phase-busbars', 'Three-phase output busbars', 'Power stage', 'Each copper output conductor carries one phase of the inverter output to the motor connection.', [0, .75, .65], p => {
    for (let phase = 0; phase < 3; phase++) {
      const x = -.93 + phase * .93;
      rounded(p, [.16, .055, .58], [x, .62, .82], .012, m.bus, 'Phase output conductor');
      rounded(p, [.27, .055, .19], [x, .62, 1.07], .014, m.bus, 'Motor terminal pad');
      screw(p, x, .662, .66, .038); screw(p, x, .662, 1.06, .035);
      // An insulated sleeve distinguishes the phase conductor as it passes the sensor.
      rounded(p, [.19, .065, .11], [x, .62, .92], .014, m.insulation, 'Sensor passage insulation');
    }
  });
  detailed('gate-driver', 'Isolated gate-driver boards', 'Control and sensing', [0, 1.2, .15]);
  detailed('control-card', 'Control and communications card', 'Control and sensing', [0, 1.65, .5]);
  detailed('current-sensors', 'Phase-current sensors', 'Control and sensing', [.55, 1.0, .75]);
  detailed('hv-input', 'High-voltage DC input', 'Connections', [-1, .3, -.8]);
  detailed('motor-output', 'U / V / W motor terminals', 'Connections', [0, .35, 1.0]);
  detailed('lid', 'Removable enclosure cover', 'Enclosure', [0, 2.0, 0]);
  return { group, parts };
}




