import * as THREE from 'three';
import type { RobotExpression } from './types';

/**
 * Stylized, expressive 3D differential-drive robot built with procedural Three.js geometry.
 * - Oriented facing -Z (North at heading = 0)
 * - Left wheel at x = -0.22, Right wheel at x = +0.22 (wheelBase = 0.44m)
 * - Rear swivel caster ball at z = +0.22
 * - Glowing expressive LED eyes with blink & mood states
 * - Color-changing status beacon & toggleable front ultrasonic distance sensor cone
 */
export class RobotModel {
  readonly root = new THREE.Group();
  private readonly bodyTiltGroup = new THREE.Group();
  private readonly leftWheelGroup = new THREE.Group();
  private readonly rightWheelGroup = new THREE.Group();
  private readonly casterBall: THREE.Mesh;

  private readonly beaconMat: THREE.MeshStandardMaterial;
  private readonly beaconLight: THREE.PointLight;
  private readonly eyeLeftMesh: THREE.Mesh;
  private readonly eyeRightMesh: THREE.Mesh;
  private readonly eyeMat: THREE.MeshStandardMaterial;
  private readonly accentStripMat: THREE.MeshStandardMaterial;

  private readonly sensorVisualGroup = new THREE.Group();
  private readonly sensorConeMesh: THREE.Mesh;
  private readonly sensorConeMat: THREE.MeshBasicMaterial;
  private readonly sensorRayMesh: THREE.Mesh;
  private readonly sensorHitDot: THREE.Mesh;

  private ledColor = new THREE.Color(0x06b6d4);
  private expression: RobotExpression = 'normal';
  private expressionTimer = 0;
  private blinkTimer = 2.4;
  private isBlinking = false;
  private pulsePhase = 0;

  // Bounce & victory animation state
  private bounceTime = 0;
  private bounceActive = false;
  private victoryActive = false;
  private victoryTime = 0;

  readonly wheelRadius = 0.14;
  readonly wheelBase = 0.44;
  readonly sensorMountZ = -0.34;
  readonly sensorMountY = 0.24;

  constructor() {
    this.root.add(this.bodyTiltGroup);

    // ---- Materials ----
    const chassisMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.28,
      metalness: 0.15,
    });
    const darkTrimMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.45,
      metalness: 0.3,
    });
    const blueShellMat = new THREE.MeshStandardMaterial({
      color: 0x3b82f6,
      roughness: 0.3,
      metalness: 0.2,
    });
    const rubberMat = new THREE.MeshStandardMaterial({
      color: 0x18181b,
      roughness: 0.85,
      metalness: 0.05,
    });
    const rimMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.35,
      metalness: 0.45,
    });
    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xdbeafe,
      roughness: 0.15,
      metalness: 0.85,
    });

    this.accentStripMat = new THREE.MeshStandardMaterial({
      color: this.ledColor,
      emissive: this.ledColor,
      emissiveIntensity: 0.8,
      roughness: 0.2,
    });

    // ---- Main Rounded Chassis ----
    const lowerBase = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.56), darkTrimMat);
    lowerBase.position.set(0, 0.14, 0.01);
    lowerBase.castShadow = true;
    lowerBase.receiveShadow = true;
    this.bodyTiltGroup.add(lowerBase);

    const upperBody = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.22, 0.52), chassisMat);
    upperBody.position.set(0, 0.28, 0.0);
    upperBody.castShadow = true;
    upperBody.receiveShadow = true;
    this.bodyTiltGroup.add(upperBody);

    // Cute rounded hood dome on top
    const topCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.23, 0.09, 20),
      blueShellMat,
    );
    topCap.position.set(0, 0.42, 0.02);
    topCap.castShadow = true;
    this.bodyTiltGroup.add(topCap);

    // Glowing side racing accent strips
    const leftStrip = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.04, 0.42), this.accentStripMat);
    leftStrip.position.set(-0.225, 0.29, 0.0);
    this.bodyTiltGroup.add(leftStrip);

    const rightStrip = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.04, 0.42), this.accentStripMat);
    rightStrip.position.set(0.225, 0.29, 0.0);
    this.bodyTiltGroup.add(rightStrip);

    // Rounded front bumper
    const bumper = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.07, 0.08), blueShellMat);
    bumper.position.set(0, 0.13, -0.29);
    bumper.castShadow = true;
    this.bodyTiltGroup.add(bumper);

    // ---- Expressive Face Visor & LED Eyes (facing -Z) ----
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.04), darkTrimMat);
    visor.position.set(0, 0.30, -0.26);
    this.bodyTiltGroup.add(visor);

    this.eyeMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.5,
      roughness: 0.1,
    });

    const eyeGeo = new THREE.BoxGeometry(0.08, 0.065, 0.02);
    this.eyeLeftMesh = new THREE.Mesh(eyeGeo, this.eyeMat);
    this.eyeLeftMesh.position.set(-0.085, 0.305, -0.28);
    this.bodyTiltGroup.add(this.eyeLeftMesh);

    this.eyeRightMesh = new THREE.Mesh(eyeGeo, this.eyeMat);
    this.eyeRightMesh.position.set(0.085, 0.305, -0.28);
    this.bodyTiltGroup.add(this.eyeRightMesh);

    // ---- Front Ultrasonic Distance Sensor Barrels ----
    const sensorHousing = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 0.06), darkTrimMat);
    sensorHousing.position.set(0, 0.20, -0.28);
    this.bodyTiltGroup.add(sensorHousing);

    const barrelGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.05, 14);
    barrelGeo.rotateX(Math.PI / 2);
    const leftBarrel = new THREE.Mesh(barrelGeo, chromeMat);
    leftBarrel.position.set(-0.055, 0.20, -0.31);
    this.bodyTiltGroup.add(leftBarrel);

    const rightBarrel = new THREE.Mesh(barrelGeo, chromeMat);
    rightBarrel.position.set(0.055, 0.20, -0.31);
    this.bodyTiltGroup.add(rightBarrel);

    // ---- Top Antenna & Status Beacon ----
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.14, 10), darkTrimMat);
    stalk.position.set(0, 0.51, 0.02);
    this.bodyTiltGroup.add(stalk);

    this.beaconMat = new THREE.MeshStandardMaterial({
      color: this.ledColor,
      emissive: this.ledColor,
      emissiveIntensity: 1.4,
      roughness: 0.15,
    });
    const beaconBulb = new THREE.Mesh(new THREE.SphereGeometry(0.055, 16, 12), this.beaconMat);
    beaconBulb.position.set(0, 0.60, 0.02);
    this.bodyTiltGroup.add(beaconBulb);

    this.beaconLight = new THREE.PointLight(this.ledColor, 0.9, 2.4);
    this.beaconLight.position.set(0, 0.66, 0.02);
    this.bodyTiltGroup.add(this.beaconLight);

    // ---- Left & Right Independently Driven Wheels ----
    const buildWheel = (targetGroup: THREE.Group, xPos: number) => {
      targetGroup.position.set(xPos, this.wheelRadius, -0.04);

      const tireGeo = new THREE.CylinderGeometry(
        this.wheelRadius,
        this.wheelRadius,
        0.085,
        24,
      );
      tireGeo.rotateZ(Math.PI / 2);
      const tire = new THREE.Mesh(tireGeo, rubberMat);
      tire.castShadow = true;
      tire.receiveShadow = true;
      targetGroup.add(tire);

      const hubGeo = new THREE.CylinderGeometry(0.082, 0.082, 0.095, 16);
      hubGeo.rotateZ(Math.PI / 2);
      const hub = new THREE.Mesh(hubGeo, rimMat);
      targetGroup.add(hub);

      // Visible spoke bar so kids clearly see each wheel spinning!
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.028, 0.19), chassisMat);
      targetGroup.add(spoke);

      const crossSpoke = new THREE.Mesh(new THREE.BoxGeometry(0.102, 0.19, 0.028), darkTrimMat);
      targetGroup.add(crossSpoke);

      this.root.add(targetGroup);
    };

    buildWheel(this.leftWheelGroup, -this.wheelBase / 2 - 0.03);
    buildWheel(this.rightWheelGroup, this.wheelBase / 2 + 0.03);

    // ---- Rear Caster Ball ----
    const casterMount = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.07, 12), darkTrimMat);
    casterMount.position.set(0, 0.09, 0.22);
    this.bodyTiltGroup.add(casterMount);

    this.casterBall = new THREE.Mesh(new THREE.SphereGeometry(0.055, 16, 12), chromeMat);
    this.casterBall.position.set(0, 0.055, 0.22);
    this.casterBall.castShadow = true;
    this.root.add(this.casterBall);

    // ---- Front Ultrasonic Sensor Cone & Live Ray Visualization ----
    this.sensorVisualGroup.position.set(0, this.sensorMountY, this.sensorMountZ);

    // Translucent ultrasonic cone extending forward along -Z
    const coneGeo = new THREE.ConeGeometry(0.45, 1.0, 20, 1, true);
    // By default ConeGeometry apex is at +Y/2 and base at -Y/2.
    // Rotate +X by PI/2 so apex is at z=+0.5 and base at z=-0.5, then translate by -0.5 so apex sits at z=0!
    coneGeo.rotateX(Math.PI / 2);
    coneGeo.translate(0, 0, -0.5);

    this.sensorConeMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.18,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.sensorConeMesh = new THREE.Mesh(coneGeo, this.sensorConeMat);
    this.sensorVisualGroup.add(this.sensorConeMesh);

    // Crisp center ray line
    const rayGeo = new THREE.CylinderGeometry(0.012, 0.012, 1.0, 8);
    rayGeo.rotateX(Math.PI / 2);
    rayGeo.translate(0, 0, -0.5);
    const rayMat = new THREE.MeshBasicMaterial({
      color: 0x67e8f9,
      transparent: true,
      opacity: 0.75,
    });
    this.sensorRayMesh = new THREE.Mesh(rayGeo, rayMat);
    this.sensorVisualGroup.add(this.sensorRayMesh);

    // Glowing dot where ray hits nearest obstacle
    this.sensorHitDot = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 12, 10),
      new THREE.MeshBasicMaterial({ color: 0xf43f5e }),
    );
    this.sensorVisualGroup.add(this.sensorHitDot);

    this.root.add(this.sensorVisualGroup);
  }

  setLedColor(hexColor: string): void {
    try {
      this.ledColor.set(hexColor);
    } catch {
      this.ledColor.set(0x06b6d4);
    }
    this.beaconMat.color.copy(this.ledColor);
    this.beaconMat.emissive.copy(this.ledColor);
    this.beaconLight.color.copy(this.ledColor);
    this.accentStripMat.color.copy(this.ledColor);
    this.accentStripMat.emissive.copy(this.ledColor);

    if (this.expression !== 'oops') {
      this.eyeMat.color.copy(this.ledColor);
      this.eyeMat.emissive.copy(this.ledColor);
    }
  }

  setExpression(expr: RobotExpression, durationSec = 0): void {
    this.expression = expr;
    this.expressionTimer = durationSec;
    this.applyEyeStyle();
  }

  setSensorVisible(visible: boolean): void {
    this.sensorVisualGroup.visible = visible;
  }

  triggerBounce(): void {
    this.bounceActive = true;
    this.bounceTime = 0;
    this.setExpression('oops', 1.4);
  }

  triggerVictory(): void {
    this.victoryActive = true;
    this.victoryTime = 0;
    this.setExpression('excited', 4.0);
  }

  resetAnimations(): void {
    this.bounceActive = false;
    this.bounceTime = 0;
    this.victoryActive = false;
    this.victoryTime = 0;
    this.bodyTiltGroup.position.set(0, 0, 0);
    this.bodyTiltGroup.rotation.set(0, 0, 0);
    this.setExpression('normal');
  }

  /**
   * Update wheel rotations, sensor cone length, eye blinks, bounce, and victory hops.
   */
  update(
    dt: number,
    leftVelMetersPerSec: number,
    rightVelMetersPerSec: number,
    frontDistanceMeters: number,
  ): void {
    // Rotate driven wheels accurately based on linear velocity (omega = v / R).
    // Facing -Z means forward motion rotates wheels negatively around local +X!
    const dLeftAngle = -(leftVelMetersPerSec / this.wheelRadius) * dt;
    const dRightAngle = -(rightVelMetersPerSec / this.wheelRadius) * dt;
    this.leftWheelGroup.rotation.x += dLeftAngle;
    this.rightWheelGroup.rotation.x += dRightAngle;

    // Spin rear caster ball with average speed
    const avgV = (leftVelMetersPerSec + rightVelMetersPerSec) * 0.5;
    this.casterBall.rotation.x -= (avgV / 0.055) * dt;

    // Update ultrasonic cone and hit marker (vivid 3-tier proximity color feedback!)
    const clampedDist = Math.max(0.15, Math.min(4.8, frontDistanceMeters));
    this.sensorConeMesh.scale.set(
      Math.max(0.35, Math.min(1.4, clampedDist * 0.36)),
      Math.max(0.35, Math.min(1.4, clampedDist * 0.36)),
      clampedDist,
    );
    this.sensorRayMesh.scale.set(1, 1, clampedDist);

    const isDanger = frontDistanceMeters < 0.6;
    const isCaution = !isDanger && frontDistanceMeters < 1.25;
    if (isDanger) {
      this.sensorConeMat.color.setHex(0xf43f5e);
      this.sensorConeMat.opacity = 0.32 + Math.sin(this.pulsePhase * 3) * 0.08;
    } else if (isCaution) {
      this.sensorConeMat.color.setHex(0xf59e0b);
      this.sensorConeMat.opacity = 0.24;
    } else {
      this.sensorConeMat.color.setHex(0x22d3ee);
      this.sensorConeMat.opacity = 0.16;
    }

    if (frontDistanceMeters < 4.95) {
      this.sensorHitDot.visible = true;
      this.sensorHitDot.position.set(0, 0, -clampedDist);
      const dotScale = isDanger ? 1.55 : isCaution ? 1.25 : 1.0;
      this.sensorHitDot.scale.setScalar(dotScale);
    } else {
      this.sensorHitDot.visible = false;
    }

    // Pulse beacon gently
    this.pulsePhase += dt * 3.5;
    this.beaconMat.emissiveIntensity = 1.15 + Math.sin(this.pulsePhase) * 0.35;

    // Expression timer & blinking
    if (this.expressionTimer > 0) {
      this.expressionTimer -= dt;
      if (this.expressionTimer <= 0) {
        this.expression = 'normal';
        this.applyEyeStyle();
      }
    }

    this.blinkTimer -= dt;
    if (!this.isBlinking && this.blinkTimer <= 0) {
      this.isBlinking = true;
      this.blinkTimer = 0.13;
    } else if (this.isBlinking && this.blinkTimer <= 0) {
      this.isBlinking = false;
      this.blinkTimer = 2.2 + Math.random() * 2.5;
    }

    const blinkScaleY = this.isBlinking ? 0.12 : 1.0;
    const baseEyeY = this.expression === 'happy' || this.expression === 'excited' ? 0.72 : 1.0;
    this.eyeLeftMesh.scale.y = baseEyeY * blinkScaleY;
    this.eyeRightMesh.scale.y = baseEyeY * blinkScaleY;

    // Bounce animation on collision
    if (this.bounceActive) {
      this.bounceTime += dt;
      const dur = 0.55;
      if (this.bounceTime >= dur) {
        this.bounceActive = false;
        this.bodyTiltGroup.position.y = 0;
        this.bodyTiltGroup.rotation.set(0, 0, 0);
      } else {
        const t = this.bounceTime / dur;
        const decay = 1 - t;
        this.bodyTiltGroup.position.y = Math.abs(Math.sin(t * Math.PI * 2.5)) * 0.14 * decay;
        this.bodyTiltGroup.rotation.x = Math.sin(t * Math.PI * 3) * 0.22 * decay;
        this.bodyTiltGroup.rotation.z = Math.cos(t * Math.PI * 4) * 0.12 * decay;
      }
    } else if (this.victoryActive) {
      this.victoryTime += dt;
      const hop = Math.abs(Math.sin(this.victoryTime * 6.5)) * 0.16;
      this.bodyTiltGroup.position.y = hop;
      this.bodyTiltGroup.rotation.z = Math.sin(this.victoryTime * 6.5) * 0.08;
      this.bodyTiltGroup.rotation.x = 0;
    } else {
      // Subtle wheel pitch tilt when accelerating
      const targetPitch = THREE.MathUtils.clamp(avgV * 0.04, -0.06, 0.06);
      this.bodyTiltGroup.rotation.x += (targetPitch - this.bodyTiltGroup.rotation.x) * Math.min(1, dt * 10);
      this.bodyTiltGroup.position.y += (0 - this.bodyTiltGroup.position.y) * Math.min(1, dt * 10);
      this.bodyTiltGroup.rotation.z += (0 - this.bodyTiltGroup.rotation.z) * Math.min(1, dt * 10);
    }
  }

  private applyEyeStyle(): void {
    switch (this.expression) {
      case 'oops':
        this.eyeMat.color.setHex(0xfb7185);
        this.eyeMat.emissive.setHex(0xf43f5e);
        this.eyeLeftMesh.rotation.z = 0.35;
        this.eyeRightMesh.rotation.z = -0.35;
        break;
      case 'happy':
      case 'excited':
        this.eyeMat.color.setHex(0xfde047);
        this.eyeMat.emissive.setHex(0xfacc15);
        this.eyeLeftMesh.rotation.z = -0.2;
        this.eyeRightMesh.rotation.z = 0.2;
        break;
      default:
        this.eyeMat.color.copy(this.ledColor);
        this.eyeMat.emissive.copy(this.ledColor);
        this.eyeLeftMesh.rotation.z = 0;
        this.eyeRightMesh.rotation.z = 0;
        break;
    }
  }
}
