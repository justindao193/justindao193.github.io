(() => {
  const logo = document.querySelector('#intro .logo');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const modelUrl = new URL('carrot-model.js', document.currentScript.src);
  let loading;
  let model;
  let visible = false;
  let frame = 0;
  let lastFrame = null;
  let elapsed = 0;
  let suspended = false;

  function loadModelBytes() {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = modelUrl;
      script.onerror = reject;
      script.onload = async () => {
        const encoded = window.instacartCarrotModel;
        delete window.instacartCarrotModel;
        script.remove();
        try {
          const bytes = Uint8Array.from(atob(encoded), character => character.charCodeAt(0));
          const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
          resolve(await new Response(stream).arrayBuffer());
        } catch (error) {
          reject(error);
        }
      };
      document.head.append(script);
    });
  }

  function finishTile(THREE, tile) {
    const forestGreen = new THREE.Color('#063923');
    tile.traverse(part => {
      if (!part.isMesh) return;
      const original = part.material;
      const glass = new THREE.MeshPhysicalMaterial({
        map: original.map,
        roughness: 0.28,
        clearcoat: 0.86,
        clearcoatRoughness: 0.16,
        specularIntensity: 0.42,
        envMapIntensity: 0.52
      });

      glass.onBeforeCompile = shader => {
        shader.uniforms.forestGreen = { value: forestGreen };
        shader.vertexShader = shader.vertexShader.replace('#include <common>', `
          #include <common>
          varying vec3 iconPosition;
        `).replace('#include <begin_vertex>', `
          #include <begin_vertex>
          iconPosition = position;
        `);
        shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `
          #include <common>
          uniform vec3 forestGreen;
          varying vec3 iconPosition;
        `).replace('#include <color_fragment>', `
          #include <color_fragment>
          float face = smoothstep(0.05, 0.12, iconPosition.z);
          float center = 1.0 - smoothstep(0.78, 0.89, max(abs(iconPosition.x), abs(iconPosition.y)));
          float relief = smoothstep(0.150, 0.173, iconPosition.z);
          // Keep the model normals and soften the reflections behind the raised carrot.
          float tileSurface = face * center * (1.0 - relief);
          diffuseColor.rgb = mix(diffuseColor.rgb, forestGreen, tileSurface * 0.68);
          float stem = relief * smoothstep(0.035, 0.17, diffuseColor.g - diffuseColor.r);
          diffuseColor.rgb *= mix(vec3(1.0), vec3(0.70, 0.73, 0.65), stem);
        `).replace('#include <lights_physical_fragment>', `
          #include <lights_physical_fragment>
          material.roughness = mix(material.roughness, 0.43, tileSurface);
          material.specularColor *= 1.0 - tileSurface * 0.42;
          #ifdef USE_CLEARCOAT
            material.clearcoat *= 1.0 - tileSurface * 0.62;
          #endif
        `);
      };
      part.material = glass;
      original.dispose();
      original.normalMap?.dispose();
      original.roughnessMap?.dispose();
      original.metalnessMap?.dispose();
    });
  }

  async function loadModel() {
    const [THREE, { GLTFLoader }, { RoomEnvironment }] = await Promise.all([
      import('three'),
      import('https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/loaders/GLTFLoader.js'),
      import('https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/environments/RoomEnvironment.js')
    ]);
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    try {
      const { scene: tile } = await new GLTFLoader().parseAsync(await loadModelBytes(), '');
      finishTile(THREE, tile);
      const bounds = new THREE.Box3().setFromObject(tile);
      const size = bounds.getSize(new THREE.Vector3());
      tile.position.sub(bounds.getCenter(new THREE.Vector3()));

      const pivot = new THREE.Group();
      pivot.add(tile);
      const scene = new THREE.Scene();
      scene.add(pivot, new THREE.HemisphereLight(0xffffff, 0xabb3be, 0.9));
      const key = new THREE.DirectionalLight(0xffffff, 1.5);
      key.position.set(2, 4, 5);
      scene.add(key);
      const environment = new RoomEnvironment();
      const pmrem = new THREE.PMREMGenerator(renderer);
      scene.environment = pmrem.fromScene(environment).texture;
      pmrem.dispose();
      environment.dispose();

      const halfFrame = Math.max(size.x, size.y) * 0.52;
      const camera = new THREE.OrthographicCamera(-halfFrame, halfFrame, halfFrame, -halfFrame, 0.1, 20);
      camera.position.z = 5;
      renderer.setSize(360, 360, false);
      renderer.domElement.setAttribute('aria-hidden', 'true');
      renderer.domElement.addEventListener('webglcontextlost', event => {
        event.preventDefault();
        model = null;
        logo.classList.remove('model-ready');
      });
      renderer.domElement.addEventListener('webglcontextrestored', () => {
        model = { renderer, pivot, scene, camera };
        syncMotion();
      });
      logo.append(renderer.domElement);
      return { renderer, pivot, scene, camera };
    } catch (error) {
      renderer.dispose();
      throw error;
    }
  }

  function draw(now) {
    frame = 0;
    if (!model || !visible || suspended || document.hidden) return;
    const still = reducedMotion.matches;
    if (!still && lastFrame !== null) elapsed += Math.min(now - lastFrame, 64);
    lastFrame = still ? null : now;
    const { renderer, pivot, scene, camera } = model;
    pivot.rotation.y = still ? 0 : Math.sin(elapsed * 2 * Math.PI / 4200) * 0.49;
    renderer.render(scene, camera);
    logo.classList.add('model-ready');
    if (!still) frame = requestAnimationFrame(draw);
  }

  function syncMotion() {
    if (!visible || suspended || document.hidden) {
      cancelAnimationFrame(frame);
      frame = 0;
      lastFrame = null;
      return;
    }
    if (model) {
      if (!frame) frame = requestAnimationFrame(draw);
      return;
    }
    loading ??= loadModel().then(loaded => {
      model = loaded;
      syncMotion();
    }).catch(() => { loading = null; });
  }

  if (!logo) return;
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    syncMotion();
  }).observe(logo);
  reducedMotion.addEventListener('change', syncMotion);
  document.addEventListener('visibilitychange', syncMotion);
  window.addEventListener('pagehide', () => {
    suspended = true;
    syncMotion();
  });
  window.addEventListener('pageshow', () => {
    suspended = false;
    const rect = logo.getBoundingClientRect();
    visible = rect.width > 0 && rect.height > 0 && rect.bottom > 0
      && rect.right > 0 && rect.top < innerHeight && rect.left < innerWidth;
    syncMotion();
  });
})();
