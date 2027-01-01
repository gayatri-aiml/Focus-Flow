/**
 * FocusFlow Spatial 3D Engine (Three.js r128)
 * Powers:
 *  1. Ambient cosmic starfield & slow 3D wireframe polyhedra (reacts to Focus Mode & scroll parallax)
 *  2. Dashboard Hero "Study Universe": holographic central crystal planet + 4 interactive orbiting
 *     planets (Tasks, Goals, Focus, Progress) with raycast hover tooltips & click navigation
 *  3. Focus Timer 3D holographic energy ring + completion shockwave burst
 *  4. Floating 3D holographic companion ("Nova") with cursor-tracking gaze & Focus Mode aura
 *
 * Performance & Accessibility:
 *  - Reuses existing bundled js/vendor/three.min.js (zero extra deps)
 *  - Pauses off-screen canvases via IntersectionObserver & hidden tabs via visibilitychange
 *  - Caps devicePixelRatio at 2
 *  - Full WebGL geometry/material/renderer disposal on unmount
 *  - Respects prefers-reduced-motion
 *  - Safe graceful no-op if WebGL is unavailable (zero console errors)
 */
(function (global) {
  'use strict';

  const FF = (global.FocusFlow = global.FocusFlow || {});

  const prefersReducedMotion = () =>
    Boolean(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches);

  const hasWebGL = (() => {
    try {
      const c = document.createElement('canvas');
      return Boolean(
        global.WebGLRenderingContext &&
          (c.getContext('webgl') || c.getContext('experimental-webgl'))
      );
    } catch (_) {
      return false;
    }
  })();

  let currentTheme = 'dark';
  let timerIsRunning = false;
  let scrollRatio = 0;
  let mouseTarget = { x: 0, y: 0 };
  let mouseSmooth = { x: 0, y: 0 };

  let ambientCtx = null;
  let heroCtx = null;
  let timerCtx = null;
  let companionCtx = null;

  function onMouseMove(e) {
    const w = global.innerWidth || 1;
    const h = global.innerHeight || 1;
    mouseTarget.x = (e.clientX / w) * 2 - 1;
    mouseTarget.y = -(e.clientY / h) * 2 + 1;
  }

  function onScroll() {
    const max = Math.max(1, (document.documentElement.scrollHeight || 1) - (global.innerHeight || 1));
    scrollRatio = Math.min(1, Math.max(0, (global.scrollY || 0) / max));
  }

  function createSafeRenderer(canvas, options) {
    if (!global.THREE || !hasWebGL || !canvas) return null;
    try {
      const renderer = new global.THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance',
        ...(options || {})
      });
      // Slightly lower 3D resolution on small screens keeps phones smooth and cool
      const maxRatio = (global.innerWidth || 1200) <= 920 ? 1.5 : 2;
      renderer.setPixelRatio(Math.min(global.devicePixelRatio || 1, maxRatio));
      renderer.setClearColor(0x000000, 0);
      return renderer;
    } catch (_) {
      return null;
    }
  }

  function disposeScene(ctx) {
    if (!ctx) return;
    if (ctx.rafId) cancelAnimationFrame(ctx.rafId);
    if (ctx.resizeObserver) ctx.resizeObserver.disconnect();
    if (ctx.visObserver) ctx.visObserver.disconnect();
    if (ctx.onResize) global.removeEventListener('resize', ctx.onResize);
    if (ctx.cleanup && typeof ctx.cleanup === 'function') ctx.cleanup();
    if (ctx.scene) {
      ctx.scene.traverse((obj) => {
        if (obj.geometry && typeof obj.geometry.dispose === 'function') {
          obj.geometry.dispose();
        }
        if (obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((m) => {
            if (m && typeof m.dispose === 'function') m.dispose();
          });
        }
      });
    }
    if (ctx.renderer && typeof ctx.renderer.dispose === 'function') {
      ctx.renderer.dispose();
    }
  }

  function themePalette(theme) {
    if (theme === 'light') {
      return {
        purple: 0x6d28d9,
        electric: 0x2563eb,
        cyan: 0x0891b2,
        lavender: 0x8b5cf6,
        particleOpacity: 0.42,
        wireOpacity: 0.14,
        coreEmissive: 0x4f46e5,
        coreIntensity: 0.32
      };
    }
    return {
      purple: 0x7c3aed,
      electric: 0x3b82f6,
      cyan: 0x22d3ee,
      lavender: 0xc4b5fd,
      particleOpacity: 0.72,
      wireOpacity: 0.2,
      coreEmissive: 0x5b21b6,
      coreIntensity: 0.58
    };
  }

  let sharedParticleTex = null;
  function getParticleTexture() {
    if (sharedParticleTex) return sharedParticleTex;
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.32, 'rgba(196,181,253,0.85)');
    grad.addColorStop(0.68, 'rgba(34,211,238,0.28)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    sharedParticleTex = new global.THREE.CanvasTexture(c);
    return sharedParticleTex;
  }

  function observeVisibility(el, ctx) {
    ctx.visible = true;
    if (!global.IntersectionObserver || !el) return;
    const vo = new global.IntersectionObserver(
      (entries) => {
        ctx.visible = entries[0]?.isIntersecting !== false;
      },
      { threshold: 0.02 }
    );
    vo.observe(el);
    ctx.visObserver = vo;
  }

  /* ----------------------------------------------------------------
     1. AMBIENT BACKGROUND STARFIELD + FLOATING POLYHEDRA
  ---------------------------------------------------------------- */
  function initAmbient() {
    const canvas = document.getElementById('ff-ambient-3d');
    if (!canvas || !global.THREE || !hasWebGL || ambientCtx) return;

    const THREE = global.THREE;
    const renderer = createSafeRenderer(canvas);
    if (!renderer) return;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(58, global.innerWidth / Math.max(1, global.innerHeight), 0.1, 140);
    camera.position.z = 26;

    const pal = themePalette(currentTheme);
    const isMobile = (global.innerWidth || 1200) < 768;
    const count = isMobile ? 95 : 210;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const colorPool = [
      new THREE.Color(0x22d3ee),
      new THREE.Color(0xc4b5fd),
      new THREE.Color(0x7c3aed),
      new THREE.Color(0x3b82f6)
    ];

    for (let i = 0; i < count; i += 1) {
      positions[i * 3] = (Math.random() - 0.5) * 68;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 44;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 32 - 4;
      const col = colorPool[i % colorPool.length];
      colors[i * 3] = col.r;
      colors[i * 3 + 1] = col.g;
      colors[i * 3 + 2] = col.b;
    }

    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    pGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const pMat = new THREE.PointsMaterial({
      size: isMobile ? 0.48 : 0.68,
      map: getParticleTexture(),
      vertexColors: true,
      transparent: true,
      opacity: pal.particleOpacity,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });

    const particles = new THREE.Points(pGeo, pMat);
    scene.add(particles);

    const polyGroup = new THREE.Group();
    const shapes = [
      { geo: new THREE.IcosahedronGeometry(3.2, 0), pos: [-17, 8, -12], color: pal.purple },
      { geo: new THREE.OctahedronGeometry(2.3, 0), pos: [17, -7, -13], color: pal.cyan },
      { geo: new THREE.TorusGeometry(2.5, 0.36, 10, 32), pos: [15, 11, -18], color: pal.electric }
    ];

    const wireMaterials = [];
    shapes.forEach((item, idx) => {
      const mat = new THREE.MeshBasicMaterial({
        color: item.color,
        wireframe: true,
        transparent: true,
        opacity: pal.wireOpacity
      });
      wireMaterials.push(mat);
      const mesh = new THREE.Mesh(item.geo, mat);
      mesh.position.set(item.pos[0], item.pos[1], item.pos[2]);
      mesh.userData = { speed: 0.0018 + idx * 0.0009, baseY: item.pos[1], phase: idx * 1.9 };
      polyGroup.add(mesh);
    });
    scene.add(polyGroup);

    const onResize = () => {
      const w = global.innerWidth || 1;
      const h = global.innerHeight || 1;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    onResize();
    global.addEventListener('resize', onResize);

    const reduced = prefersReducedMotion();
    let t = 0;

    const renderFrame = () => {
      if (document.hidden) return;
      const pace = timerIsRunning ? 0.004 : 0.0065;
      t += reduced ? 0.0008 : pace;

      mouseSmooth.x += (mouseTarget.x - mouseSmooth.x) * 0.04;
      mouseSmooth.y += (mouseTarget.y - mouseSmooth.y) * 0.04;

      particles.rotation.y = t * (timerIsRunning ? 0.14 : 0.07) + mouseSmooth.x * 0.1;
      particles.rotation.x = mouseSmooth.y * 0.06 + scrollRatio * 0.18;

      polyGroup.children.forEach((mesh) => {
        mesh.rotation.x += mesh.userData.speed;
        mesh.rotation.y += mesh.userData.speed * 1.2;
        mesh.position.y =
          mesh.userData.baseY + Math.sin(t + mesh.userData.phase) * 0.9 + scrollRatio * 3.5;
      });

      camera.position.x = mouseSmooth.x * 1.45;
      camera.position.y = mouseSmooth.y * 0.95 - scrollRatio * 1.2;
      camera.position.z = timerIsRunning ? 22.8 : 26;
      camera.lookAt(0, 0, -4);

      renderer.render(scene, camera);
    };

    ambientCtx = { renderer, scene, camera, onResize, pMat, wireMaterials, rafId: null };

    if (reduced) {
      renderFrame();
    } else {
      const loop = () => {
        ambientCtx.rafId = requestAnimationFrame(loop);
        renderFrame();
      };
      loop();
    }
  }

  /* ----------------------------------------------------------------
     2. DASHBOARD HERO — INTERACTIVE 3D STUDY UNIVERSE
        Central holographic crystal + 4 orbiting clickable planets:
        Tasks, Goals, Focus, Progress
  ---------------------------------------------------------------- */
  function mountHeroScene(container, meta, onPlanetSelect) {
    unmountHeroScene();
    if (!container || !global.THREE || !hasWebGL) return false;

    const THREE = global.THREE;
    const stats = meta || {};
    const canvas = document.createElement('canvas');
    canvas.className = 'hero-three-canvas';
    canvas.setAttribute('aria-hidden', 'true');

    const tooltip = document.createElement('div');
    tooltip.className = 'universe-tooltip';
    tooltip.hidden = true;

    container.innerHTML = '';
    container.appendChild(canvas);
    container.appendChild(tooltip);

    const renderer = createSafeRenderer(canvas);
    if (!renderer) {
      canvas.remove();
      tooltip.remove();
      return false;
    }

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(44, 1, 0.1, 65);
    camera.position.set(0, 0.55, 7.2);

    const pal = themePalette(currentTheme);

    // Cinematic 3-point spatial lighting
    scene.add(new THREE.AmbientLight(0xbec8ff, 0.78));
    const keyLight = new THREE.PointLight(0x22d3ee, 2.7, 26);
    keyLight.position.set(5, 4.2, 5.5);
    scene.add(keyLight);

    const rimLight = new THREE.PointLight(0x7c3aed, 3.0, 28);
    rimLight.position.set(-5.2, -2.8, 4);
    scene.add(rimLight);

    const fillLight = new THREE.PointLight(0x3b82f6, 1.9, 20);
    fillLight.position.set(0, 5.5, -2.5);
    scene.add(fillLight);

    const universe = new THREE.Group();
    scene.add(universe);

    // Central Holographic Crystal Planet
    const coreGeo = new THREE.IcosahedronGeometry(1.18, 1);
    const coreMat = new THREE.MeshPhysicalMaterial({
      color: pal.purple,
      emissive: pal.coreEmissive,
      emissiveIntensity: pal.coreIntensity,
      metalness: 0.34,
      roughness: 0.14,
      clearcoat: 1.0,
      clearcoatRoughness: 0.1,
      flatShading: true,
      transparent: true,
      opacity: 0.92
    });
    const core = new THREE.Mesh(coreGeo, coreMat);
    universe.add(core);

    // Geodesic Holo Shell
    const shellGeo = new THREE.IcosahedronGeometry(1.46, 1);
    const shellMat = new THREE.MeshBasicMaterial({
      color: pal.cyan,
      wireframe: true,
      transparent: true,
      opacity: 0.38
    });
    const shell = new THREE.Mesh(shellGeo, shellMat);
    universe.add(shell);

    // Inner Pulsing Plasma Core
    const plasmaGeo = new THREE.OctahedronGeometry(0.64, 0);
    const plasmaMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: pal.cyan,
      emissiveIntensity: 1.5,
      roughness: 0.08
    });
    const plasma = new THREE.Mesh(plasmaGeo, plasmaMat);
    universe.add(plasma);

    // Triple Orbital Rings
    const ringConfigs = [
      { radius: 2.15, tube: 0.022, color: 0x22d3ee, rx: Math.PI * 0.42, ry: -0.28, opacity: 0.78 },
      { radius: 2.68, tube: 0.018, color: 0xc4b5fd, rx: Math.PI * 0.54, ry: 0.34, opacity: 0.58 },
      { radius: 3.12, tube: 0.014, color: 0x3b82f6, rx: Math.PI * 0.38, ry: 0.52, opacity: 0.44 }
    ];
    const ringMeshes = [];
    ringConfigs.forEach((rc) => {
      const rGeo = new THREE.TorusGeometry(rc.radius, rc.tube, 12, 108);
      const rMat = new THREE.MeshBasicMaterial({
        color: rc.color,
        transparent: true,
        opacity: rc.opacity
      });
      const rMesh = new THREE.Mesh(rGeo, rMat);
      rMesh.rotation.x = rc.rx;
      rMesh.rotation.y = rc.ry;
      universe.add(rMesh);
      ringMeshes.push(rMesh);
    });

    // 4 Interactive Orbiting Planets: Tasks, Goals, Focus, Progress
    const planetDefs = [
      {
        id: 'tasks',
        label: 'Tasks',
        detail: `${stats.pendingTasks ?? 0} active`,
        nav: 'tasks',
        color: 0x22d3ee,
        radius: 2.15,
        size: 0.29,
        speed: 0.52,
        offset: 0.35,
        tilt: 0.25,
        hasRing: true
      },
      {
        id: 'goals',
        label: 'Goals',
        detail: `${stats.goalPct ?? 0}% today`,
        nav: 'progress',
        color: 0xa78bfa,
        radius: 2.68,
        size: 0.26,
        speed: -0.38,
        offset: 2.05,
        tilt: -0.36,
        hasRing: false
      },
      {
        id: 'focus',
        label: 'Focus',
        detail: `${stats.focusToday ?? 0}m logged`,
        nav: 'timer',
        color: 0xc4b5fd,
        radius: 2.38,
        size: 0.24,
        speed: 0.44,
        offset: 3.7,
        tilt: 0.42,
        hasRing: false
      },
      {
        id: 'progress',
        label: 'Progress',
        detail: `${stats.completionPct ?? 0}% done`,
        nav: 'progress',
        color: 0x3b82f6,
        radius: 3.12,
        size: 0.27,
        speed: 0.3,
        offset: 5.1,
        tilt: -0.2,
        hasRing: true
      }
    ];

    const interactiveMeshes = [];
    const planetNodes = planetDefs.map((def) => {
      const holder = new THREE.Group();
      const geo = def.id === 'goals'
        ? new THREE.OctahedronGeometry(def.size, 1)
        : new THREE.SphereGeometry(def.size, 22, 22);
      const mat = new THREE.MeshPhysicalMaterial({
        color: def.color,
        emissive: def.color,
        emissiveIntensity: 0.55,
        metalness: 0.25,
        roughness: 0.16,
        clearcoat: 1.0
      });
      const sphere = new THREE.Mesh(geo, mat);
      sphere.userData = def;
      holder.add(sphere);
      interactiveMeshes.push(sphere);

      if (def.hasRing) {
        const mrGeo = new THREE.TorusGeometry(def.size * 1.55, 0.025, 10, 48);
        const mrMat = new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0.55
        });
        const mr = new THREE.Mesh(mrGeo, mrMat);
        mr.rotation.x = Math.PI * 0.44;
        holder.add(mr);
      }

      // Soft glow sprite
      const spriteMat = new THREE.SpriteMaterial({
        map: getParticleTexture(),
        color: def.color,
        transparent: true,
        opacity: 0.52,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const sprite = new THREE.Sprite(spriteMat);
      sprite.scale.set(def.size * 3.8, def.size * 3.8, 1);
      holder.add(sprite);

      universe.add(holder);
      return { def, holder, sphere, mat };
    });

    // Local sparkling dust halo
    const starCount = 96;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i += 1) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const r = 2.1 + Math.random() * 1.85;
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      starPos[i * 3 + 2] = r * Math.cos(phi);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xc4b5fd,
      size: 0.11,
      map: getParticleTexture(),
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    const haloStars = new THREE.Points(starGeo, starMat);
    universe.add(haloStars);

    // Raycaster for hover tooltips & planet click navigation
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2(-99, -99);
    let hoveredPlanet = null;

    const handlePointerMove = (e) => {
      const rect = canvas.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
      tooltip.style.left = `${e.clientX - rect.left + 14}px`;
      tooltip.style.top = `${e.clientY - rect.top - 14}px`;
    };
    const handlePointerLeave = () => {
      pointer.set(-99, -99);
      hoveredPlanet = null;
      tooltip.hidden = true;
      canvas.style.cursor = 'default';
    };
    const handleClick = (e) => {
      // Touch screens have no hover, so find the planet under (or close to) the finger
      if (!hoveredPlanet && e) {
        const rect = canvas.getBoundingClientRect();
        const spots = [[0, 0], [14, 0], [-14, 0], [0, 14], [0, -14], [10, 10], [-10, 10], [10, -10], [-10, -10]];
        for (const [dx, dy] of spots) {
          const tap = new THREE.Vector2(
            ((e.clientX + dx - rect.left) / Math.max(1, rect.width)) * 2 - 1,
            -((e.clientY + dy - rect.top) / Math.max(1, rect.height)) * 2 + 1
          );
          raycaster.setFromCamera(tap, camera);
          const hit = raycaster.intersectObjects(interactiveMeshes, false)[0];
          if (hit) {
            hoveredPlanet = hit.object;
            break;
          }
        }
      }
      if (hoveredPlanet && typeof onPlanetSelect === 'function') {
        onPlanetSelect(hoveredPlanet.userData.nav);
      }
    };

    canvas.addEventListener('pointermove', handlePointerMove);
    canvas.addEventListener('pointerleave', handlePointerLeave);
    canvas.addEventListener('click', handleClick);

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const w = Math.max(240, rect.width || 380);
      const h = Math.max(150, rect.height || 305);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    resize();

    let resizeObserver = null;
    if (global.ResizeObserver) {
      resizeObserver = new global.ResizeObserver(resize);
      resizeObserver.observe(container);
    }

    const reduced = prefersReducedMotion();
    let t = 0;

    const ctxObj = {
      renderer,
      scene,
      camera,
      resizeObserver,
      coreMat,
      shellMat,
      ringMeshes,
      visible: true,
      rafId: null,
      cleanup() {
        canvas.removeEventListener('pointermove', handlePointerMove);
        canvas.removeEventListener('pointerleave', handlePointerLeave);
        canvas.removeEventListener('click', handleClick);
      }
    };
    observeVisibility(container, ctxObj);

    const renderFrame = () => {
      if (document.hidden || !ctxObj.visible) return;
      t += reduced ? 0.002 : 0.013;

      core.rotation.y += reduced ? 0.0005 : 0.0055;
      core.rotation.x += reduced ? 0 : 0.0018;
      shell.rotation.y -= 0.0036;
      shell.rotation.z += 0.0016;
      plasma.rotation.y -= 0.016;
      plasma.scale.setScalar(1 + Math.sin(t * 2.0) * 0.09);

      ringMeshes[0].rotation.z += 0.004;
      ringMeshes[1].rotation.z -= 0.003;
      ringMeshes[2].rotation.z += 0.0022;
      haloStars.rotation.y += 0.002;

      planetNodes.forEach(({ def, holder, sphere, mat }) => {
        const angle = t * def.speed + def.offset;
        holder.position.set(
          Math.cos(angle) * def.radius,
          Math.sin(angle * 0.9) * def.radius * Math.sin(def.tilt),
          Math.sin(angle) * def.radius * Math.cos(def.tilt)
        );
        sphere.rotation.y += 0.016;
        const isHovered = hoveredPlanet === sphere;
        const targetScale = isHovered ? 1.38 : 1.0;
        holder.scale.x += (targetScale - holder.scale.x) * 0.14;
        holder.scale.y = holder.scale.x;
        holder.scale.z = holder.scale.x;
        mat.emissiveIntensity = isHovered ? 1.2 : 0.55;
      });

      // Raycast hover detection
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(interactiveMeshes, false);
      if (hits.length > 0) {
        hoveredPlanet = hits[0].object;
        const d = hoveredPlanet.userData;
        tooltip.innerHTML = `<strong>${d.label}</strong><span>${d.detail} · Click to open</span>`;
        tooltip.hidden = false;
        canvas.style.cursor = 'pointer';
      } else {
        hoveredPlanet = null;
        tooltip.hidden = true;
        canvas.style.cursor = 'default';
      }

      // Smooth mouse parallax & float
      universe.position.y = Math.sin(t * 0.78) * 0.12 - scrollRatio * 0.4;
      universe.rotation.y += (mouseSmooth.x * 0.36 - universe.rotation.y) * 0.05;
      universe.rotation.x += (-mouseSmooth.y * 0.24 - universe.rotation.x) * 0.05;

      renderer.render(scene, camera);
    };

    heroCtx = ctxObj;

    if (reduced) {
      renderFrame();
    } else {
      const loop = () => {
        heroCtx.rafId = requestAnimationFrame(loop);
        renderFrame();
      };
      loop();
    }
    return true;
  }

  function unmountHeroScene() {
    if (heroCtx) {
      disposeScene(heroCtx);
      heroCtx = null;
    }
  }

  /* ----------------------------------------------------------------
     3. FOCUS TIMER — HOLOGRAPHIC 3D ENERGY RING + COMPLETION BURST
  ---------------------------------------------------------------- */
  function mountTimerScene(container, running) {
    unmountTimerScene();
    timerIsRunning = Boolean(running);
    if (!container || !global.THREE || !hasWebGL) return false;

    const THREE = global.THREE;
    const canvas = document.createElement('canvas');
    canvas.className = 'timer-three-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    container.innerHTML = '';
    container.appendChild(canvas);

    const renderer = createSafeRenderer(canvas);
    if (!renderer) {
      canvas.remove();
      return false;
    }

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 60);
    camera.position.z = 7.4;

    const pal = themePalette(currentTheme);

    const l1 = new THREE.PointLight(0x22d3ee, 2.5, 22);
    l1.position.set(4, 3, 5);
    scene.add(l1);
    const l2 = new THREE.PointLight(0x7c3aed, 2.6, 22);
    l2.position.set(-4, -3, 4);
    scene.add(l2);

    const group = new THREE.Group();
    scene.add(group);

    const knotGeo = new THREE.TorusKnotGeometry(2.55, 0.11, 110, 14, 2, 3);
    const knotMat = new THREE.MeshBasicMaterial({
      color: pal.purple,
      wireframe: true,
      transparent: true,
      opacity: currentTheme === 'light' ? 0.14 : 0.22
    });
    const knot = new THREE.Mesh(knotGeo, knotMat);
    group.add(knot);

    const ringGeo = new THREE.TorusGeometry(3.15, 0.032, 12, 100);
    const ringMat = new THREE.MeshBasicMaterial({
      color: pal.cyan,
      transparent: true,
      opacity: 0.35
    });
    const outerRing = new THREE.Mesh(ringGeo, ringMat);
    group.add(outerRing);

    // Expanding shockwave ring for completion celebration
    const burstGeo = new THREE.TorusGeometry(1.6, 0.06, 12, 80);
    const burstMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0
    });
    const burstRing = new THREE.Mesh(burstGeo, burstMat);
    group.add(burstRing);

    const count = 96;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const r = 2.5 + Math.random() * 2.0;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = Math.sin(a) * r;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 2.5;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pMat = new THREE.PointsMaterial({
      color: 0x22d3ee,
      size: 0.14,
      map: getParticleTexture(),
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    const vortex = new THREE.Points(pGeo, pMat);
    group.add(vortex);

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const w = Math.max(260, rect.width || 460);
      const h = Math.max(260, rect.height || 420);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    resize();

    let resizeObserver = null;
    if (global.ResizeObserver) {
      resizeObserver = new global.ResizeObserver(resize);
      resizeObserver.observe(container);
    }

    const reduced = prefersReducedMotion();
    let t = 0;

    const ctxObj = {
      renderer,
      scene,
      camera,
      resizeObserver,
      knotMat,
      ringMat,
      burstRing,
      burstMat,
      burstProgress: 1,
      visible: true,
      rafId: null
    };
    observeVisibility(container, ctxObj);

    const renderFrame = () => {
      if (document.hidden || !ctxObj.visible) return;
      const speedMult = timerIsRunning ? 2.5 : 0.7;
      t += reduced ? 0.001 : 0.007 * speedMult;

      knot.rotation.z = t * 0.26;
      knot.rotation.x = Math.sin(t * 0.4) * 0.22;
      knot.rotation.y = Math.cos(t * 0.35) * 0.22;

      outerRing.rotation.z = -t * 0.42;
      outerRing.rotation.x = Math.PI * 0.18;
      vortex.rotation.z = t * 0.35;

      const targetOpacity = timerIsRunning
        ? currentTheme === 'light' ? 0.3 : 0.42
        : currentTheme === 'light' ? 0.12 : 0.18;
      knotMat.opacity += (targetOpacity - knotMat.opacity) * 0.06;
      ringMat.opacity += ((timerIsRunning ? 0.74 : 0.3) - ringMat.opacity) * 0.06;

      // Completion shockwave burst animation
      if (ctxObj.burstProgress < 1) {
        ctxObj.burstProgress = Math.min(1, ctxObj.burstProgress + 0.022);
        const s = 1 + ctxObj.burstProgress * 2.8;
        burstRing.scale.setScalar(s);
        burstMat.opacity = (1 - ctxObj.burstProgress) * 0.9;
      }

      renderer.render(scene, camera);
    };

    timerCtx = ctxObj;

    if (reduced) {
      renderFrame();
    } else {
      const loop = () => {
        timerCtx.rafId = requestAnimationFrame(loop);
        renderFrame();
      };
      loop();
    }
    return true;
  }

  function unmountTimerScene() {
    if (timerCtx) {
      disposeScene(timerCtx);
      timerCtx = null;
    }
  }

  function triggerCompletionBurst() {
    if (timerCtx) {
      timerCtx.burstProgress = 0;
    }
  }

  /* ----------------------------------------------------------------
     4. FLOATING 3D HOLOGRAPHIC COMPANION ("NOVA")
  ---------------------------------------------------------------- */
  function initCompanion() {
    const host = document.getElementById('nova-3d-host');
    if (!host || !global.THREE || !hasWebGL || companionCtx) return false;

    const THREE = global.THREE;
    const canvas = document.createElement('canvas');
    canvas.className = 'nova-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    host.innerHTML = '';
    host.appendChild(canvas);

    const renderer = createSafeRenderer(canvas);
    if (!renderer) {
      canvas.remove();
      return false;
    }

    const size = 64;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 20);
    camera.position.z = 3.5;
    renderer.setSize(size, size, false);

    scene.add(new THREE.AmbientLight(0xd8e1ff, 0.9));
    const key = new THREE.PointLight(0x22d3ee, 2.2, 12);
    key.position.set(2.5, 2.5, 3);
    scene.add(key);
    const rim = new THREE.PointLight(0x7c3aed, 2.4, 12);
    rim.position.set(-2.5, -2, 2);
    scene.add(rim);

    const head = new THREE.Group();
    scene.add(head);

    const bodyGeo = new THREE.SphereGeometry(0.86, 26, 26);
    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: 0x312e81,
      emissive: 0x4c1d95,
      emissiveIntensity: 0.45,
      roughness: 0.15,
      metalness: 0.35,
      clearcoat: 1.0
    });
    head.add(new THREE.Mesh(bodyGeo, bodyMat));

    // Expressive holographic eyes
    const eyeGeo = new THREE.SphereGeometry(0.11, 14, 14);
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
    const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
    leftEye.position.set(-0.28, 0.12, 0.78);
    const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
    rightEye.position.set(0.28, 0.12, 0.78);
    head.add(leftEye, rightEye);

    // Tilted halo ring
    const haloGeo = new THREE.TorusGeometry(1.16, 0.045, 10, 48);
    const haloMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.78
    });
    const halo = new THREE.Mesh(haloGeo, haloMat);
    halo.rotation.x = Math.PI * 0.42;
    head.add(halo);

    const reduced = prefersReducedMotion();
    let t = 0;

    const renderFrame = () => {
      if (document.hidden) return;
      t += reduced ? 0.002 : 0.03;

      head.rotation.y += (mouseSmooth.x * 0.48 - head.rotation.y) * 0.08;
      head.rotation.x += (-mouseSmooth.y * 0.3 - head.rotation.x) * 0.08;
      head.position.y = Math.sin(t * 0.9) * 0.08;
      halo.rotation.z += timerIsRunning ? 0.03 : 0.012;

      const blink = Math.sin(t * 0.45) > 0.985 ? 0.18 : 1;
      leftEye.scale.y = blink;
      rightEye.scale.y = blink;

      eyeMat.color.setHex(timerIsRunning ? 0x67e8f9 : 0x22d3ee);
      haloMat.color.setHex(timerIsRunning ? 0x67e8f9 : 0xc4b5fd);

      renderer.render(scene, camera);
    };

    companionCtx = { renderer, scene, camera, bodyMat, rafId: null };

    if (reduced) {
      renderFrame();
    } else {
      const loop = () => {
        companionCtx.rafId = requestAnimationFrame(loop);
        renderFrame();
      };
      loop();
    }
    return true;
  }

  function setTimerRunning(running) {
    timerIsRunning = Boolean(running);
  }

  function setTheme(theme) {
    currentTheme = theme === 'light' ? 'light' : 'dark';
    const pal = themePalette(currentTheme);

    if (ambientCtx) {
      ambientCtx.pMat.opacity = pal.particleOpacity;
      ambientCtx.wireMaterials.forEach((m) => {
        m.opacity = pal.wireOpacity;
      });
    }
    if (heroCtx) {
      heroCtx.coreMat.color.setHex(pal.purple);
      heroCtx.coreMat.emissive.setHex(pal.coreEmissive);
      heroCtx.coreMat.emissiveIntensity = pal.coreIntensity;
      heroCtx.shellMat.color.setHex(pal.cyan);
    }
    if (timerCtx) {
      timerCtx.knotMat.color.setHex(pal.purple);
      timerCtx.ringMat.color.setHex(pal.cyan);
    }
  }

  function syncViewScenes(viewName, running, meta, onPlanetSelect) {
    timerIsRunning = Boolean(running);
    if (viewName === 'dashboard') {
      unmountTimerScene();
      const heroHost = document.getElementById('hero-3d-host');
      if (heroHost) {
        const mounted = mountHeroScene(heroHost, meta, onPlanetSelect);
        if (mounted) heroHost.classList.add('has-webgl');
      }
    } else if (viewName === 'timer') {
      unmountHeroScene();
      const timerHost = document.getElementById('timer-3d-host');
      if (timerHost) mountTimerScene(timerHost, running);
    } else {
      unmountHeroScene();
      unmountTimerScene();
    }
  }

  global.addEventListener('mousemove', onMouseMove, { passive: true });
  global.addEventListener('scroll', onScroll, { passive: true });

  FF.scene3d = {
    isAvailable: () => Boolean(global.THREE && hasWebGL),
    initAmbient,
    initCompanion,
    mountHeroScene,
    unmountHeroScene,
    mountTimerScene,
    unmountTimerScene,
    triggerCompletionBurst,
    setTimerRunning,
    setTheme,
    syncViewScenes
  };
})(window);
