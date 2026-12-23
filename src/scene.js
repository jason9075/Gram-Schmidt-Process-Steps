import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { add, length, scale, subtract } from './algorithm.js';

const ZERO = [0, 0, 0];
const UP = new THREE.Vector3(0, 1, 0);
const ANIMATION_MS = 800;
// Maths convention: z points up. three.js has y up, so rotate the axes.
const toWorld = (v) => new THREE.Vector3(v[0], v[2], -v[1]);
const mix = (a, b, t) => add(scale(a, 1 - t), scale(b, t));
const ease = (t) => 1 - (1 - t) ** 3;
const isZero = (v) => length(v) < 1e-9;

const SHAFT = new THREE.CylinderGeometry(1, 1, 1, 20).translate(0, 0.5, 0);
const HEAD = new THREE.ConeGeometry(1, 1, 28).translate(0, -0.5, 0);
const BALL = new THREE.SphereGeometry(1, 40, 28);

function boxEdges(vectors) {
  const [a, b, c] = vectors;
  const corner = (i) => add(add(scale(a, i & 1), scale(b, (i >> 1) & 1)), scale(c, (i >> 2) & 1));
  const edges = [];
  for (let i = 0; i < 8; i += 1) {
    for (const bit of [1, 2, 4]) {
      if (!(i & bit)) edges.push([corner(i), corner(i | bit)]);
    }
  }
  return { corners: Array.from({ length: 8 }, (_, i) => corner(i)), edges };
}

/** Picks the viewing direction in which the arrows overlap least. */
function bestDirection(vectors) {
  const units = [];
  vectors.filter((v) => !isZero(v)).forEach((v) => {
    const unit = toWorld(v).normalize();
    if (units.every((other) => other.distanceTo(unit) > 0.2)) units.push(unit);
  });
  let best = { score: -1, direction: new THREE.Vector3(1, 0.7, 1).normalize() };
  for (let elevation = 15; elevation <= 45; elevation += 10) {
    for (let azimuth = 0; azimuth < 360; azimuth += 10) {
      const direction = new THREE.Vector3().setFromSphericalCoords(
        1, THREE.MathUtils.degToRad(90 - elevation), THREE.MathUtils.degToRad(azimuth),
      );
      const flat = units.map((unit) => unit.clone().projectOnPlane(direction));
      let score = Math.min(1, ...flat.map((p) => p.length() * 1.2));
      flat.forEach((p, i) => flat.slice(i + 1).forEach((q) => {
        score = Math.min(score, p.distanceTo(q));
      }));
      if (score > best.score) best = { score, direction };
    }
  }
  return best.direction;
}

export function createScene(container, labelLayer) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  container.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.01, 1000);
  // Plain wheel scrolls the page; ctrl+wheel (or a trackpad pinch) zooms.
  container.addEventListener('wheel', (event) => {
    if (!event.ctrlKey) event.stopPropagation();
  }, { capture: true });
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.enablePan = false;
  renderer.domElement.style.touchAction = 'pan-y';

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let colors = {};
  let content = new THREE.Group();
  let labels = [];
  let current = null;
  let boxVisible = false;
  let radius = 3;
  let direction = null;
  let dirty = true;
  let animation = null;
  scene.add(content);
  controls.addEventListener('change', () => { dirty = true; });

  function readColors() {
    const style = getComputedStyle(document.documentElement);
    const read = (name) => new THREE.Color(style.getPropertyValue(name).trim());
    colors = { vector: [read('--v1'), read('--v2'), read('--v3')], ink: read('--ink'), axis: read('--axis') };
  }

  const material = (color, opacity = 1) => new THREE.MeshBasicMaterial({
    color, opacity, transparent: opacity < 1, depthWrite: opacity === 1, side: THREE.DoubleSide,
  });

  function rod(color, thickness, opacity) {
    const mesh = new THREE.Mesh(SHAFT, material(color, opacity));
    content.add(mesh);
    return (from, to) => {
      const start = toWorld(from);
      const span = toWorld(to).sub(start);
      const size = span.length();
      mesh.visible = size > 1e-6;
      if (!mesh.visible) return;
      mesh.position.copy(start);
      mesh.quaternion.setFromUnitVectors(UP, span.normalize());
      mesh.scale.set(thickness * radius, size, thickness * radius);
    };
  }

  function arrow(color, { thickness = 0.014, opacity = 1 } = {}) {
    const paint = material(color, opacity);
    const shaft = new THREE.Mesh(SHAFT, paint);
    const head = new THREE.Mesh(HEAD, paint);
    content.add(shaft, head);
    return (from, to) => {
      const start = toWorld(from);
      const end = toWorld(to);
      const span = end.clone().sub(start);
      const size = span.length();
      shaft.visible = size > 1e-6;
      head.visible = shaft.visible;
      if (!shaft.visible) return;
      const width = thickness * radius;
      const headLength = Math.min(width * 6.5, size * 0.42);
      span.normalize();
      shaft.position.copy(start);
      shaft.quaternion.setFromUnitVectors(UP, span);
      shaft.scale.set(width, size - headLength * 0.95, width);
      head.position.copy(end);
      head.quaternion.copy(shaft.quaternion);
      head.scale.set(headLength * 0.36, headLength, headLength * 0.36);
    };
  }

  function dashes(color, from, to) {
    const count = Math.max(3, Math.round(length(subtract(to, from)) / (radius * 0.075)));
    for (let i = 0; i < count; i += 1) {
      rod(color, 0.005)(mix(from, to, i / count), mix(from, to, (i + 0.55) / count));
    }
  }

  /** Small square showing that `a` and `b` meet at 90 degrees at `corner`. */
  function rightAngle(corner, a, b) {
    if (isZero(a) || isZero(b)) return;
    const size = Math.min(radius * 0.085, length(a) * 0.4, length(b) * 0.4);
    const p = scale(a, size / length(a));
    const q = scale(b, size / length(b));
    const far = add(corner, add(p, q));
    rod(colors.ink, 0.0045)(add(corner, p), far);
    rod(colors.ink, 0.0045)(add(corner, q), far);
  }

  function label(html, tone, position, { away = ZERO, faint = false } = {}) {
    const node = document.createElement('span');
    node.className = `tag t${tone}${faint ? ' faint' : ''}`;
    node.innerHTML = html;
    labelLayer.append(node);
    const item = { node, position, away };
    labels.push(item);
    return item;
  }

  const name = (symbol, i) => `<i>${symbol}</i><sub>${i + 1}</sub>`;
  const partial = (i, count) => `<i>v</i><sub>${i + 1}</sub>${'′'.repeat(count)}`;

  function drawVector(vector, i, symbol, options = {}) {
    if (isZero(vector)) return;
    arrow(colors.vector[i], options)(ZERO, vector);
    label(name(symbol, i), i + 1, vector, { faint: options.opacity < 1 });
  }

  const GHOST = { thickness: 0.007, opacity: 0.45 };

  function drawAxes() {
    ['x', 'y', 'z'].forEach((axis, i) => {
      const tip = ZERO.map((_, index) => (index === i ? radius * 0.62 : 0));
      rod(colors.axis, 0.003)(ZERO, tip);
      label(`<i>${axis}</i>`, 'axis', tip);
    });
    const origin = new THREE.Mesh(BALL, material(colors.ink));
    origin.scale.setScalar(radius * 0.02);
    content.add(origin);
  }

  function drawPlane(a, b) {
    const size = radius * 0.8;
    const corners = [[1, 1], [-1, 1], [-1, -1], [1, -1]]
      .map(([p, q]) => add(scale(a, p * size), scale(b, q * size)));
    const geometry = new THREE.BufferGeometry().setFromPoints(corners.map(toWorld));
    geometry.setIndex([0, 1, 2, 0, 2, 3]);
    content.add(new THREE.Mesh(geometry, material(colors.ink, 0.06)));
    corners.forEach((corner, i) => rod(colors.ink, 0.002, 0.3)(corner, corners[(i + 1) % 4]));
  }

  function clear() {
    content.traverse((child) => {
      if (!child.isMesh) return;
      child.material.dispose();
      if (![SHAFT, HEAD, BALL].includes(child.geometry)) child.geometry.dispose();
    });
    scene.remove(content);
    content = new THREE.Group();
    scene.add(content);
    labelLayer.textContent = '';
    labels = [];
  }

  /** Builds the still parts and returns a function drawing the moving ones. */
  function build({ vectors, result, step }) {
    const { type, k, j } = step;
    const v = vectors[k];
    const { e } = result;
    drawAxes();
    if (boxVisible) {
      boxEdges(vectors).edges.forEach(([from, to]) => rod(colors.ink, 0.003, 0.4)(from, to));
    }

    const basis = e.slice(0, type === 'normalize' ? k : step.eCount);
    basis.forEach((unit, i) => drawVector(unit, i, 'e', { thickness: 0.02 }));
    if (k === 2 && type !== 'finish' && basis.filter((unit) => !isZero(unit)).length === 2) {
      drawPlane(basis[0], basis[1]);
    }

    if (type === 'finish') {
      vectors.forEach((vector, i) => drawVector(vector, i, 'v', GHOST));
      e.forEach((a, i) => e.slice(i + 1).forEach((b) => rightAngle(ZERO, a, b)));
      return () => {};
    }
    vectors.forEach((vector, i) => { if (i > k) drawVector(vector, i, 'v', GHOST); });

    if (type === 'start') {
      drawVector(v, k, 'v');
      return () => {};
    }

    if (type === 'normalize') {
      if (step.dependent) return () => {};
      const ball = new THREE.Mesh(BALL, material(colors.ink, 0.07));
      content.add(ball);
      basis.forEach((unit) => rightAngle(ZERO, unit, e[k]));
      if (step.norm > 1.15) {
        rod(colors.vector[k], 0.005, 0.45)(ZERO, step.rest);
        label(name('u', k), k + 1, step.rest, { faint: true });
      }
      const moving = arrow(colors.vector[k], { thickness: 0.02 });
      const tag = label(name('e', k), k + 1, step.rest);
      return (t) => {
        tag.position = mix(step.rest, e[k], t);
        moving(ZERO, tag.position);
      };
    }

    // project / subtract
    const reach = Math.max(radius * 0.8, Math.abs(step.coefficient) * 1.1);
    rod(colors.vector[j], 0.003, 0.7)(scale(e[j], -reach), scale(e[j], reach));
    const restBefore = subtract(step.before, step.shadow);
    const hasShadow = Math.abs(step.coefficient) > 1e-9;
    const shadowTag = `<i>r</i><sub>${j + 1}${k + 1}</sub> ${name('e', j)}`;

    if (type === 'project') {
      if (step.index > 0) {
        drawVector(v, k, 'v', GHOST);
        arrow(colors.vector[k])(ZERO, step.before);
        label(partial(k, step.index), k + 1, step.before);
      } else {
        drawVector(v, k, 'v');
      }
      if (!hasShadow) {
        rightAngle(ZERO, e[j], step.before);
        return () => {};
      }
      if (!isZero(restBefore) && length(restBefore) > 1e-6) {
        dashes(colors.ink, step.before, step.shadow);
        rightAngle(step.shadow, scale(step.shadow, -1), restBefore);
      }
      const shadow = rod(colors.vector[j], 0.036, 0.42);
      label(shadowTag, j + 1, scale(step.shadow, 0.5), { away: scale(restBefore, -1) });
      return (t) => shadow(ZERO, scale(step.shadow, t));
    }

    drawVector(v, k, 'v', GHOST);
    if (hasShadow) {
      rod(colors.vector[j], 0.036, 0.22)(ZERO, step.shadow);
      label(shadowTag, j + 1, scale(step.shadow, 0.5), { away: scale(step.rest, -1), faint: true });
      if (!step.dependent) dashes(colors.ink, step.before, step.shadow);
    }
    if (step.dependent) return () => {};
    basis.slice(0, step.last ? undefined : j + 1).forEach((unit) => rightAngle(ZERO, unit, step.rest));
    const moving = arrow(colors.vector[k]);
    const tag = label(step.last ? name('u', k) : partial(k, step.index + 1), k + 1, step.rest);
    return (t) => {
      const from = scale(step.shadow, 1 - t);
      moving(from, add(from, step.rest));
      tag.position = add(from, step.rest);
    };
  }

  function fit() {
    const { vectors, result } = current;
    const width = container.clientWidth;
    const height = container.clientHeight;
    if (!width || !height || !direction) return;
    camera.aspect = width / height;
    camera.position.copy(direction);
    camera.up.copy(UP);
    camera.lookAt(0, 0, 0);
    camera.updateMatrix(); // the axes below are read from this matrix
    const right = new THREE.Vector3().setFromMatrixColumn(camera.matrix, 0);
    const top = new THREE.Vector3().setFromMatrixColumn(camera.matrix, 1);
    const points = [ZERO, ...vectors, ...result.u, ...result.e,
      ...result.steps.filter((step) => step.shadow).map((step) => step.shadow),
      ...(boxVisible ? boxEdges(vectors).corners : [])].map(toWorld);
    const extent = (axis) => {
      const values = points.map((point) => point.dot(axis));
      return [Math.min(...values), Math.max(...values)];
    };
    const [x0, x1] = extent(right);
    const [y0, y1] = extent(top);
    const [, depth] = extent(direction);
    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const padding = 1.24;
    const distance = Math.max(
      ((x1 - x0) / 2) * padding / (tan * camera.aspect),
      ((y1 - y0) / 2) * padding / tan,
    ) + Math.max(depth, 0);
    const target = right.multiplyScalar((x0 + x1) / 2).add(top.multiplyScalar((y0 + y1) / 2));
    controls.target.copy(target);
    camera.position.copy(target).addScaledVector(direction, distance);
    camera.near = distance / 100;
    camera.far = distance * 20;
    camera.updateProjectionMatrix();
    controls.update();
    dirty = true;
  }

  function placeLabels() {
    const width = container.clientWidth;
    const height = container.clientHeight;
    const toScreen = (v) => {
      const p = toWorld(v).project(camera);
      return { x: (p.x + 1) * width / 2, y: (1 - p.y) * height / 2 };
    };
    const origin = toScreen(ZERO);
    const placed = [];
    labels.forEach(({ node, position, away }) => {
      const at = toScreen(position);
      const reference = isZero(away) ? origin : toScreen(subtract(position, away));
      let dx = at.x - reference.x;
      let dy = at.y - reference.y;
      const size = Math.hypot(dx, dy) || 1;
      dx /= size;
      dy /= size;
      const halfWidth = node.offsetWidth / 2;
      const gap = (isZero(away) ? 8 : 16) + Math.abs(dx) * halfWidth + Math.abs(dy) * 10;
      let x = at.x + dx * gap;
      let y = at.y + dy * gap;
      // Slide sideways until the label is clear of the ones already placed.
      for (let tries = 0; tries < 8; tries += 1) {
        const hit = placed.find((other) => Math.abs(other.x - x) < other.halfWidth + halfWidth + 3 && Math.abs(other.y - y) < 22);
        if (!hit) break;
        x += -dy * 14 + dx * 5;
        y += dx * 14 + dy * 5;
      }
      x = Math.min(width - 18, Math.max(18, x));
      y = Math.min(height - 14, Math.max(14, y));
      placed.push({ x, y, halfWidth });
      node.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
    });
  }

  function frame(now) {
    requestAnimationFrame(frame);
    if (animation) {
      const t = Math.min(1, (now - animation.start) / ANIMATION_MS);
      animation.draw(ease(Math.max(0, t)));
      if (t >= 1) animation = null;
      dirty = true;
    }
    controls.update();
    if (!dirty) return;
    dirty = false;
    renderer.render(scene, camera);
    placeLabels();
  }

  function draw(animate) {
    clear();
    const move = build(current);
    const run = animate && !reducedMotion.matches;
    move(run ? 0 : 1);
    animation = run ? { start: performance.now(), draw: move } : null;
    dirty = true;
  }

  new ResizeObserver(() => {
    renderer.setSize(container.clientWidth, container.clientHeight, false);
    if (current) fit();
  }).observe(container);

  readColors();
  requestAnimationFrame(frame);

  return {
    show(next, { animate = false } = {}) {
      const newVectors = JSON.stringify(next.vectors) !== JSON.stringify(current?.vectors);
      current = next;
      if (newVectors) {
        radius = Math.max(1.2, ...next.vectors.map(length));
        direction = bestDirection([...next.vectors, ...next.result.e]);
        fit();
      }
      draw(animate);
    },
    resetView: fit,
    setBox(visible) {
      boxVisible = visible;
      fit();
      draw(false);
    },
    refreshColors() {
      readColors();
      if (current) draw(false);
    },
  };
}
