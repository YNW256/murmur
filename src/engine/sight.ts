import * as T from "three";

const VP = new T.Matrix4(),
  BALL = new T.Sphere();

/**
 * 镜头里有什么。往外多看一圈：转过 turn 弧度、走过 walk 米之内，上次挑出来的都还够用，
 * 不用每帧重新挑、重新传给显卡，边上也不会冒出一块空的。
 */
export class Sight {
  private from = new T.Vector3(1e9, 0, 0);
  private toward = new T.Quaternion();
  private lens = new T.Matrix4();
  private wider = new T.PerspectiveCamera();
  private frustum = new T.Frustum();
  constructor(
    private turn = 0.07,
    private walk = 0.3,
  ) {}
  /** 镜头动得够多，要重新挑了。返回 true 时，sees 已经换成新的 */
  moved(cam: T.PerspectiveCamera) {
    if (
      cam.position.distanceTo(this.from) <= this.walk &&
      this.toward.angleTo(cam.quaternion) <= this.turn &&
      this.lens.equals(cam.projectionMatrix)
    )
      return false;
    const { wider } = this,
      half = (cam.fov * Math.PI) / 360,
      more = this.turn * 1.1,
      tall = Math.tan(half + more);
    this.from.copy(cam.position);
    this.toward.copy(cam.quaternion);
    this.lens.copy(cam.projectionMatrix);
    wider.fov = (Math.atan(tall) * 360) / Math.PI;
    wider.aspect = Math.tan(Math.atan(Math.tan(half) * cam.aspect) + more) / tall;
    wider.near = cam.near;
    wider.far = cam.far;
    wider.updateProjectionMatrix();
    this.frustum.setFromProjectionMatrix(
      VP.copy(cam.matrixWorld).invert().premultiply(wider.projectionMatrix),
    );
    return true;
  }
  sees(x: number, y: number, z: number, r: number) {
    BALL.center.set(x, y, z);
    BALL.radius = r + this.walk;
    return this.frustum.intersectsSphere(BALL);
  }
}
