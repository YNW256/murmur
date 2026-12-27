type Kind = "图" | "网格";
/**
 * 显存的账：网页向显卡要了多少，图和画板一本，网格一本，删掉就划掉。
 * 只在开新的、扔旧的时候记一笔，平常画一帧里没有它的事。驱动自己留的、对齐用的空白不在里面，所以是个约数
 */
export class Ledger {
  /** 图、投影、倒影、抗锯齿的画板，字节 */ images = 0;
  /** 顶点和下标，字节 */ meshes = 0;
  private held = new Map<object, [Kind, number]>();
  constructor(gl: WebGL2RenderingContext) {
    /* 一个像素几个字节 */
    const size: Record<number, number> = {
        [gl.R8]: 1,
        [gl.RG8]: 2,
        [gl.R16F]: 2,
        [gl.DEPTH_COMPONENT16]: 2,
        [gl.RGBA16F]: 8,
        [gl.RG32F]: 8,
        [gl.RGBA32F]: 16,
      },
      /** 眼下绑着的是哪一个 */
      at = (target: number) =>
        gl.getParameter(
          target === gl.TEXTURE_2D
            ? gl.TEXTURE_BINDING_2D
            : target === gl.TEXTURE_3D
              ? gl.TEXTURE_BINDING_3D
              : target === gl.TEXTURE_2D_ARRAY
                ? gl.TEXTURE_BINDING_2D_ARRAY
                : target === gl.RENDERBUFFER
                  ? gl.RENDERBUFFER_BINDING
                  : target === gl.ARRAY_BUFFER
                    ? gl.ARRAY_BUFFER_BINDING
                    : target === gl.COPY_WRITE_BUFFER
                      ? gl.COPY_WRITE_BUFFER_BINDING
                      : target === gl.ELEMENT_ARRAY_BUFFER
                        ? gl.ELEMENT_ARRAY_BUFFER_BINDING
                        : gl.TEXTURE_BINDING_CUBE_MAP,
        ) as object | null,
      put = (target: number, kind: Kind, bytes: number) => {
        const o = at(target);
        if (!o) return;
        this.drop(o);
        this.held.set(o, [kind, bytes]);
        this[kind === "图" ? "images" : "meshes"] += bytes;
      },
      of = (format: number) => size[format] ?? 4,
      /* 直接盖在这一份显卡接口上：先记账，再照旧做 */
      on = (name: keyof WebGL2RenderingContext, note: (a: any[]) => void) => {
        const was = gl[name] as (...a: unknown[]) => unknown;
        Object.assign(gl, {
          [name]: (...a: unknown[]) => {
            note(a);
            return was.apply(gl, a);
          },
        });
      };
    on("texStorage2D", ([t, levels, f, w, h]) => put(t, "图", w * h * of(f) * (levels > 1 ? 4 / 3 : 1)));
    on("texStorage3D", ([t, levels, f, w, h, d]) =>
      put(t, "图", w * h * d * of(f) * (levels > 1 ? 4 / 3 : 1)),
    );
    on("texImage2D", (a) => {
      if (a[1]) return;
      const [w, h] = a.length > 6 ? [a[3], a[4]] : [a[5]?.width ?? 0, a[5]?.height ?? 0];
      put(a[0], "图", w * h * of(a[2]));
    });
    on("renderbufferStorage", ([t, f, w, h]) => put(t, "图", w * h * of(f)));
    on("renderbufferStorageMultisample", ([t, n, f, w, h]) => put(t, "图", w * h * n * of(f)));
    on("bufferData", ([t, data]) =>
      put(t, "网格", typeof data === "number" ? data : (data?.byteLength ?? 0)),
    );
    for (const name of ["deleteTexture", "deleteRenderbuffer", "deleteBuffer"] as const)
      on(name, ([o]) => o && this.drop(o));
  }
  private drop(o: object) {
    const was = this.held.get(o);
    if (!was) return;
    this.held.delete(o);
    this[was[0] === "图" ? "images" : "meshes"] -= was[1];
  }
}
