document.addEventListener("DOMContentLoaded", () => {
  const mobile = matchMedia("(max-width: 480px)");
  {
    const sliderItems = document.querySelectorAll(".mobile_slider_item");
    const sections = document.querySelectorAll(
      ".exhibit_wrap .exhibit_section[data-museum-section]"
    );

    function changeMuseum(targetMuseum) {
      sliderItems.forEach((item) => {
        item.classList.toggle("is_active", item.dataset.museum === targetMuseum);
      });

      sections.forEach((section) => {
        section.classList.toggle(
          "is_mobile_active",
          section.dataset.museumSection === targetMuseum
        );
      });
    }

    sliderItems.forEach((item) => {
      item.addEventListener("click", () => {
        changeMuseum(item.dataset.museum);
        item.scrollIntoView({
          behavior: "smooth",
          inline: "center",
          block: "nearest",
        });
      });
    });

    const initial = location.hash.slice(1);
    changeMuseum([...sections].some(s => s.dataset.museumSection === initial) ? initial : "seoul");
  }

  const cube = document.getElementById("cube");
  const cubeStage = document.querySelector(".cube_stage");
  const introScene = document.querySelector(".intro_scene");
  const exhibitWrap = document.getElementById("museumWrap");
  const exhibitSections = document.querySelectorAll(".exhibit_section");
  const sideScrollSections = document.querySelectorAll(".exhibit_section.side_scroll");
  const cubeFaces = document.querySelectorAll(".cube_face");
  const topBtn = document.querySelector(".top_btn a");
  const topBtnWrap = document.querySelector(".top_btn");

  if (
    typeof Lenis === "undefined" ||
    typeof gsap === "undefined" ||
    typeof ScrollTrigger === "undefined"
  ) {
    console.error("[MMCA] Lenis / GSAP / ScrollTrigger 라이브러리를 먼저 로드해주세요.");
    return;
  }

  if (!cube || !cubeStage || !introScene || !exhibitWrap || !exhibitSections.length) {
    console.error("[MMCA] 필수 DOM 요소를 찾지 못했습니다.");
    return;
  }

  gsap.registerPlugin(ScrollTrigger);

  const lenis = new Lenis({
    prevent: () => mobile.matches,
    lerp: 0.08,
    smoothWheel: true,
  });

  lenis.on("scroll", ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);

  let isTransitioning = false;
  let hasTriggeredExpand = false;
  let isExhibitReady = false;
  let sideScrollRafId = null;
  let cubeScrollTrigger = null;

  const currentX = new WeakMap();
  const dots = [];

  const STICKY_TOP = 100;
  const NORMAL_SPEED = 0.95;
  const LAST_CARD_SPEED = 0.92;

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function hideAllExhibitSections() {
    exhibitSections.forEach((section) => section.classList.remove("active"));
  }

  function cancelSideScrollAnimation() {
    if (sideScrollRafId) {
      cancelAnimationFrame(sideScrollRafId);
      sideScrollRafId = null;
    }
  }

  function getAbsoluteTop(el) {
    return el.getBoundingClientRect().top + window.scrollY;
  }

  function getFaceRotation(targetId) {
    switch (targetId) {
      case "seoul":
        return 0;
      case "deoksugung":
        return -90;
      case "gwacheon":
        return 180;
      case "cheongju":
        return 90;
      default:
        return 0;
    }
  }

  function resetSideScrollSection(section) {
    if (!section) return;
    const track = section.querySelector(".exhibit_track");
    if (!track) return;

    track.style.transform = "translate3d(0, 0, 0)";
    currentX.set(section, 0);
  }

  function resetAllSideScrollSections() {
    sideScrollSections.forEach((section) => {
      const track = section.querySelector(".exhibit_track");
      if (!track) return;

      track.style.transform = "translate3d(0, 0, 0)";
      currentX.set(section, 0);
      section.classList.remove("is_compact");
    });
  }

  function syncSideScrollLayout(section) {
    if (!section) return;

    const head = section.querySelector(".exhibit_head");
    if (!head) return;

    const stickyHeight = Math.max(window.innerHeight - STICKY_TOP, 0);
    const headHeight = Math.ceil(head.getBoundingClientRect().height);

    section.style.setProperty("--museum-sticky-top", `${STICKY_TOP}px`);
    section.style.setProperty("--museum-sticky-height", `${stickyHeight}px`);
    section.style.setProperty("--museum-head-height", `${headHeight}px`);
  }

  function getSideScrollMetrics(section) {
    const track = section.querySelector(".exhibit_track");
    if (!track) return null;

    const maxTranslate = Math.max(track.scrollWidth - track.clientWidth, 0);
    const lastCardSpan = Math.min(window.innerWidth, maxTranslate);
    const lastCardStart = Math.max(maxTranslate - lastCardSpan, 0);

    return {
      track,
      maxTranslate,
      lastCardSpan,
      lastCardStart,
    };
  }

  function getTargetX(section) {
    const metrics = getSideScrollMetrics(section);
    if (!metrics) return 0;

    const sectionTop = getAbsoluteTop(section);
    const START_OFFSET = window.innerHeight * 0.3;
    const rawProgress = Math.max(window.scrollY - sectionTop - START_OFFSET, 0);

    const { maxTranslate, lastCardStart } = metrics;
    const normalProgress = rawProgress * NORMAL_SPEED;

    if (normalProgress > lastCardStart) {
      const slow = lastCardStart + (normalProgress - lastCardStart) * LAST_CARD_SPEED;
      return Math.max(0, Math.min(slow, maxTranslate));
    }

    return Math.max(0, Math.min(normalProgress, maxTranslate));
  }

  function getSideScrollHeight(section) {
    const metrics = getSideScrollMetrics(section);
    const stickyHeight = section.querySelector(".exhibit_sticky").offsetHeight;
    if (!metrics || !metrics.maxTranslate) return stickyHeight;

    const normalDistance = metrics.lastCardStart / NORMAL_SPEED;
    const lastCardDistance = metrics.lastCardSpan / (NORMAL_SPEED * LAST_CARD_SPEED);
    return stickyHeight + window.innerHeight * 0.3 + normalDistance + lastCardDistance + 220;
  }

  function updateCompactHeader() {
    sideScrollSections.forEach((section) => {
      section.classList.remove("is_compact");
    });
  }

  function animateSideScroll() {
    if (!isExhibitReady) {
      sideScrollRafId = null;
      return;
    }

    let stillMoving = false;

    sideScrollSections.forEach((section) => {
      if (!section.classList.contains("active")) return;

      const track = section.querySelector(".exhibit_track");
      if (!track) return;

      const target = getTargetX(section);
      const current = currentX.has(section) ? currentX.get(section) : 0;
      const next = lerp(current, target, 0.28);

      currentX.set(section, next);
      track.style.transform = `translate3d(${-next}px, 0, 0)`;

      if (Math.abs(next - target) > 0.3) {
        stillMoving = true;
      }
    });

    updateCompactHeader();
    sideScrollRafId = stillMoving ? requestAnimationFrame(animateSideScroll) : null;
  }

  function setupSideScrollSections(callback) {
    sideScrollSections.forEach((section) => {
      if (!section.classList.contains("active")) return;

      const track = section.querySelector(".exhibit_track");
      if (!track) return;

      syncSideScrollLayout(section);
      resetSideScrollSection(section);

      const totalHeight = getSideScrollHeight(section);
      section.style.height = `${totalHeight}px`;

      const inner = section.querySelector(".exhibit_inner");
      if (inner) inner.style.height = `${totalHeight}px`;
    });

    if (typeof callback === "function") callback();
  }

  function switchToExhibit(targetSection) {
    isExhibitReady = false;
    cancelSideScrollAnimation();

    if (cubeScrollTrigger) {
      cubeScrollTrigger.kill();
      cubeScrollTrigger = null;
    }

    const ring = document.getElementById("cursorRing");
    if (ring) {
      ring.classList.remove("cube-hover");
      ring.textContent = "";
    }

    lenis.stop();
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    window.scrollTo(0, 0);

    introScene.style.display = "none";
    introScene.style.opacity = "";
    introScene.style.pointerEvents = "";
    introScene.classList.remove("is_leaving");

    exhibitWrap.classList.add("active");
    hideAllExhibitSections();
    targetSection.classList.add("active");
    targetSection.classList.remove("is_compact");

    if (topBtnWrap) topBtnWrap.classList.add("active");

    setupSideScrollSections(() => {
      resetAllSideScrollSections();
      resetSideScrollSection(targetSection);

      const head = targetSection.querySelector(".exhibit_head");
      const headHeight = head ? head.getBoundingClientRect().height : 0;
      const targetTop = Math.max(
        getAbsoluteTop(targetSection) - STICKY_TOP + headHeight * 0.3,
        0
      );

      document.body.style.overflow = "";
      document.documentElement.style.overflow = "";

      window.scrollTo(0, targetTop);
      lenis.scrollTo(targetTop, { immediate: true });

      updateCompactHeader();
      resetSideScrollSection(targetSection);

      isExhibitReady = true;
      isTransitioning = false;
      lenis.start();

      if (!sideScrollRafId) {
        sideScrollRafId = requestAnimationFrame(animateSideScroll);
      }
    });
  }

  function expandSelectedFace(face) {
    const targetId = face.dataset.target;
    const targetSection = document.getElementById(targetId);

    const ring = document.getElementById("cursorRing");
    if (ring) {
      ring.classList.remove("cube-hover");
      ring.textContent = "";
    }

    if (!targetSection) {
      lenis.start();
      isTransitioning = false;
      return;
    }

    if (cubeScrollTrigger) {
      cubeScrollTrigger.kill();
      cubeScrollTrigger = null;
    }

    cubeFaces.forEach((item) => item.classList.remove("is_active", "is_hidden"));
    face.classList.add("is_active");

    cubeFaces.forEach((item) => {
      if (item !== face) item.classList.add("is_hidden");
    });

    if (window.innerWidth <= 1024) {
      switchToExhibit(targetSection);

      gsap.fromTo(
        introScene,
        { opacity: 1 },
        { opacity: 0, duration: 0.35, ease: "power2.out" }
      );
      return;
    }

    const rotateY = getFaceRotation(targetId);

    gsap
      .timeline({
        onStart: () => switchToExhibit(targetSection),
      })
      .to(cube, {
        rotateY,
        duration: 0.9,
        ease: "power2.inOut",
      })
      .to(
        cubeStage,
        {
          scale: Math.max(window.innerWidth / 1000, window.innerHeight / 560) * 1.1,
          y: -20,
          duration: 1.5,
          ease: "power3.out",
        },
        "-=0.1"
      )
      .to(
        introScene,
        {
          opacity: 0,
          duration: 0.7,
          ease: "power2.out",
        },
        "-=0.75"
      );
  }

  function triggerAutoExpand() {
    if (isTransitioning || hasTriggeredExpand) return;

    hasTriggeredExpand = true;
    isTransitioning = true;

    const seoulFace = document.querySelector('[data-target="seoul"]');
    if (!seoulFace) {
      isTransitioning = false;
      return;
    }

    lenis.stop();
    expandSelectedFace(seoulFace);
  }

  function initCubeScrollTrigger() {
    if (cubeScrollTrigger) {
      cubeScrollTrigger.kill();
      cubeScrollTrigger = null;
    }

    if (mobile.matches) return;
    cubeScrollTrigger = ScrollTrigger.create({
      trigger: introScene,
      start: "top top",
      end: "bottom bottom",
      scrub: 2,
      onUpdate(self) {
        if (isTransitioning) return;

        const p = self.progress;
        let rotation;

        if (p < 0.8) {
          rotation = (1 - Math.pow(1 - p / 0.8, 3)) * 540;
        } else {
          rotation = 540 + ((p - 0.8) / 0.2) * 180;
        }

        gsap.set(cube, { rotateY: rotation });
        if (window.innerWidth <= 1024) syncDots();
        gsap.set(cubeStage, { scale: 1, opacity: 1 });

        if (p >= 0.95 && !hasTriggeredExpand) {
          triggerAutoExpand();
        }
      },
    });
  }

  function returnToCube() {
    isExhibitReady = false;
    cancelSideScrollAnimation();

    exhibitWrap.classList.remove("active");
    hideAllExhibitSections();

    if (topBtnWrap) topBtnWrap.classList.remove("active");

    sideScrollSections.forEach((section) => {
      resetSideScrollSection(section);
      section.style.height = "";

      const inner = section.querySelector(".exhibit_inner");
      if (inner) inner.style.height = "";

      section.classList.remove("is_compact");
      currentX.delete(section);
    });

    cubeFaces.forEach((face) => face.classList.remove("is_active", "is_hidden"));

    isTransitioning = false;
    hasTriggeredExpand = false;

    gsap.set(cube, { rotateY: 0 });
    gsap.set(cubeStage, { scale: 1, opacity: 1, clearProps: "transform,opacity" });

    introScene.style.display = "";
    introScene.style.opacity = "";
    introScene.style.pointerEvents = "";
    introScene.classList.remove("is_leaving");

    gsap.set(introScene, { clearProps: "opacity" });

    window.scrollTo(0, 0);
    lenis.scrollTo(0, { immediate: true });

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        ScrollTrigger.refresh();
        initCubeScrollTrigger();
        lenis.start();
      });
    });
  }

  initCubeScrollTrigger();
  mobile.addEventListener("change", () => {
    if (mobile.matches) {
      cubeScrollTrigger?.kill();
      cancelSideScrollAnimation();
    } else if (!isExhibitReady) {
      initCubeScrollTrigger();
    }
    ScrollTrigger.refresh();
  });

  window.addEventListener(
    "scroll",
    () => {
      if (mobile.matches || !isExhibitReady) return;

      if (!sideScrollRafId) {
        sideScrollRafId = requestAnimationFrame(animateSideScroll);
      }

      updateCompactHeader();
    },
    { passive: true }
  );

  window.addEventListener("resize", () => {
    if (mobile.matches) return;
    if (!exhibitWrap.classList.contains("active")) {
      ScrollTrigger.refresh();
      return;
    }

    setupSideScrollSections(() => {
      sideScrollSections.forEach((section) => {
        if (section.classList.contains("active")) {
          resetSideScrollSection(section);
        }
      });

      updateCompactHeader();

      if (isExhibitReady && !sideScrollRafId) {
        sideScrollRafId = requestAnimationFrame(animateSideScroll);
      }

      ScrollTrigger.refresh();
    });
  });

  if (topBtn) {
    topBtn.addEventListener("click", (e) => {
      e.preventDefault();
      returnToCube();
    });
  }

  cubeFaces.forEach((face) => {
    face.addEventListener("click", () => {
      if (isTransitioning) return;

      isTransitioning = true;
      hasTriggeredExpand = true;
      lenis.stop();
      expandSelectedFace(face);
    });

    face.addEventListener("mouseenter", () => {
      const ring = document.getElementById("cursorRing");
      if (ring) {
        ring.classList.add("cube-hover");
        ring.textContent = "CLICK HERE !";
      }
    });

    face.addEventListener("mouseleave", () => {
      const ring = document.getElementById("cursorRing");
      if (ring) {
        ring.classList.remove("cube-hover");
        ring.textContent = "";
      }
    });
  });

  // Tablet controls and swipes turn the same cube as the scroll animation.
  const controls = document.createElement("div");
  controls.className = "cube_controls";

  function rotateTo(angle) {
    if (isTransitioning) return;
    gsap.to(cube, { rotationY: angle, duration: 0.4, overwrite: "auto", onUpdate: syncDots });
  }
  function syncDots() {
    const index = -Math.round(gsap.getProperty(cube, "rotationY") / 90);
    dots.forEach((dot, i) => dot.setAttribute("aria-pressed", (index - i) % 4 === 0));
  }
  function turnCube(step) {
    rotateTo((Math.round(gsap.getProperty(cube, "rotationY") / 90) - step) * 90);
  }
  function addControl(label, text, action) {
    const button = document.createElement("button");
    button.type = "button";
    button.setAttribute("aria-label", label);
    button.textContent = text;
    button.addEventListener("click", action);
    controls.append(button);
    return button;
  }
  addControl("Previous museum", "?", () => turnCube(-1));
  cubeFaces.forEach((face, i) => {
    dots.push(addControl(face.dataset.target, "?", () => rotateTo(-90 * i)));
  });
  addControl("Next museum", "?", () => turnCube(1));
  document.querySelector(".cube_pin").append(controls);
  syncDots();

  let startX = 0;
  cube.addEventListener("touchstart", e => {
    startX = e.touches[0].clientX;
  }, { passive: true });
  cube.addEventListener("touchend", e => {
    if (mobile.matches || window.innerWidth > 1024 || isTransitioning) return;
    const delta = startX - e.changedTouches[0].clientX;
    if (Math.abs(delta) < 50) return;
    turnCube(Math.sign(delta));
  }, { passive: true });

  const rawHash = window.location.hash;
  const hashTarget = rawHash ? rawHash.replace("#", "") : "";

  if (!mobile.matches && hashTarget) {
    const targetSection = document.getElementById(hashTarget);

    if (targetSection) {
      isTransitioning = true;
      hasTriggeredExpand = true;
      lenis.stop();

      const targetFace = document.querySelector(`[data-target="${hashTarget}"]`);
      if (targetFace) {
        expandSelectedFace(targetFace);
      } else {
        switchToExhibit(targetSection);
      }
    }
  }
});