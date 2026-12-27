/** 读一份处理器用时记录（CDP Profiler 给的），列出谁最费时间。要看得懂名字，就用 build.mjs --dev 打出来的网页 */

/** 每个函数自己花的、连同它叫的一起花的，毫秒，从多到少 */
export const costs = (profile, [from, to] = [0, Infinity]) => {
  const byId = new Map(profile.nodes.map((n) => [n.id, n])),
    parent = new Map();
  for (const n of profile.nodes) for (const c of n.children ?? []) parent.set(c, n.id);
  const nameOf = (n) => {
      const { functionName, lineNumber } = n.callFrame;
      return (functionName || "（无名）") + ":" + (lineNumber + 1);
    },
    self = new Map(),
    total = new Map(),
    add = (m, k, v) => m.set(k, (m.get(k) ?? 0) + v);
  let t = profile.startTime;
  profile.samples.forEach((id, i) => {
    t += profile.timeDeltas[i];
    const dt = (profile.timeDeltas[i + 1] ?? 0) / 1000,
      at = (t - profile.startTime) / 1000;
    if (at < from || at > to) return;
    const seen = new Set();
    add(self, nameOf(byId.get(id)), dt);
    for (let k = id; k; k = parent.get(k)) {
      const name = nameOf(byId.get(k));
      if (!seen.has(name)) add(total, name, dt);
      seen.add(name);
    }
  });
  const sorted = (m) => [...m].sort((a, b) => b[1] - a[1]);
  return { self: sorted(self), total: sorted(total) };
};
export const list = (rows, many, per = 1) =>
  rows
    .slice(0, many)
    .map(([k, v]) => `${(v / per).toFixed(2).padStart(9)}  ${k}`)
    .join("\n");
/** 从上往下一层层看：谁叫了谁，各花多少。只留 least 毫秒以上的 */
export const tree = (profile, { from = 0, to = Infinity, least = 4, deep = 30 } = {}) => {
  const byId = new Map(profile.nodes.map((n) => [n.id, { ...n, t: 0 }]));
  let t = profile.startTime;
  profile.samples.forEach((id, i) => {
    t += profile.timeDeltas[i];
    const at = (t - profile.startTime) / 1000;
    if (at >= from && at <= to) byId.get(id).t += (profile.timeDeltas[i + 1] ?? 0) / 1000;
  });
  const sum = (n) => (n.all ??= n.t + (n.children ?? []).reduce((s, c) => s + sum(byId.get(c)), 0)),
    out = [],
    walk = (n, d) => {
      if (sum(n) < least || d > deep) return;
      const { functionName, lineNumber } = n.callFrame;
      out.push(
        `${"  ".repeat(d)}${n.all.toFixed(1)}（自己 ${n.t.toFixed(1)}） ${functionName || "（无名）"}:${lineNumber + 1}`,
      );
      for (const c of (n.children ?? []).map((c) => byId.get(c)).sort((a, b) => sum(b) - sum(a)))
        walk(c, d + 1);
    };
  walk(byId.get(profile.nodes[0].id), 0);
  return out.join("\n");
};
