/* RoyalMandap — Global UI Interactions */
document.addEventListener("DOMContentLoaded", () => {
  // 1. Booking Form: Live Price Estimate (display only; server calculation is authoritative)
  const dateInput = document.getElementById("id_event_date");
  const startInput = document.getElementById("id_start_time");
  const endInput = document.getElementById("id_end_time");
  const estimateBox = document.getElementById("booking-price-estimate");

  if (startInput && endInput && estimateBox) {
    const basePrice = parseFloat(estimateBox.dataset.basePrice || "0");
    const hourlyPrice = parseFloat(estimateBox.dataset.hourlyPrice || "0");

    const updateEstimate = () => {
      const startVal = startInput.value;
      const endVal = endInput.value;
      if (!startVal || !endVal) {
        estimateBox.textContent = `Full-day rate: ₹${basePrice.toLocaleString("en-IN")}`;
        return;
      }
      const [sh, sm] = startVal.split(":").map(Number);
      const [eh, em] = endVal.split(":").map(Number);
      const diffHours = (eh * 60 + em - (sh * 60 + sm)) / 60;
      if (diffHours <= 0) {
        estimateBox.textContent = "End time must be after start time.";
        return;
      }
      let total = basePrice;
      let note = "Full-day rate";
      if (hourlyPrice > 0 && diffHours < 8) {
        total = Math.min(hourlyPrice * diffHours, basePrice);
        note = `${diffHours.toFixed(1)} hrs × ₹${hourlyPrice.toLocaleString("en-IN")}/hr`;
      }
      estimateBox.textContent = `Estimated Total: ₹${total.toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })} (${note})`;
    };

    [dateInput, startInput, endInput].forEach((el) => {
      if (el) el.addEventListener("change", updateEstimate);
    });
    updateEstimate();
  }

  // 2. Mobile Collapse Navigation: close menu cleanly after link click
  const navCollapseEl = document.getElementById("mainNavbarCollapse");
  if (navCollapseEl && window.bootstrap) {
    navCollapseEl.querySelectorAll("a.nav-link:not(.dropdown-toggle), a.dropdown-item").forEach((link) => {
      link.addEventListener("click", () => {
        if (navCollapseEl.classList.contains("show")) {
          window.bootstrap.Collapse.getOrCreateInstance(navCollapseEl).hide();
        }
      });
    });
  }

  // 3. Hall Detail Gallery Thumbnail Sync
  const carouselEl = document.getElementById("hallCarousel");
  const thumbs = document.querySelectorAll(".rm-thumb-strip img");
  if (carouselEl && thumbs.length > 0 && window.bootstrap) {
    const carousel = window.bootstrap.Carousel.getOrCreateInstance(carouselEl);
    thumbs.forEach((thumb, index) => {
      thumb.addEventListener("click", () => carousel.to(index));
    });
    carouselEl.addEventListener("slid.bs.carousel", (event) => {
      thumbs.forEach((t, idx) => t.classList.toggle("active", idx === event.to));
    });
  }

  // 4. Form Submit Loading State
  document.querySelectorAll("form[data-loading-submit]").forEach((form) => {
    form.addEventListener("submit", () => {
      const btn = form.querySelector("button[type='submit']");
      if (btn && !btn.disabled) {
        const loadingText = btn.dataset.loadingText || "Processing...";
        btn.innerHTML = `<span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>${loadingText}`;
        btn.classList.add("rm-loading-btn");
        btn.disabled = true;
      }
    });
  });

  // 5. Auto-dismiss non-error Django notifications after 6 seconds
  document.querySelectorAll(".rm-alert[data-auto-dismiss='true']").forEach((alertEl) => {
    setTimeout(() => {
      if (window.bootstrap) {
        window.bootstrap.Alert.getOrCreateInstance(alertEl).close();
      }
    }, 6000);
  });

  // 6. Back-to-top button
  const backToTop = document.getElementById("rmBackToTop");
  if (backToTop) {
    window.addEventListener("scroll", () => {
      backToTop.classList.toggle("show", window.scrollY > 320);
    }, { passive: true });
    backToTop.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }
});
