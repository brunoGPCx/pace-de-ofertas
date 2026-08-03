(function () {
  "use strict";

  const config = window.PACE_CONFIG || {};
  const groups = Array.isArray(config.groups) ? config.groups : [];
  const fallbackGroup = groups.find((group) => group.active && group.url) || groups.find((group) => group.url);
  const ctaButtons = document.querySelectorAll("[data-whatsapp-cta]");
  const toast = document.querySelector("[data-toast]");
  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function showToast(message) {
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add("is-visible");
    window.clearTimeout(showToast.timer);
    showToast.timer = window.setTimeout(() => toast.classList.remove("is-visible"), 4200);
  }

  function trackLead(source) {
    if (typeof window.fbq === "function") {
      window.fbq("track", "Lead", { content_name: "Pace de Ofertas", source });
    }
  }

  function hasWhatsAppDestination(button) {
    if (button.getAttribute("aria-disabled") === "true") return false;
    try {
      const destination = new URL(button.href, window.location.href);
      return destination.protocol === "https:" && destination.hostname === "chat.whatsapp.com" && destination.pathname.length > 2;
    } catch (_) {
      return false;
    }
  }

  ctaButtons.forEach((button) => {
    if (fallbackGroup) {
      button.href = fallbackGroup.url;
      button.target = "_blank";
      button.rel = "noopener noreferrer";
    } else {
      button.href = "#";
      button.setAttribute("aria-disabled", "true");
      button.setAttribute("aria-describedby", "link-status");
    }

    button.addEventListener("click", (event) => {
      if (!hasWhatsAppDestination(button)) {
        event.preventDefault();
        showToast("O link do grupo ainda precisa ser configurado no painel administrativo.");
        return;
      }

      trackLead(button.dataset.source || "cta");
    });
  });

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.14 }
  );

  document.querySelectorAll("[data-reveal]").forEach((element) => observer.observe(element));

  document.querySelectorAll("details").forEach((detail) => {
    detail.addEventListener("toggle", () => {
      if (!detail.open) return;
      document.querySelectorAll("details[open]").forEach((other) => {
        if (other !== detail) other.removeAttribute("open");
      });
    });
  });

  const paceReadout = document.querySelector("[data-pace-readout]");
  const paceMinutes = document.querySelector("[data-pace-minutes]");
  const paceSeconds = document.querySelector("[data-pace-seconds]");
  const paceValues = [["05", "10"], ["04", "52"], ["05", "24"], ["04", "46"], ["05", "03"]];
  let paceIndex = 0;

  if (paceReadout && paceMinutes && paceSeconds && !prefersReducedMotion) {
    window.setInterval(() => {
      paceIndex = (paceIndex + 1) % paceValues.length;
      paceMinutes.textContent = paceValues[paceIndex][0];
      paceSeconds.textContent = paceValues[paceIndex][1];
      paceReadout.classList.remove("is-changing");
      void paceReadout.offsetWidth;
      paceReadout.classList.add("is-changing");
    }, 4000);
  }

  const dealSlides = Array.from(document.querySelectorAll("[data-deal-slide]"));
  const dealDots = Array.from(document.querySelectorAll("[data-deal-dot]"));
  const dealStage = document.querySelector("[data-deal-stage]");
  const dealPrev = document.querySelector("[data-deal-prev]");
  const dealNext = document.querySelector("[data-deal-next]");
  let dealIndex = 0;
  let dealTimer;

  function showDeal(index) {
    if (!dealSlides.length) return;
    dealIndex = (index + dealSlides.length) % dealSlides.length;
    dealSlides.forEach((slide, slideIndex) => {
      slide.hidden = slideIndex !== dealIndex;
    });
    dealDots.forEach((dot, dotIndex) => {
      const isActive = dotIndex === dealIndex;
      dot.classList.toggle("is-active", isActive);
      dot.setAttribute("aria-current", isActive ? "true" : "false");
    });
  }

  function restartDealTimer() {
    if (prefersReducedMotion || dealSlides.length < 2) return;
    window.clearInterval(dealTimer);
    dealTimer = window.setInterval(() => showDeal(dealIndex + 1), 5000);
  }

  if (dealSlides.length) {
    showDeal(0);
    restartDealTimer();
    dealPrev?.addEventListener("click", () => { showDeal(dealIndex - 1); restartDealTimer(); });
    dealNext?.addEventListener("click", () => { showDeal(dealIndex + 1); restartDealTimer(); });
    dealDots.forEach((dot) => dot.addEventListener("click", () => { showDeal(Number(dot.dataset.dealDot)); restartDealTimer(); }));
    dealStage?.addEventListener("mouseenter", () => window.clearInterval(dealTimer));
    dealStage?.addEventListener("mouseleave", restartDealTimer);
  }

  if (!prefersReducedMotion) {
    let scrollFrame;

    function updateScrollRunners() {
      const scrollRange = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const progress = Math.max(0, Math.min(1, window.scrollY / scrollRange));
      const leftOpacity = Math.max(0, Math.min(0.16, (0.34 - progress) * 0.62));
      const rightEntry = Math.max(0, Math.min(1, (progress - 0.16) / 0.2));
      const rightExit = Math.max(0, Math.min(1, (0.88 - progress) / 0.2));
      const rightOpacity = 0.14 * rightEntry * rightExit;

      document.documentElement.style.setProperty("--runner-left-opacity", leftOpacity.toFixed(3));
      document.documentElement.style.setProperty("--runner-right-opacity", rightOpacity.toFixed(3));
      document.documentElement.style.setProperty("--runner-left-y", `${Math.round(progress * 95)}px`);
      document.documentElement.style.setProperty("--runner-right-y", `${Math.round(45 - progress * 120)}px`);
      scrollFrame = undefined;
    }

    function requestRunnerUpdate() {
      if (scrollFrame) return;
      scrollFrame = window.requestAnimationFrame(updateScrollRunners);
    }

    updateScrollRunners();
    window.addEventListener("scroll", requestRunnerUpdate, { passive: true });
    window.addEventListener("resize", requestRunnerUpdate);
  }
})();
