const rad = Math.PI / 180;
const vector = (p) => [
  Math.cos(p[4] * rad) * Math.cos(p[5] * rad),
  Math.sin(p[4] * rad),
  -Math.cos(p[4] * rad) * Math.sin(p[5] * rad),
];
export async function draw(el, points, flat, markers, onSelect, low) {
  let vectors = points.map(vector),
    km = 0,
    path = [];
  for (let i = 1; i < vectors.length; i++) {
    let a = vectors[i - 1],
      b = vectors[i],
      angle = Math.acos(
        Math.min(
          1,
          Math.max(
            -1,
            a.reduce((s, x, k) => s + x * b[k], 0),
          ),
        ),
      );
    km += angle * 6371;
    if (angle)
      for (let j = 0; j <= 100; j++) {
        let t = j / 100;
        path.push(
          a.map(
            (x, k) =>
              (Math.sin(angle * (1 - t)) * x + Math.sin(angle * t) * b[k]) /
              Math.sin(angle),
          ),
        );
      }
  }
  document.querySelector("#distance").textContent = km
    ? " · " + Math.round(km).toLocaleString("en-GB") + " km"
    : "";
  let w = el.clientWidth,
    h = Math.min(w * 0.85, innerHeight * 0.52),
    canvas = document.createElement("canvas");
  el.append(canvas);
  if (flat) {
    canvas.width = 1600;
    canvas.height = 800;
    let ctx = canvas.getContext("2d"),
      img = new Image();
    img.src = "earth-night.jpg";
    await img.decode();
    ctx.drawImage(img, 0, 0, 1600, 800);
    let xy = (p) => [((180 + p[5]) / 360) * 1600, ((90 - p[4]) / 180) * 800];
    ctx.beginPath();
    let last = -1e4;
    for (let [x, y, z] of path) {
      let [u, v] = xy([
        0,
        0,
        0,
        0,
        Math.asin(y) / rad,
        Math.atan2(-z, x) / rad,
      ]);
      if (Math.abs(u - last) > 800) ctx.moveTo(u, v);
      else ctx.lineTo(u, v);
      last = u;
    }
    ctx.strokeStyle = "#66edff";
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.font = "bold 28px Arial";
    ctx.fillStyle = "#fff";
    ctx.shadowColor = "#008fff";
    ctx.shadowBlur = 10;
    for (let [p, t] of [...points.map((p) => [p, p[0]]), ...markers]) {
      let [x, y] = xy(p);
      ctx.fillText("● " + t, x, y);
    }
    canvas.style.touchAction = "auto";
    canvas.onclick = (e) => {
      let box = canvas.getBoundingClientRect(),
        x = ((e.clientX - box.left) / box.width) * 1600,
        y = ((e.clientY - box.top) / box.height) * 800;
      let hit = markers.find(
        ([p]) => Math.abs(x - xy(p)[0]) < 100 && Math.abs(y - xy(p)[1]) < 30,
      );
      if (hit) onSelect(hit[2]);
    };
    return () => {};
  }
  let T = await import("./three.js"),
    renderer = new T.WebGLRenderer({ canvas, antialias: true }),
    scene = new T.Scene(),
    camera = new T.PerspectiveCamera(44, w / h, 0.01, 50),
    world = new T.Group();
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
  renderer.setSize(w, h);
  renderer.setClearColor(0x020916);
  scene.add(world);
  let loader = new T.TextureLoader(),
    day = loader.load("earth-blue-marble.jpg"),
    night = loader.load("earth-night.jpg");
  let earth = new T.Mesh(
    new T.SphereGeometry(1, 96, 64),
    new T.ShaderMaterial({
      uniforms: { day: { value: day }, night: { value: night } },
      vertexShader:
        "varying vec2 v; varying vec3 n; void main(){v=uv;n=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader:
        "uniform sampler2D day,night;varying vec2 v; varying vec3 n;void main(){vec3 N=normalize(n);float light=smoothstep(-.15,.8,dot(N,normalize(vec3(-1.,.6,.25))));vec3 color=mix(texture2D(night,v).rgb,texture2D(day,v).rgb,light);gl_FragColor=vec4(color+vec3(.14,.54,1.)*pow(1.-max(N.z,0.),3.),1.);}",
    }),
  );
  world.add(earth);
  let center = new T.Vector3(
    ...(path[Math.floor(path.length / 2)] || vectors[0] || [1, 0, 0]),
  );
  world.rotation.order = "YXZ";
  world.quaternion.setFromUnitVectors(
    center.normalize(),
    new T.Vector3(0, 0, 1),
  );
  let V = (a) => new T.Vector3(...a);
  function dot(size, color) {
    let obj = new T.Mesh(
      new T.SphereGeometry(size, 14, 12),
      new T.MeshBasicMaterial({ color }),
    );
    world.add(obj);
    return obj;
  }
  for (let v of vectors) dot(0.018, 0x6dffff).position.copy(V(v));
  let curve, plane;
  if (path.length) {
    curve = new T.CatmullRomCurve3(
      path.map((v, j) =>
        V(v).multiplyScalar(
          1.004 + 0.09 * Math.sin(((j % 100) / 100) * Math.PI),
        ),
      ),
    );
    world.add(
      new T.Mesh(
        new T.TubeGeometry(curve, 200, 0.004, 6, false),
        new T.MeshBasicMaterial({ color: 0x46dfff }),
      ),
    );
    plane = new T.Mesh(
      new T.ConeGeometry(0.018, 0.065, 4),
      new T.MeshBasicMaterial({ color: 0xffffff }),
    );
    world.add(plane);
  }
  let pointers = new Map(),
    zoom = 3.25,
    frame,
    still = low || matchMedia("(prefers-reduced-motion:reduce)").matches;
  function render(t = 0) {
    camera.position.z = zoom;
    if (plane) {
      let s = still ? 0.5 : (t % 9000) / 9000;
      plane.position.copy(curve.getPoint(s));
      plane.quaternion.setFromUnitVectors(
        new T.Vector3(0, 1, 0),
        curve.getTangent(s),
      );
    }
    renderer.render(scene, camera);
  }
  function animate(t) {
    render(t);
    frame = requestAnimationFrame(animate);
  }
  if (still || !plane) {
    render();
    loader.manager.onLoad = () => render();
  } else animate(0);
  let dist = () => {
    let [a, b] = pointers.values();
    return b ? Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) : 0;
  };
  function scale(v) {
    zoom = Math.max(1.18, Math.min(5, v));
    render();
  }
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, e);
  };
  canvas.onpointermove = (e) => {
    let a = pointers.get(e.pointerId);
    if (!a) return;
    let d = dist();
    pointers.set(e.pointerId, e);
    if (d) scale((zoom * d) / (dist() || 1));
    else {
      world.rotateOnWorldAxis(
        new T.Vector3(0, 1, 0),
        (e.clientX - a.clientX) * 0.007,
      );
      world.rotateOnWorldAxis(
        new T.Vector3(1, 0, 0),
        (e.clientY - a.clientY) * 0.007,
      );
      render();
    }
  };
  canvas.onpointerup = canvas.onpointercancel = (e) =>
    pointers.delete(e.pointerId);
  canvas.onwheel = (e) => {
    e.preventDefault();
    scale(zoom + e.deltaY * 0.002);
  };
  return () => {
    cancelAnimationFrame(frame);
    scene.traverse((o) => {
      o.geometry?.dispose();
      o.material?.dispose();
    });
    day.dispose();
    night.dispose();
    renderer.dispose();
  };
}
