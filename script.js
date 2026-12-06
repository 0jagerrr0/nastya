(() => {
  "use strict";

  const $ = (selector) => document.querySelector(selector);
  const canvas = $("#stars");
  const ctx = canvas.getContext("2d");
  const aura = $(".cursor-aura");
  const heartScene = $("#heartScene");
  const heartCore = $("#heartCore");
  const heartShape = $("#heartShape");
  const petalLayer = $("#petalLayer");
  const burst = $("#loveBurst");
  const toast = $("#toast");

  const state = {
    width: innerWidth, height: innerHeight,
    mouse: { x: innerWidth / 2, y: innerHeight / 2 },
    stars: [], audio: null, sound: false, lastPetal: 0
  };

  const random = (min, max) => Math.random() * (max - min) + min;
  const clamp = (n, min, max) => Math.max(min, Math.min(max, n));

  // Canvas background: tiny stars shimmer and drift in a slow romantic night sky.
  class Star {
    constructor() { this.reset(true); }
    reset(initial = false) {
      this.x = random(0, state.width);
      this.y = initial ? random(0, state.height) : state.height + 5;
      this.size = random(.4, 1.8);
      this.speed = random(.08, .35);
      this.alpha = random(.2, .8);
      this.phase = random(0, Math.PI * 2);
    }
    update(dt) {
      this.y -= this.speed * dt * .025;
      this.phase += dt * .001;
      if (this.y < -5) this.reset();
    }
    draw() {
      const alpha = this.alpha * (.65 + Math.sin(this.phase) * .35);
      ctx.beginPath();
      ctx.fillStyle = `rgba(255, 207, 220, ${alpha})`;
      ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function resize() {
    state.width = innerWidth;
    state.height = innerHeight;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = state.width * dpr;
    canvas.height = state.height * dpr;
    canvas.style.width = `${state.width}px`;
    canvas.style.height = `${state.height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = clamp(Math.floor(state.width * state.height / 8000), 55, 170);
    state.stars = Array.from({ length: count }, () => {
      const star = new Star(); star.reset(true); return star;
    });
  }

  let previous = performance.now();
  function animate(now) {
    const dt = Math.min(now - previous, 40);
    previous = now;
    ctx.clearRect(0, 0, state.width, state.height);
    state.stars.forEach(star => { star.update(dt); star.draw(); });
    requestAnimationFrame(animate);
  }

  // Parametric heart shape. Every word is placed along the inside of a mathematical heart.
  function heartPoint(t, scale = 1) {
    const x = 16 * Math.pow(Math.sin(t), 3);
    const y = 13 * Math.cos(t) - 5 * Math.cos(2*t) - 2 * Math.cos(3*t) - Math.cos(4*t);
    return { x: x * scale, y: -y * scale };
  }

  function buildTypographicHeart() {
    heartShape.innerHTML = "";
    const box = heartShape.getBoundingClientRect();
    const width = box.width || 400;
    const height = box.height || 400;
    const centerX = width / 2;
    const centerY = height / 2;
    const scale = Math.min(width, height) / 37;
    const words = ["люблю тебя", "Настя", "ты моё счастье", "люблю тебя", "самая красивая", "моя радость", "люблю тебя", "ты особенная"];
    const fragment = document.createDocumentFragment();

    // Multiple heart-shaped rows create a dense typographic silhouette.
    for (let row = -13; row <= 13; row += 1.35) {
      const normalizedY = row / 16;
      const halfWidth = 16 * Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(normalizedY) - .18, 2)));
      const start = centerX - halfWidth * scale;
      const end = centerX + halfWidth * scale;
      const step = Math.max(43, width / 9);
      let index = 0;
      for (let x = start; x <= end; x += step) {
        const word = document.createElement("span");
        word.className = "heart-word";
        word.textContent = words[(Math.abs(Math.round(row * 3)) + index) % words.length];
        word.style.left = `${x}px`;
        word.style.top = `${centerY + row * scale * .92}px`;
        word.style.fontSize = `${clamp(width / 38, 7, 12)}px`;
        word.dataset.baseX = x;
        word.dataset.baseY = centerY + row * scale * .92;
        fragment.appendChild(word);
        index++;
      }
    }

    // Add a fine outer contour made of tiny hearts to sharpen the silhouette.
    for (let i = 0; i < 95; i++) {
      const point = heartPoint((Math.PI * 2 * i) / 95, scale * .97);
      const word = document.createElement("span");
      word.className = "heart-word contour-word";
      word.textContent = i % 3 === 0 ? "♥" : "люблю";
      word.style.left = `${centerX + point.x}px`;
      word.style.top = `${centerY + point.y}px`;
      word.style.fontSize = i % 3 === 0 ? "10px" : "7px";
      word.style.opacity = ".75";
      word.dataset.baseX = centerX + point.x;
      word.dataset.baseY = centerY + point.y;
      fragment.appendChild(word);
    }
    heartShape.appendChild(fragment);
  }

  function showToast(message) {
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => toast.classList.remove("show"), 2100);
  }

  function createAudio() {
    if (!state.audio) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      state.audio = new AudioContext();
    }
    if (state.audio.state === "suspended") state.audio.resume();
    return state.audio;
  }

  function tone(frequency = 440, duration = .25) {
    if (!state.sound) return;
    const audio = createAudio();
    if (!audio) return;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(frequency, audio.currentTime);
    oscillator.frequency.exponentialRampToValueAtTime(frequency * .72, audio.currentTime + duration);
    gain.gain.setValueAtTime(.0001, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(.035, audio.currentTime + .025);
    gain.gain.exponentialRampToValueAtTime(.0001, audio.currentTime + duration);
    oscillator.connect(gain); gain.connect(audio.destination);
    oscillator.start(); oscillator.stop(audio.currentTime + duration + .02);
  }

  function createPetal(x = random(0, innerWidth), y = -25, big = false) {
    const petal = document.createElement("span");
    petal.textContent = Math.random() > .5 ? "✿" : "♥";
    petal.style.cssText = `
      position:fixed;z-index:5;left:${x}px;top:${y}px;pointer-events:none;
      color:${Math.random() > .5 ? "#f28ca8" : "#e8c99e"};
      font-size:${big ? random(15, 25) : random(9, 17)}px;opacity:${random(.25,.7)};
      filter:drop-shadow(0 0 8px rgba(242,140,168,.35));
      animation:petalFall ${random(4, 8)}s linear forwards;
    `;
    petalLayer.appendChild(petal);
    setTimeout(() => petal.remove(), 8500);
  }

  // Inject the falling-petal keyframes without needing an external animation library.
  const petalStyle = document.createElement("style");
  petalStyle.textContent = `
    @keyframes petalFall {
      0% { transform:translate3d(0,0,0) rotate(0deg); }
      50% { transform:translate3d(65px,50vh,0) rotate(220deg); }
      100% { transform:translate3d(-35px,110vh,0) rotate(520deg); }
    }
  `;
  document.head.appendChild(petalStyle);

  function heartHoverEffect(event) {
    const bounds = heartCore.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width - .5;
    const y = (event.clientY - bounds.top) / bounds.height - .5;
    heartCore.style.transform = `scale(1.09) rotateY(${x * 18}deg) rotateX(${-y * 18}deg)`;
    const words = heartShape.querySelectorAll(".heart-word");
    words.forEach((word, index) => {
      const bx = Number(word.dataset.baseX);
      const by = Number(word.dataset.baseY);
      const wordX = bounds.left + bx;
      const wordY = bounds.top + by;
      const dx = event.clientX - wordX;
      const dy = event.clientY - wordY;
      const distance = Math.sqrt(dx * dx + dy * dy);
      const force = Math.max(0, 1 - distance / 125);
      const angle = Math.atan2(dy, dx);
      word.style.translate = `${-Math.cos(angle) * force * 18}px ${-Math.sin(angle) * force * 18}px`;
      word.style.scale = `${1 + force * .35}`;
      word.style.opacity = `${.7 + force * .3}`;
      if (force > .4 && index % 8 === 0) word.style.color = "#fff";
    });
  }

  heartScene.addEventListener("pointermove", heartHoverEffect);
  heartScene.addEventListener("pointerleave", () => {
    heartCore.style.transform = "";
    heartShape.querySelectorAll(".heart-word").forEach(word => {
      word.style.translate = "";
      word.style.scale = "";
      word.style.opacity = "";
      word.style.color = "";
    });
  });
  heartScene.addEventListener("click", event => {
    for (let i = 0; i < 9; i++) createPetal(event.clientX + random(-50, 50), event.clientY + random(-35, 35), true);
    tone(523, .35);
    showToast("ЭТО СЕРДЦЕ БЬЁТСЯ ДЛЯ ТЕБЯ");
  });

  // Soft cursor light follows the pointer.
  document.addEventListener("pointermove", event => {
    state.mouse.x = event.clientX;
    state.mouse.y = event.clientY;
    aura.style.left = `${event.clientX}px`;
    aura.style.top = `${event.clientY}px`;
  }, { passive: true });

  // Cards reveal a heart when hovered; photos gently tilt toward the cursor.
  document.querySelectorAll(".photo-card").forEach(card => {
    card.addEventListener("pointermove", event => {
      const rect = card.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width - .5;
      const y = (event.clientY - rect.top) / rect.height - .5;
      card.style.transform = `perspective(900px) rotateY(${x * 5}deg) rotateX(${-y * 5}deg) translateY(-4px)`;
    });
    card.addEventListener("pointerleave", () => card.style.transform = "");
  });

  // Reveal sections on scroll.
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.animate(
        [{ opacity: 0, transform: "translateY(38px)" }, { opacity: 1, transform: "translateY(0)" }],
        { duration: 1050, easing: "cubic-bezier(.16,1,.3,1)", fill: "both" }
      );
      observer.unobserve(entry.target);
    });
  }, { threshold: .12 });
  document.querySelectorAll(".gallery-intro,.photo-card,.letter-wrap,.reason,.final-section").forEach(el => observer.observe(el));

  // Final surprise: a full-screen love message and a shower of floating hearts.
  $("#finalButton").addEventListener("click", () => {
    burst.classList.add("active");
    tone(660, .55);
    for (let i = 0; i < 55; i++) setTimeout(() => createPetal(random(0, innerWidth), random(-80, innerHeight * .4), true), i * 22);
    setTimeout(() => burst.classList.remove("active"), 3600);
  });
  burst.addEventListener("click", () => burst.classList.remove("active"));


const backgroundMusic = document.querySelector("#backgroundMusic");

$("#musicBtn").addEventListener("click", async () => {
    try {
        if (backgroundMusic.paused) {
            await backgroundMusic.play();

            state.sound = true;
            $("#musicBtn").classList.add("active");
            $("#musicText").textContent = "SOUND ON";

            showToast("МУЗЫКА ИГРАЕТ ДЛЯ ТЕБЯ ❤️");
        } else {
            backgroundMusic.pause();

            state.sound = false;
            $("#musicBtn").classList.remove("active");
            $("#musicText").textContent = "SOUND OFF";

            showToast("МУЗЫКА НА ПАУЗЕ");
        }
    } catch (error) {
        showToast("НЕ УДАЛОСЬ ЗАПУСТИТЬ МУЗЫКУ");
        console.error(error);
    }
});


  // Ambient petals appear slowly in the background.
  setInterval(() => createPetal(random(0, innerWidth)), 850);
  window.addEventListener("resize", () => {
    resize();
    buildTypographicHeart();
  }, { passive: true });

  resize();
  buildTypographicHeart();
  requestAnimationFrame(animate);
})();
