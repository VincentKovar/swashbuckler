// tslint:disable
/* eslint-disable */
import * as THREE from 'three';

/**
 * High-poly sculpted anatomical & weapon geometry builders (LatheGeometry,
 * ExtrudeGeometry with smooth bevels, and CatmullRom TubeGeometry).
 * Strictly zero primitive boxes or raw cylinders.
 */
export interface SharedAnatomyGeos {
  // Anatomical Limbs & Torso
  upperArm: THREE.BufferGeometry;
  forearm: THREE.BufferGeometry;
  thigh: THREE.BufferGeometry;
  calfBoot: THREE.BufferGeometry;
  calfGreave: THREE.BufferGeometry;
  bootFoot: THREE.BufferGeometry;
  palm: THREE.BufferGeometry;
  torsoHeroic: THREE.BufferGeometry;
  torsoSlender: THREE.BufferGeometry;
  neckColumn: THREE.BufferGeometry;
  headSculpted: THREE.BufferGeometry;
  pauldronDome: THREE.BufferGeometry;
  wingFan: THREE.BufferGeometry;
  heraldicBuckle: THREE.BufferGeometry;
  ruffledCuff: THREE.BufferGeometry;
  laceCollar: THREE.BufferGeometry;
  coatSkirt: THREE.BufferGeometry;
  mailSkirt: THREE.BufferGeometry;
  cloakDrape: THREE.BufferGeometry;
  plumeMain: THREE.BufferGeometry;
  plumeSideA: THREE.BufferGeometry;
  plumeSideB: THREE.BufferGeometry;
  // Sculpted Weapon Components
  contouredGrip: THREE.BufferGeometry;
  helicalWire: THREE.BufferGeometry;
  urnPommel: THREE.BufferGeometry;
  scentPommel: THREE.BufferGeometry;
  sQuillons: THREE.BufferGeometry;
  knuckleBow: THREE.BufferGeometry;
  shellCup: THREE.BufferGeometry;
  sweptBar: THREE.BufferGeometry;
  upperLoop: THREE.BufferGeometry;
  swordBlade: THREE.BufferGeometry;
  broadswordBlade: THREE.BufferGeometry;
  cutlassBlade: THREE.BufferGeometry;
  cutlassBasket: THREE.BufferGeometry;
  frostBlade: THREE.BufferGeometry;
  frostCrossguard: THREE.BufferGeometry;
  plasmaHilt: THREE.BufferGeometry;
  plasmaShroudFin: THREE.BufferGeometry;
  plasmaCoreBlade: THREE.BufferGeometry;
  plasmaOuterBlade: THREE.BufferGeometry;
  plasmaCoreShort: THREE.BufferGeometry;
  plasmaOuterShort: THREE.BufferGeometry;
}

let cachedGeos: SharedAnatomyGeos | null = null;

export function getSharedAnatomyGeos(): SharedAnatomyGeos {
  if (cachedGeos) return cachedGeos;

  // 1. Sculpted Upper Arm (deltoid cap -> bicep swell -> tapered elbow tendon, y: 0 -> 0.27)
  const upperArm = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.044, 0.0),
      new THREE.Vector2(0.052, 0.05),
      new THREE.Vector2(0.064, 0.13), // bicep/tricep contour
      new THREE.Vector2(0.068, 0.2),
      new THREE.Vector2(0.062, 0.25),
      new THREE.Vector2(0.048, 0.27),
    ],
    28,
  );
  upperArm.scale(0.95, 1.0, 1.06);
  upperArm.computeVertexNormals();

  // 2. Sculpted Forearm (tapered wrist -> brachioradialis swell below elbow, y: 0 -> 0.26)
  const forearm = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.036, 0.0), // slender wrist
      new THREE.Vector2(0.042, 0.06),
      new THREE.Vector2(0.055, 0.16), // upper forearm muscle swell
      new THREE.Vector2(0.061, 0.22),
      new THREE.Vector2(0.054, 0.26),
    ],
    28,
  );
  forearm.scale(0.94, 1.0, 1.04);
  forearm.computeVertexNormals();

  // 3. Sculpted Anatomical Thigh (quadriceps curve tapering cleanly into knee, y: 0 -> 0.40)
  const thigh = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.064, 0.0),
      new THREE.Vector2(0.076, 0.08),
      new THREE.Vector2(0.095, 0.21), // quadriceps swell
      new THREE.Vector2(0.108, 0.33),
      new THREE.Vector2(0.104, 0.4),
    ],
    30,
  );
  thigh.scale(0.92, 1.0, 1.06);
  thigh.computeVertexNormals();

  // 4. Sculpted Calf / Tall Boot (ankle taper -> gastrocnemius calf swell -> flared boot cuff)
  const calfBoot = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.046, 0.0),
      new THREE.Vector2(0.052, 0.07),
      new THREE.Vector2(0.076, 0.23), // anatomical calf muscle
      new THREE.Vector2(0.078, 0.31),
      new THREE.Vector2(0.073, 0.36),
      new THREE.Vector2(0.09, 0.41), // flared leather cuff
      new THREE.Vector2(0.084, 0.42),
    ],
    30,
  );
  calfBoot.scale(0.94, 1.0, 1.08);
  calfBoot.computeVertexNormals();

  // 5. Sculpted Armored Greave (no flared boot cuff, crisp anatomical ankle & calf)
  const calfGreave = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.048, 0.0),
      new THREE.Vector2(0.054, 0.06),
      new THREE.Vector2(0.079, 0.23),
      new THREE.Vector2(0.082, 0.32),
      new THREE.Vector2(0.072, 0.39),
    ],
    30,
  );
  calfGreave.scale(0.94, 1.0, 1.08);
  calfGreave.computeVertexNormals();

  // 6. Sculpted Curved Boot / Sabaton Foot (bottom touches y = 0)
  const footShape = new THREE.Shape();
  footShape.moveTo(-0.054, -0.068);
  footShape.quadraticCurveTo(-0.062, 0.055, -0.038, 0.138);
  footShape.quadraticCurveTo(0, 0.182, 0.038, 0.138);
  footShape.quadraticCurveTo(0.062, 0.055, 0.054, -0.068);
  footShape.quadraticCurveTo(0, -0.096, -0.054, -0.068);
  const bootFoot = new THREE.ExtrudeGeometry(footShape, {
    depth: 0.046,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.015,
    bevelSegments: 5,
    curveSegments: 18,
  });
  bootFoot.rotateX(Math.PI / 2);
  bootFoot.computeBoundingBox();
  if (bootFoot.boundingBox) {
    // Plant sole bottom-most vertices at exact y = 0 so boots never sink into floors
    bootFoot.translate(0, -bootFoot.boundingBox.min.y, 0);
  }
  bootFoot.computeVertexNormals();

  // 7. Sculpted Anatomical Palm / Gauntlet Metacarpal Shell
  const palmShape = new THREE.Shape();
  palmShape.moveTo(-0.038, -0.048);
  palmShape.quadraticCurveTo(-0.045, 0.0, -0.041, 0.044);
  palmShape.quadraticCurveTo(0, 0.054, 0.041, 0.042);
  palmShape.quadraticCurveTo(0.045, -0.004, 0.036, -0.048);
  palmShape.quadraticCurveTo(0, -0.058, -0.038, -0.048);
  const palm = new THREE.ExtrudeGeometry(palmShape, {
    depth: 0.03,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.01,
    bevelSegments: 5,
    curveSegments: 18,
  });
  palm.translate(0, 0, -0.015);
  palm.computeVertexNormals();

  // 8. Heroic Contoured Anatomical Torso (athletic V-taper, pectoral ridge, pinched waist)
  const torsoHeroic = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.01, 0.0),
      new THREE.Vector2(0.168, 0.02),
      new THREE.Vector2(0.172, 0.09),
      new THREE.Vector2(0.156, 0.19), // tapered waist
      new THREE.Vector2(0.198, 0.34), // ribcage swell
      new THREE.Vector2(0.248, 0.48), // sculpted chest / pectorals
      new THREE.Vector2(0.226, 0.59), // shoulder clavicle line
      new THREE.Vector2(0.146, 0.65),
      new THREE.Vector2(0.116, 0.68),
    ],
    40,
  );
  torsoHeroic.scale(1.08, 1.0, 0.72);
  torsoHeroic.computeVertexNormals();

  // 9. Slender Aristocratic Anatomical Torso
  const torsoSlender = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.01, 0.0),
      new THREE.Vector2(0.152, 0.02),
      new THREE.Vector2(0.136, 0.16), // sculpted tailored waist
      new THREE.Vector2(0.172, 0.34),
      new THREE.Vector2(0.208, 0.48),
      new THREE.Vector2(0.19, 0.58),
      new THREE.Vector2(0.118, 0.64),
      new THREE.Vector2(0.094, 0.67),
    ],
    38,
  );
  torsoSlender.scale(1.06, 1.0, 0.7);
  torsoSlender.computeVertexNormals();

  // 10. Sculpted Neck / Aventail Column (flared trapezius base -> slender neck)
  const neckColumn = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.135, 0.0),
      new THREE.Vector2(0.102, 0.05),
      new THREE.Vector2(0.088, 0.11),
      new THREE.Vector2(0.092, 0.16),
    ],
    28,
  );
  neckColumn.computeVertexNormals();

  // 11. Realistic Sculpted Human Cranium & Jawline
  const headSculpted = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.056, -0.145),
      new THREE.Vector2(0.06, -0.1),
      new THREE.Vector2(0.082, -0.062), // tapered chin/jaw
      new THREE.Vector2(0.116, -0.012), // cheekbones
      new THREE.Vector2(0.126, 0.062), // temples
      new THREE.Vector2(0.121, 0.138), // brow/forehead
      new THREE.Vector2(0.09, 0.192),
      new THREE.Vector2(0.04, 0.218),
      new THREE.Vector2(0.0, 0.224),
    ],
    36,
  );
  headSculpted.scale(0.93, 1.0, 1.08);
  headSculpted.computeVertexNormals();

  // 12. Curved Articulated Pauldron / Shoulder Cap Dome
  const pauldronDome = new THREE.SphereGeometry(
    0.148,
    30,
    20,
    0,
    Math.PI * 2,
    0,
    Math.PI * 0.58,
  );
  pauldronDome.scale(1.14, 0.9, 1.2);
  pauldronDome.computeVertexNormals();

  // 13. Sculpted Gothic Fluted Knee / Elbow Wing Fan (replaces flat cylinder discs)
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, -0.044);
  wingShape.quadraticCurveTo(0.036, -0.036, 0.046, 0);
  wingShape.quadraticCurveTo(0.036, 0.036, 0, 0.044);
  wingShape.quadraticCurveTo(-0.022, 0.022, -0.024, 0);
  wingShape.quadraticCurveTo(-0.022, -0.022, 0, -0.044);
  const wingFan = new THREE.ExtrudeGeometry(wingShape, {
    depth: 0.008,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.004,
    bevelSegments: 3,
    curveSegments: 16,
  });
  wingFan.translate(0, 0, -0.004);
  wingFan.computeVertexNormals();

  // 14. Sculpted Heraldic Shield Buckle Medallion (replaces cylinder buckle)
  const buckleShape = new THREE.Shape();
  buckleShape.moveTo(-0.034, 0.028);
  buckleShape.lineTo(0.034, 0.028);
  buckleShape.quadraticCurveTo(0.042, -0.005, 0, -0.038);
  buckleShape.quadraticCurveTo(-0.042, -0.005, -0.034, 0.028);
  const heraldicBuckle = new THREE.ExtrudeGeometry(buckleShape, {
    depth: 0.012,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.004,
    bevelSegments: 3,
    curveSegments: 14,
  });
  heraldicBuckle.translate(0, 0, -0.006);
  heraldicBuckle.computeVertexNormals();

  // 15. Flared Ruffled Lace / Gauntlet Sleeve Cuff (LatheGeometry, zero cylinder)
  const ruffledCuff = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.044, -0.035),
      new THREE.Vector2(0.048, -0.012),
      new THREE.Vector2(0.06, 0.012),
      new THREE.Vector2(0.068, 0.032),
      new THREE.Vector2(0.058, 0.036),
    ],
    28,
  );
  ruffledCuff.computeVertexNormals();

  // 16. Sculpted High Flared Musketeer Lace Collar
  const laceCollar = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.092, 0.0),
      new THREE.Vector2(0.098, 0.035),
      new THREE.Vector2(0.118, 0.075),
      new THREE.Vector2(0.112, 0.088),
    ],
    30,
  );
  laceCollar.computeVertexNormals();

  // 17. Flowing Open Coat / Robe Skirt
  const coatSkirt = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.268, -0.44),
      new THREE.Vector2(0.232, -0.22),
      new THREE.Vector2(0.19, -0.05),
      new THREE.Vector2(0.168, 0.04),
    ],
    36,
    Math.PI * 0.22,
    Math.PI * 1.56,
  );
  coatSkirt.scale(1.06, 1.0, 0.8);
  coatSkirt.computeVertexNormals();

  // 18. Contoured Chainmail Hauberk Skirt (flared anatomical curve, replaces cylinder)
  const mailSkirt = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.228, -0.17),
      new THREE.Vector2(0.214, -0.08),
      new THREE.Vector2(0.19, 0.02),
      new THREE.Vector2(0.172, 0.14),
    ],
    34,
  );
  mailSkirt.scale(1.06, 1.0, 0.78);
  mailSkirt.computeVertexNormals();

  // 19. Sweeping Beveled Cloak Drape
  const cloakShape = new THREE.Shape();
  cloakShape.moveTo(-0.22, 0);
  cloakShape.lineTo(0.22, 0);
  cloakShape.quadraticCurveTo(0.32, -0.58, 0.36, -1.16);
  cloakShape.quadraticCurveTo(0, -1.25, -0.36, -1.16);
  cloakShape.quadraticCurveTo(-0.32, -0.58, -0.22, 0);
  const cloakDrape = new THREE.ExtrudeGeometry(cloakShape, {
    depth: 0.02,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.01,
    bevelSegments: 3,
    curveSegments: 18,
  });
  cloakDrape.computeVertexNormals();

  // 20. Layered Flowing Ostrich Plume Strands
  const makePlume = (xOff: number, yPeak: number, zTail: number, rad: number) => {
    const c = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(xOff * 0.4, yPeak, -0.09),
      new THREE.Vector3(xOff * 0.85, yPeak - 0.03, -0.21),
      new THREE.Vector3(xOff, yPeak - 0.16, zTail),
      new THREE.Vector3(xOff * 0.9, yPeak - 0.27, zTail - 0.04),
    ]);
    return new THREE.TubeGeometry(c, 26, rad, 12, false);
  };
  const plumeMain = makePlume(0, 0.11, -0.3, 0.035);
  const plumeSideA = makePlume(-0.044, 0.08, -0.27, 0.025);
  const plumeSideB = makePlume(0.044, 0.08, -0.27, 0.025);

  // =========================================================================
  // SCULPTED HIGH-POLY WEAPONS (zero raw cylinders or boxes)
  // =========================================================================
  // Contoured ergonomic sword grip (swells in palm, tapers to pommel & guard)
  const contouredGrip = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.014, -0.072),
      new THREE.Vector2(0.018, -0.042),
      new THREE.Vector2(0.022, 0.0),
      new THREE.Vector2(0.019, 0.044),
      new THREE.Vector2(0.015, 0.072),
    ],
    24,
  );
  contouredGrip.computeVertexNormals();

  // Helical spiral gold/silver wire wrap around contoured grip
  const wirePts: THREE.Vector3[] = [];
  for (let i = 0; i <= 64; i++) {
    const u = i / 64;
    const angle = u * Math.PI * 2 * 7;
    const y = -0.068 + u * 0.136;
    const rad = 0.016 + Math.sin(u * Math.PI) * 0.0065;
    wirePts.push(new THREE.Vector3(Math.cos(angle) * rad, y, Math.sin(angle) * rad));
  }
  const helicalWire = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(wirePts),
    72,
    0.0022,
    8,
    false,
  );

  // Fluted Urn Pommel (Swords & Cane)
  const urnPommel = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.001, -0.042),
      new THREE.Vector2(0.012, -0.036),
      new THREE.Vector2(0.026, -0.02),
      new THREE.Vector2(0.031, 0.002),
      new THREE.Vector2(0.021, 0.024),
      new THREE.Vector2(0.013, 0.034),
    ],
    28,
  );
  urnPommel.computeVertexNormals();

  // Faceted Scent-Stopper Pommel (Broadsword & Longsword)
  const scentPommel = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.001, -0.046),
      new THREE.Vector2(0.028, -0.03),
      new THREE.Vector2(0.038, 0.0),
      new THREE.Vector2(0.024, 0.028),
      new THREE.Vector2(0.014, 0.04),
    ],
    26,
  );
  scentPommel.computeVertexNormals();

  // Graceful S-Quillons Crossguard
  const sQuillons = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.155, 0.04, 0.016),
      new THREE.Vector3(-0.08, 0.012, 0.005),
      new THREE.Vector3(0, 0.002, 0),
      new THREE.Vector3(0.08, 0.012, -0.005),
      new THREE.Vector3(0.155, 0.04, -0.016),
    ]),
    32,
    0.0085,
    12,
    false,
  );

  // Swept Knuckle Bow
  const knuckleBow = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.028, -0.02),
      new THREE.Vector3(0, 0.008, -0.08),
      new THREE.Vector3(0, -0.052, -0.09),
      new THREE.Vector3(0, -0.112, -0.062),
      new THREE.Vector3(0, -0.138, -0.016),
    ]),
    32,
    0.0068,
    12,
    false,
  );

  // Sculpted Fluted Shell Cup Guard
  const shellCup = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.015, 0.0),
      new THREE.Vector2(0.035, 0.009),
      new THREE.Vector2(0.059, 0.028),
      new THREE.Vector2(0.074, 0.056),
      new THREE.Vector2(0.07, 0.062),
      new THREE.Vector2(0.053, 0.032),
      new THREE.Vector2(0.026, 0.014),
    ],
    36,
  );
  shellCup.computeVertexNormals();

  // Swept Side Bar & Upper Port Loop
  const sweptBar = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.062, 0.016, 0.008),
      new THREE.Vector3(-0.046, 0.058, 0.048),
      new THREE.Vector3(0, 0.084, 0.042),
      new THREE.Vector3(0.046, 0.058, 0.048),
      new THREE.Vector3(0.062, 0.016, -0.008),
    ]),
    28,
    0.0052,
    10,
    false,
  );

  const upperLoop = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.012, -0.074),
      new THREE.Vector3(0.052, 0.032, -0.042),
      new THREE.Vector3(0.048, 0.078, 0.018),
      new THREE.Vector3(0, 0.095, 0.032),
      new THREE.Vector3(-0.048, 0.078, 0.018),
      new THREE.Vector3(-0.052, 0.032, -0.042),
      new THREE.Vector3(0, -0.012, -0.074),
    ]),
    36,
    0.0048,
    10,
    false,
  );

  // Tapered Beveled Diamond-Section Fencing Sword Blade
  const swordShape = new THREE.Shape();
  swordShape.moveTo(-0.013, 0);
  swordShape.lineTo(-0.012, 0.09);
  swordShape.lineTo(-0.0085, 0.92);
  swordShape.quadraticCurveTo(-0.004, 1.07, 0, 1.18);
  swordShape.quadraticCurveTo(0.004, 1.07, 0.0085, 0.92);
  swordShape.lineTo(0.012, 0.09);
  swordShape.lineTo(0.013, 0);
  swordShape.closePath();
  const swordBlade = new THREE.ExtrudeGeometry(swordShape, {
    depth: 0.0032,
    bevelEnabled: true,
    bevelThickness: 0.0048,
    bevelSize: 0.003,
    bevelSegments: 4,
    curveSegments: 18,
  });
  swordBlade.translate(0, 0, -0.0016);
  swordBlade.computeVertexNormals();

  // Beveled Knightly Broadsword Blade
  const broadShape = new THREE.Shape();
  broadShape.moveTo(-0.032, 0);
  broadShape.lineTo(-0.026, 0.89);
  broadShape.quadraticCurveTo(-0.014, 1.04, 0, 1.15);
  broadShape.quadraticCurveTo(0.014, 1.04, 0.026, 0.89);
  broadShape.lineTo(0.032, 0);
  broadShape.closePath();
  const broadswordBlade = new THREE.ExtrudeGeometry(broadShape, {
    depth: 0.006,
    bevelEnabled: true,
    bevelThickness: 0.0075,
    bevelSize: 0.0042,
    bevelSegments: 4,
    curveSegments: 16,
  });
  broadswordBlade.translate(0, 0, -0.003);
  broadswordBlade.computeVertexNormals();

  // Curved Naval Cutlass Blade + Sculpted Bell Basket Guard
  const cutlassShape = new THREE.Shape();
  cutlassShape.moveTo(-0.028, 0);
  cutlassShape.quadraticCurveTo(-0.048, 0.45, -0.018, 0.88);
  cutlassShape.quadraticCurveTo(0.015, 0.98, 0.056, 1.05);
  cutlassShape.quadraticCurveTo(0.062, 0.86, 0.036, 0.48);
  cutlassShape.quadraticCurveTo(0.025, 0.2, 0.026, 0);
  cutlassShape.closePath();
  const cutlassBlade = new THREE.ExtrudeGeometry(cutlassShape, {
    depth: 0.006,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.0035,
    bevelSegments: 4,
    curveSegments: 20,
  });
  cutlassBlade.translate(0, 0, -0.003);
  cutlassBlade.computeVertexNormals();

  const cutlassBasket = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.024, 0.0),
      new THREE.Vector2(0.058, 0.018),
      new THREE.Vector2(0.078, 0.052),
      new THREE.Vector2(0.076, 0.078),
      new THREE.Vector2(0.068, 0.082),
      new THREE.Vector2(0.064, 0.052),
      new THREE.Vector2(0.042, 0.022),
    ],
    32,
  );
  cutlassBasket.computeVertexNormals();

  // Runic Frost-Forged Great-Longsword Blade & Winged Crossguard
  const frostShape = new THREE.Shape();
  frostShape.moveTo(-0.038, 0);
  frostShape.lineTo(-0.032, 0.94);
  frostShape.quadraticCurveTo(-0.018, 1.12, 0, 1.28);
  frostShape.quadraticCurveTo(0.018, 1.12, 0.032, 0.94);
  frostShape.lineTo(0.038, 0);
  frostShape.closePath();
  const frostBlade = new THREE.ExtrudeGeometry(frostShape, {
    depth: 0.008,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.005,
    bevelSegments: 4,
    curveSegments: 16,
  });
  frostBlade.translate(0, 0, -0.004);
  frostBlade.computeVertexNormals();

  const frostCrossguard = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.2, 0.065, 0),
      new THREE.Vector3(-0.1, 0.018, 0),
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.1, 0.018, 0),
      new THREE.Vector3(0.2, 0.065, 0),
    ]),
    30,
    0.014,
    12,
    false,
  );

  // Machined Multi-Stepped Titanium Plasma Hilt (LatheGeometry, zero raw cylinders/boxes)
  const plasmaHilt = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.001, -0.14),
      new THREE.Vector2(0.026, -0.132),
      new THREE.Vector2(0.029, -0.105),
      new THREE.Vector2(0.024, -0.095), // machined grip groove
      new THREE.Vector2(0.027, -0.06),
      new THREE.Vector2(0.023, -0.048),
      new THREE.Vector2(0.027, -0.01),
      new THREE.Vector2(0.023, 0.004),
      new THREE.Vector2(0.028, 0.042),
      new THREE.Vector2(0.021, 0.064), // neck choke
      new THREE.Vector2(0.037, 0.092), // flared emitter bell
      new THREE.Vector2(0.034, 0.114),
      new THREE.Vector2(0.018, 0.114),
    ],
    32,
  );
  plasmaHilt.computeVertexNormals();

  // Curved Tapered Sci-Fi Emitter Shroud Fin (replaces box fins)
  const shroudShape = new THREE.Shape();
  shroudShape.moveTo(0.024, 0.055);
  shroudShape.quadraticCurveTo(0.048, 0.075, 0.052, 0.128);
  shroudShape.quadraticCurveTo(0.042, 0.155, 0.028, 0.15);
  shroudShape.lineTo(0.022, 0.095);
  shroudShape.closePath();
  const plasmaShroudFin = new THREE.ExtrudeGeometry(shroudShape, {
    depth: 0.014,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.003,
    bevelSegments: 3,
    curveSegments: 14,
  });
  plasmaShroudFin.translate(0, 0, -0.007);
  plasmaShroudFin.computeVertexNormals();

  // Smooth Tapered Energy Plasma Blades (LatheGeometry with rounded emitter base & pointed energy tip)
  const makePlasmaBlade = (rad: number, len: number) => {
    const g = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.001, 0.0),
        new THREE.Vector2(rad * 0.92, 0.02),
        new THREE.Vector2(rad, 0.1),
        new THREE.Vector2(rad * 0.94, len * 0.72),
        new THREE.Vector2(rad * 0.68, len * 0.92),
        new THREE.Vector2(0.001, len),
      ],
      22,
    );
    g.computeVertexNormals();
    return g;
  };
  const plasmaCoreBlade = makePlasmaBlade(0.016, 1.18);
  const plasmaOuterBlade = makePlasmaBlade(0.033, 1.2);
  const plasmaCoreShort = makePlasmaBlade(0.014, 1.04);
  const plasmaOuterShort = makePlasmaBlade(0.028, 1.06);

  cachedGeos = {
    upperArm,
    forearm,
    thigh,
    calfBoot,
    calfGreave,
    bootFoot,
    palm,
    torsoHeroic,
    torsoSlender,
    neckColumn,
    headSculpted,
    pauldronDome,
    wingFan,
    heraldicBuckle,
    ruffledCuff,
    laceCollar,
    coatSkirt,
    mailSkirt,
    cloakDrape,
    plumeMain,
    plumeSideA,
    plumeSideB,
    contouredGrip,
    helicalWire,
    urnPommel,
    scentPommel,
    sQuillons,
    knuckleBow,
    shellCup,
    sweptBar,
    upperLoop,
    swordBlade,
    broadswordBlade,
    cutlassBlade,
    cutlassBasket,
    frostBlade,
    frostCrossguard,
    plasmaHilt,
    plasmaShroudFin,
    plasmaCoreBlade,
    plasmaOuterBlade,
    plasmaCoreShort,
    plasmaOuterShort,
  };
  return cachedGeos;
}
