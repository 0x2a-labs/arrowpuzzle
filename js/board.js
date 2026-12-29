// The board itself is written in Blood (see game/) and arrives as arrows.wasm.
// This file is the doorway: it lets Blood draw with WebGL, and gives the rest of
// the game a few plain functions to call.

// What a tap can do, in the order of `Outcome` in game/game.blood.
const OUTCOMES = ['nothing', 'left', 'locksOpen', 'finished', 'inTheWay', 'partnerInTheWay', 'locked', 'partnerLocked'];
// Numbers per corner, in groups of four. `STRIDE` in game/draw.blood.
const GROUPS = 4;
const calm = matchMedia('(prefers-reduced-motion: reduce)');

// The browser's half of `Gl` in game/scene.blood. `memory` gives Blood's memory,
// which moves when it grows, so it is looked up every time.
function drawing(canvas, memory) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' });
  if (!gl) throw new Error('This browser has no WebGL 2');
  let programs, meshes, uniforms, pictures, empty;

  function reset() {
    programs = [null];
    meshes = new Map();
    uniforms = new Float32Array(64);
    empty = gl.createVertexArray();
    // Two small pictures that the shaders look things up in: the silk and the glow.
    pictures = [0, 1].map((unit) => {
      const texture = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      for (const [name, value] of [
        [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
        [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
        [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
        [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
      ]) gl.texParameteri(gl.TEXTURE_2D, name, value);
      return { unit, texture, frame: gl.createFramebuffer(), width: 0, height: 0 };
    });
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  const text = (at, length) => new TextDecoder().decode(new Uint8Array(memory(), at, length));
  const numbers = (at, length) => new Float32Array(memory(), at, length);

  function shader(kind, source) {
    const made = gl.createShader(kind);
    gl.shaderSource(made, source);
    gl.compileShader(made);
    if (!gl.getShaderParameter(made, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error(gl.getShaderInfoLog(made));
    return made;
  }

  return {
    gl,
    reset,
    functions: {
      gl_program(vertex, vertexLength, fragment, fragmentLength) {
        const program = gl.createProgram();
        gl.attachShader(program, shader(gl.VERTEX_SHADER, text(vertex, vertexLength)));
        gl.attachShader(program, shader(gl.FRAGMENT_SHADER, text(fragment, fragmentLength)));
        gl.linkProgram(program);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return 0;
        gl.useProgram(program);
        gl.uniform1i(gl.getUniformLocation(program, 'silk'), 0);
        gl.uniform1i(gl.getUniformLocation(program, 'glow'), 1);
        return programs.push({ program, values: gl.getUniformLocation(program, 'U') }) - 1;
      },
      gl_upload(id, at, length) {
        let mesh = meshes.get(id);
        if (!mesh) {
          mesh = { corners: gl.createVertexArray(), buffer: gl.createBuffer() };
          meshes.set(id, mesh);
          gl.bindVertexArray(mesh.corners);
          gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buffer);
          for (let i = 0; i < GROUPS; i++) {
            gl.enableVertexAttribArray(i);
            gl.vertexAttribPointer(i, 4, gl.FLOAT, false, GROUPS * 16, i * 16);
          }
        }
        gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buffer);
        gl.bufferData(gl.ARRAY_BUFFER, numbers(at, length), gl.DYNAMIC_DRAW);
      },
      gl_uniforms(at, length) {
        uniforms.set(numbers(at, length));
      },
      gl_target(which, width, height) {
        width = Math.max(1, width);
        height = Math.max(1, height);
        // A picture cannot be read while it is being drawn.
        for (const { unit, texture } of pictures) {
          gl.activeTexture(gl.TEXTURE0 + unit);
          gl.bindTexture(gl.TEXTURE_2D, unit === which - 1 ? null : texture);
        }
        gl.blendEquation(which === 2 ? gl.MAX : gl.FUNC_ADD);
        gl.viewport(0, 0, width, height);
        if (!which) {
          if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });
          gl.bindFramebuffer(gl.FRAMEBUFFER, null);
          return;
        }
        const picture = pictures[which - 1];
        gl.bindFramebuffer(gl.FRAMEBUFFER, picture.frame);
        if (picture.width !== width || picture.height !== height) {
          Object.assign(picture, { width, height });
          gl.activeTexture(gl.TEXTURE0 + picture.unit);
          gl.bindTexture(gl.TEXTURE_2D, picture.texture);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
          gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, picture.texture, 0);
          gl.bindTexture(gl.TEXTURE_2D, null);
        }
        gl.clear(gl.COLOR_BUFFER_BIT);
      },
      gl_draw(id, mesh, corners) {
        const { program, values } = programs[id];
        gl.useProgram(program);
        gl.uniform4fv(values, uniforms);
        // Mesh 0 covers the whole screen, so there is nothing behind it to mix with.
        if (mesh) gl.enable(gl.BLEND);
        else gl.disable(gl.BLEND);
        gl.bindVertexArray(mesh ? meshes.get(mesh).corners : empty);
        gl.drawArrays(gl.TRIANGLES, 0, corners);
      },
    },
  };
}

export async function openBoard(canvas) {
  let blood;
  const { gl, reset, functions } = drawing(canvas, () => blood.memory.buffer);
  const file = await fetch(new URL('../arrows.wasm', import.meta.url));
  if (!file.ok) throw new Error(`arrows.wasm: ${file.status}`);
  const { instance } = await WebAssembly.instantiate(await file.arrayBuffer(), { env: functions });
  blood = instance.exports;
  blood.__wasm_call_ctors?.();
  const scene = blood.arrows_new();
  reset();
  if (!blood.arrows_prepare(scene)) throw new Error('The shaders did not compile');

  let lost = false;
  let wanted = true; // something changed since the last picture
  let busy = false;
  let last = 0;
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    lost = true;
  });
  canvas.addEventListener('webglcontextrestored', () => {
    reset();
    lost = !blood.arrows_prepare(scene);
    wanted = true;
  });

  // Full speed while something moves. The slow flow of colour needs only half of
  // that, which is kinder to the battery, and with reduced motion it stands still.
  function tick(now) {
    requestAnimationFrame(tick);
    if (lost || (!wanted && !busy && (calm.matches || now - last < 30))) return;
    last = now;
    wanted = false;
    busy = blood.arrows_frame(scene, performance.now()) === 1;
  }
  requestAnimationFrame(tick);

  const tell = (name, ...values) => {
    wanted = true;
    return blood[`arrows_${name}`](scene, ...values);
  };
  const outcome = (packed) => ({ what: OUTCOMES[packed & 15], takes: packed >>> 4 });

  return {
    get left() { return blood.arrows_left(scene); },
    get total() { return blood.arrows_total(scene); },
    get mistakes() { return blood.arrows_mistakes(scene); },
    get zoomed() { return blood.arrows_zoomed(scene) === 1; },
    get removed() {
      return Array.from({ length: this.total }, (_, id) => id).filter((id) => blood.arrows_gone(scene, id));
    },
    // Opens a level and lists the special pieces on it.
    open(level, difficulty, { removed = [], mistakes = 0 } = {}) {
      const size = Math.max(4, removed.length * 4);
      const at = blood.blood_alloc(size, 16) >>> 0;
      new Uint32Array(blood.memory.buffer, at, removed.length).set(removed);
      const pieces = tell('open', level, difficulty, at, removed.length, mistakes, performance.now());
      blood.blood_free(at, size);
      return ['leaves', 'key', 'pairs', 'zoom'].filter((_, i) => pieces & (1 << i));
    },
    tap: (x, y) => outcome(tell('tap', x, y, performance.now())),
    hint: () => ['none', 'one', 'pair'][tell('hint')],
    celebrate: () => tell('celebrate', performance.now()),
    zoom: (from, to, closer) => tell('zoom', from.x, from.y, to.x, to.y, closer),
    showWhole: () => tell('whole'),
    tilt: (x, y) => blood.arrows_tilt(scene, x, y),
    settings: ({ evening, lanes, assist }) =>
      tell('settings', Number(evening), Number(lanes), Number(assist), Number(calm.matches)),
    // Tells Blood where things are on the page.
    layout({ pane, board, flower }) {
      const screen = canvas.getBoundingClientRect();
      tell('screen', screen.width, screen.height, Math.min(2, devicePixelRatio || 1));
      for (const [what, el] of [pane, board, flower].entries()) {
        if (!el) continue;
        const r = el.getBoundingClientRect();
        tell('place', what, r.left - screen.left, r.top - screen.top, r.width, r.height);
      }
      tell('focus', board ? 1 : flower ? 2 : 0);
    },
  };
}
