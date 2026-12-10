(() => {
  const button = document.querySelector('.a4-avw');
  if (!button) return;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const canvas = document.createElement('canvas');
  canvas.className = 'a4-avatar-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  button.append(canvas);
  const portrait = canvas.getContext('2d');
  if (!portrait) return;
  const navPortraits = Array.from(document.querySelectorAll('.jd-nav-avatar-3d'), icon => {
    const preview = document.createElement('canvas');
    preview.width = 96;
    preview.height = 64;
    preview.setAttribute('aria-hidden', 'true');
    icon.append(preview);
    return { icon, preview, context: preview.getContext('2d') };
  }).filter(({ context }) => context);
  const idlePortraits = navPortraits.filter(({ icon }) => icon.classList.contains('nav-home-avatar'));
  let navStart = null;
  let navYaw = null;
  let navShakeAt = null;

  let modelPromise, model, frame = 0;
  let visible = false;
  let shakeAt = -Infinity;
  let blinkAt = -Infinity;
  let nextBlink = 0;
  let lastPose = [];
  let aimX = 0, aimY = 0, lookX = 0, lookY = 0;
  let pointerUntil = 0;

  function shadeFace(head, eyelid) {
    head.traverse(part => {
      if (!part.isMesh) return;
      part.material.roughness = .88;
      part.material.onBeforeCompile = shader => {
        shader.uniforms.avatarBlink = eyelid;
        shader.vertexShader = 'varying vec3 avatarPoint;\n' + shader.vertexShader.replace(
          '#include <begin_vertex>', '#include <begin_vertex>\navatarPoint = position;'
        );
        shader.fragmentShader = 'varying vec3 avatarPoint; uniform float avatarBlink;\n' + shader.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          vec3 point = avatarPoint * .952;
          float eyeCenter = point.x < .025 ? -.105 : .158;
          vec2 eye = vec2((point.x - eyeCenter) / .146, (point.y + .116) / .195);
          float front = smoothstep(.31, .43, point.z);
          float eyeMask = (1.0 - smoothstep(.89, 1.07, length(eye))) * front;
          float lidEdge = mix(1.2, -1.27, avatarBlink) + .22 * eye.x * eye.x;
          float covered = smoothstep(lidEdge - .065, lidEdge + .075, eye.y);
          float crease = exp(-pow((eye.y - lidEdge - .075) * 15.0, 2.0));
          vec3 lid = mix(vec3(.85, .55, .43), vec3(.50, .27, .21), crease * .76);
          diffuseColor.rgb = mix(diffuseColor.rgb, lid, eyeMask * covered);
          // Clean the bright baked streaks on the upper left lock before lighting.
          float leftLock = smoothstep(-.78, -.54, point.x) *
            (1.0 - smoothstep(-.19, -.055, point.x)) *
            smoothstep(.235, .33, point.y) * smoothstep(.10, .32, point.z);
          float stray = smoothstep(.036, .09, max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.027, .015, .013), leftLock * stray * .97);
          float hair = smoothstep(.055, .27, point.y) *
            (1.0 - smoothstep(.06, .22, max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b))));
          float hairLight = dot(diffuseColor.rgb, vec3(.2126, .7152, .0722));
          diffuseColor.rgb = mix(diffuseColor.rgb, hairLight * vec3(1.08, .98, .95), hair * .82);

          // Soft contact shadows follow the brow, recessed ears and rounded jaw.
          float skin = smoothstep(.20, .42, diffuseColor.r) *
            smoothstep(.085, .24, diffuseColor.r - diffuseColor.g);
          float side = abs(point.x);
          float browY = .175 - .30 * side;
          float brow = exp(-pow((point.y - browY) / .080, 2.0)) *
            smoothstep(.28, .48, point.z) * (1.0 - smoothstep(.52, .70, side));
          vec2 ear = vec2((side - .762) / .17, (point.y + .12) / .23);
          float earBowl = exp(-dot(ear, ear) * 1.75) * smoothstep(-.06, .17, point.z);
          float chin = (1.0 - smoothstep(-.55, -.31, point.y)) *
            (1.0 - smoothstep(.58, .78, side));
          float cheek = exp(-pow((side - .29) / .28, 2.0) - pow((point.y + .105) / .31, 2.0));
          float frontLight = cheek * smoothstep(.17, .45, point.z);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, .82, .71), skin * (.42 + .10 * frontLight));
          float contact = clamp(.23 * brow + .34 * earBowl + .15 * chin, 0.0, .40) * skin;
          diffuseColor.rgb *= 1.0 - contact * vec3(.83, 1.03, 1.08);

          // Orange nose.
          vec2 noseP = vec2((point.x - .012) / .062, (point.y + .281) / .048);
          float noseMask = (1.0 - smoothstep(.85, 1.05, length(noseP))) * smoothstep(.552, .568, point.z);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.90, .14, .05), noseMask);

          // Follow the two sculpted front locks with broad, warm highlights.
          float fringe = hair * smoothstep(.15, .44, point.z);
          float partX = point.x + .040 * smoothstep(.26, .56, point.y);
          float distanceToPart = abs(partX);
          float lock = smoothstep(.018, .125, distanceToPart);
          float sweepY = .43 - .72 * pow(distanceToPart - .19, 2.0) - .14 * distanceToPart;
          float ribbon = exp(-pow((point.y - sweepY) / .095, 2.0)) * lock;
          float root = exp(-pow(partX / .027, 2.0)) * smoothstep(.27, .43, point.y);
          vec3 brown = vec3(.017, .010, .009) + ribbon * vec3(.036, .023, .020);
          diffuseColor.rgb += brown * fringe * (1.0 - root * .90);

          // A broad satin glint follows each lock and breaks at the part.
          float shineY = sweepY + .018 + .050 * partX;
          float shineWidth = point.x < 0.0 ? .19 : .22;
          float shineAlong = exp(-pow((distanceToPart - .205) / shineWidth, 2.0));
          float shineAcross = exp(-pow((point.y - shineY) / .046, 2.0));
          float satinShine = fringe * lock * shineAlong * shineAcross * (1.0 - root);
          diffuseColor.rgb += satinShine * vec3(.072, .058, .055);`
        ).replace(
          '#include <roughnessmap_fragment>',
          '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, max(.28, roughnessFactor * .81), fringe * lock);'
        ).replace(
          '#include <normal_fragment_maps>',
          'vec3 smoothHairNormal = normal;\n#include <normal_fragment_maps>\nnormal = normalize(mix(normal, smoothHairNormal, leftLock * .68));'
        );
      };
    });
  }

  async function loadModel() {
    const asset = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'about-avatar-model.js';
      script.onload = async () => {
        try {
          const model = window.aboutAvatarModel;
          delete window.aboutAvatarModel;
          const bytes = Uint8Array.from(atob(model), char => char.charCodeAt(0));
          const buffer = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
          resolve(buffer);
        } catch (error) {
          reject(error);
        }
      };
      script.onerror = reject;
      document.head.append(script);
    });
    const [THREE, { GLTFLoader }, buffer] = await Promise.all([
      import('three'),
      import('https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/loaders/GLTFLoader.js'),
      asset
    ]);
    const { scene: head } = await new GLTFLoader().parseAsync(buffer, '');
    const eyelid = { value: 0 };
    shadeFace(head, eyelid);
    const scene = new THREE.Scene();
    scene.add(head, new THREE.HemisphereLight(0xfffaf5, 0xba9993, 1.85));
    const key = new THREE.DirectionalLight(0xfffaf4, 1.32);
    key.position.set(-3.4, 4.8, 4);
    const fill = new THREE.DirectionalLight(0xfff7f2, .39);
    fill.position.set(4, 1, 4);
    scene.add(key, fill);
    const camera = new THREE.OrthographicCamera(-1.06, 1.06, .70, -.70, .1, 12);
    camera.position.z = 5;
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setSize(256, 170, false);
    canvas.width = 256;
    canvas.height = 170;
    return {
      head,
      eyelid,
      render(context) {
        renderer.render(scene, camera);
        const { width, height } = context.canvas;
        context.clearRect(0, 0, width, height);
        context.drawImage(renderer.domElement, 0, 0, width, height);
      }
    };
  }

  function prepare() {
    return modelPromise ??= loadModel().then(loaded => {
      model = loaded;
      model.render(portrait);
      canvas.style.opacity = '1';
      button.classList.add('avatar-ready');
      startFrame();
    }).catch(() => {});
  }

  function ease(n) {
    const t = Math.max(0, Math.min(1, n));
    return t * t * (3 - 2 * t);
  }

  function startFrame() {
    if (model && (visible || navShakeAt !== null) && !document.hidden && !frame) {
      frame = requestAnimationFrame(draw);
    }
  }

  function draw(now) {
    frame = 0;
    if (document.hidden) return;
    const still = reducedMotion.matches;
    if (still) navShakeAt = null;
    if (!visible) {
      if (navShakeAt !== null) {
        drawNav(now);
        startFrame();
      }
      return;
    }
    const shake = still ? Infinity : (now - shakeAt) / 520;
    if (!still && now >= nextBlink && shake >= 1) {
      blinkAt = now;
      nextBlink = now + 3200 + Math.random() * 2300;
    }
    const blinkAge = now - blinkAt;
    const blink = ease(blinkAge / 75) * (1 - ease((blinkAge - 105) / 145));

    const idle = now % 6800;
    const glance = ease((idle - 1100) / 500) - 2 * ease((idle - 2800) / 850) + ease((idle - 4900) / 650);
    const tracking = now < pointerUntil;
    lookX += ((still ? 0 : tracking ? aimX : glance * .20) - lookX) * .09;
    lookY += ((still ? 0 : tracking ? aimY : -Math.abs(glance) * .04) - lookY) * .09;

    const sway = -.7 * ease(shake / .21) + 1.4 * ease((shake - .21) / .32)
      - .94 * ease((shake - .53) / .27) + .24 * ease((shake - .80) / .20);
    const blend = shake < 1 ? (1 - ease(shake / .12) * (1 - ease((shake - .83) / .17))) : 1;
    const yaw = still ? 0 : sway + lookX * blend;
    const pitch = still ? 0 : lookY * blend;
    const pose = [yaw, pitch, blink];
    if (pose.some((value, i) => Math.abs(value - lastPose[i]) > .001) || !lastPose.length) {
      model.head.rotation.set(pitch, yaw, -.025 * Math.sin(yaw));
      model.eyelid.value = blink;
      model.render(portrait);
      lastPose = pose;
    }
    if (!still && idlePortraits.length) drawNav(now);
    if (!still || blinkAge < 250) startFrame();
  }

  function drawNav(now) {
    navStart ??= now;
    const beat = (now - navStart) % 3900;
    const turn = ease((beat - 400) / 550) - 2 * ease((beat - 1350) / 800)
      + ease((beat - 2500) / 650);
    const shake = navShakeAt === null ? 1 : (now - navShakeAt) / 520;
    if (shake >= 1) navShakeAt = null;
    const sway = -.43 * ease(shake / .22) + .86 * ease((shake - .22) / .32)
      - .58 * ease((shake - .54) / .26) + .15 * ease((shake - .80) / .20);
    const blend = 1 - ease(shake / .16) * (1 - ease((shake - .8) / .20));
    const yaw = .15 * turn * blend + sway;
    if (navYaw !== null && Math.abs(yaw - navYaw) <= .002) return;
    renderNavHead(idlePortraits[0].context, yaw, -.025 * Math.abs(turn) * blend);
    const image = idlePortraits[0].preview;
    idlePortraits.slice(1).forEach(({ context }) => {
      context.clearRect(0, 0, image.width, image.height);
      context.drawImage(image, 0, 0);
    });
    idlePortraits.forEach(({ icon }) => icon.classList.add('nav-avatar-ready'));
    navYaw = yaw;
  }

  function renderNavHead(context, yaw, pitch = 0) {
    model.head.rotation.set(pitch, yaw, 0);
    model.eyelid.value = 0;
    model.render(context);
  }

  navPortraits.filter(({ icon }) => !icon.classList.contains('nav-home-avatar'))
    .forEach(({ icon, context }) => {
      const link = icon.parentElement;
      let spinFrame = 0;
      let hovered = false;
      let spinUntil = 0;
      let startedAt = 0;

      function spin(now) {
        if (now >= spinUntil || document.hidden || reducedMotion.matches
          || link.getAttribute('aria-current') === 'page') return;
        // Match the full vertical rotation in nav-work-motion.webp.
        const age = now - startedAt;
        const turn = (Math.max(0, age - 320) % 4800) / 4800;
        const entrance = 1 - ease(age / 340);
        renderNavHead(context, turn * 2 * Math.PI - .40, -.08 * entrance);
        spinFrame = requestAnimationFrame(spin);
      }

      link.addEventListener('pointerenter', async event => {
        if (event.pointerType === 'touch' || reducedMotion.matches) return;
        if (link.getAttribute('aria-current') === 'page') {
          await prepare();
          if (model && idlePortraits.length && link.matches(':hover')
            && link.getAttribute('aria-current') === 'page') {
            navShakeAt = performance.now();
            startFrame();
          }
          return;
        }
        hovered = true;
        cancelAnimationFrame(spinFrame);
        await prepare();
        if (!hovered || !model || reducedMotion.matches) return;
        startedAt = performance.now();
        spinUntil = Infinity;
        renderNavHead(context, -.40, -.08);
        icon.classList.add('nav-avatar-ready');
        spinFrame = requestAnimationFrame(spin);
      });
      link.addEventListener('pointerleave', () => {
        hovered = false;
        spinUntil = performance.now() + 300;
      });
    });

  function resume() {
    if (!visible || document.hidden) {
      cancelAnimationFrame(frame);
      frame = 0;
      shakeAt = blinkAt = -Infinity;
      if (document.hidden) navShakeAt = null;
      pointerUntil = 0;
      startFrame();
      return;
    }
    nextBlink = performance.now() + 2200;
    prepare();
    startFrame();
  }

  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    resume();
  }).observe(button);

  document.addEventListener('visibilitychange', resume);
  reducedMotion.addEventListener('change', resume);
  document.addEventListener('pointermove', event => {
    if (!visible || reducedMotion.matches || event.pointerType !== 'mouse') return;
    const rect = button.getBoundingClientRect();
    aimX = Math.max(-1, Math.min(1, (event.clientX - rect.left - rect.width / 2) / 310)) * .27;
    aimY = Math.max(-1, Math.min(1, (event.clientY - rect.top - rect.height / 2) / 270)) * .12;
    pointerUntil = performance.now() + 1500;
  }, { passive: true });

  button.addEventListener('click', async () => {
    await prepare();
    if (!model) {
      button.classList.add('blink');
      setTimeout(() => button.classList.remove('blink'), 125);
      return;
    }
    blinkAt = performance.now();
    shakeAt = blinkAt + 95;
    nextBlink = blinkAt + 3500;
    startFrame();
  });
})();
