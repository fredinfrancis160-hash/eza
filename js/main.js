/* =========================================================
   ESA Event Management Group — main.js
   Vanilla JavaScript, no frameworks. Every feature checks that
   its elements exist, so this one file works on every page.

   Features:
   1. Mobile hamburger menu
   2. Sticky header shadow
   3. Smooth scroll for in-page links
   4. Hero slider (autoplay, arrows, dots, swipe, keyboard)
   5. Testimonial slider
   6. Scroll-reveal animations
   7. Stats counter animation
   8. Gallery filter
   9. Gallery lightbox
   10. Contact form validation
   11. Back-to-top button
   12. Footer year
   ========================================================= */

(function () {
  'use strict';

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* -------------------------------------------------------
     1. Mobile hamburger menu
     ------------------------------------------------------- */
  function initNav() {
    const toggle = document.querySelector('.nav-toggle');
    const nav = document.querySelector('.main-nav');
    if (!toggle || !nav) return;

    const label = toggle.querySelector('.nav-toggle__label');
    // Page content behind the full-screen menu: made inert while it is open
    const behind = [...document.querySelectorAll('main, .site-footer, .float-btn')];

    const setOpen = (open) => {
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      if (label) label.textContent = open ? 'Close' : 'Menu';
      nav.classList.toggle('is-open', open);
      document.body.classList.toggle('nav-open', open);
      behind.forEach((el) => { el.inert = open; });
    };

    toggle.addEventListener('click', () => {
      setOpen(toggle.getAttribute('aria-expanded') !== 'true');
    });

    // Close when a link is clicked or Esc is pressed
    nav.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => setOpen(false)));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && nav.classList.contains('is-open')) {
        setOpen(false);
        toggle.focus();
      }
    });
  }

  /* -------------------------------------------------------
     Tabs: [data-tabs] with role="tab" buttons and
     role="tabpanel" panels (home page "What we do")
     ------------------------------------------------------- */
  function initTabs() {
    document.querySelectorAll('[data-tabs]').forEach((wrap) => {
      const tabs = [...wrap.querySelectorAll('[role="tab"]')];
      const counter = wrap.querySelector('[data-tab-current]');

      const select = (index, focus) => {
        tabs.forEach((tab, i) => {
          const active = i === index;
          const panel = document.getElementById(tab.getAttribute('aria-controls'));
          tab.setAttribute('aria-selected', String(active));
          tab.tabIndex = active ? 0 : -1;
          if (panel) {
            panel.hidden = !active;
            panel.classList.toggle('is-entering', active && !prefersReducedMotion);
          }
        });
        if (counter) counter.textContent = String(index + 1).padStart(2, '0');
        if (focus) tabs[index].focus();
      };

      tabs.forEach((tab, i) => {
        tab.addEventListener('click', () => select(i, false));
        // Arrow keys move between tabs (ARIA tabs pattern)
        tab.addEventListener('keydown', (e) => {
          const keys = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 };
          if (!(e.key in keys)) return;
          e.preventDefault();
          select((keys[e.key] + tabs.length) % tabs.length, true);
        });
      });
    });
  }

  /* -------------------------------------------------------
     2. Sticky header shadow + 11. Back-to-top button
     ------------------------------------------------------- */
  function initScrollUI() {
    const header = document.querySelector('.site-header');
    const backToTop = document.querySelector('.back-to-top');

    const onScroll = () => {
      const y = window.scrollY;
      if (header) header.classList.toggle('is-scrolled', y > 10);
      if (backToTop) backToTop.classList.toggle('is-visible', y > 500);
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    if (backToTop) {
      backToTop.addEventListener('click', () => {
        window.scrollTo({ top: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
      });
    }
  }

  /* -------------------------------------------------------
     3. Smooth scroll for same-page anchor links (#id)
     CSS scroll-behavior handles most browsers; this also
     moves keyboard focus to the target for accessibility.
     ------------------------------------------------------- */
  function initSmoothScroll() {
    document.querySelectorAll('a[href^="#"]').forEach((link) => {
      link.addEventListener('click', (e) => {
        const id = link.getAttribute('href');
        if (id.length < 2) return;
        const target = document.querySelector(id);
        if (!target) return;

        e.preventDefault();
        target.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth' });
        if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
        target.focus({ preventScroll: true });
        history.replaceState(null, '', id);
      });
    });
  }

  /* -------------------------------------------------------
     Shared helper: builds dot buttons for a slider
     ------------------------------------------------------- */
  function buildDots(container, count, label, onSelect) {
    if (!container) return [];
    const dots = [];
    for (let i = 0; i < count; i++) {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.setAttribute('role', 'tab');
      dot.setAttribute('aria-label', `${label} ${i + 1}`);
      dot.addEventListener('click', () => onSelect(i));
      container.appendChild(dot);
      dots.push(dot);
    }
    return dots;
  }

  // Adds left/right swipe support to an element
  function addSwipe(el, onLeft, onRight) {
    let startX = 0;
    el.addEventListener('touchstart', (e) => { startX = e.touches[0].clientX; }, { passive: true });
    el.addEventListener('touchend', (e) => {
      const dx = e.changedTouches[0].clientX - startX;
      if (Math.abs(dx) > 50) (dx < 0 ? onLeft : onRight)();
    });
  }

  /* -------------------------------------------------------
     4. Hero slider (fade)
     ------------------------------------------------------- */
  function initHeroSlider() {
    const hero = document.querySelector('.hero');
    if (!hero || !hero.querySelector('.hero__slide')) return;

    const slides = [...hero.querySelectorAll('.hero__slide')];
    const prev = hero.querySelector('.slider-arrow--prev');
    const next = hero.querySelector('.slider-arrow--next');
    const INTERVAL = 6000; // photo slides; a video slide stays up for the video's full length
    let current = 0;
    let timer = null;
    let playing = false;

    const dots = buildDots(hero.querySelector('.slider-dots'), slides.length, 'Go to slide', (i) => {
      goTo(i);
      restart();
    });

    const count = hero.querySelector('[data-hero-count]');
    const total = hero.querySelector('[data-hero-total]');
    const caption = hero.querySelector('[data-hero-caption]');
    if (total) total.textContent = String(slides.length).padStart(2, '0');

    const videoOf = (slide) => slide && slide.querySelector('video');

    // How long the current slide stays up (ms)
    function durationOf(slide) {
      const v = videoOf(slide);
      if (v && Number.isFinite(v.duration) && v.duration > 0) {
        return Math.max(1500, (v.duration - v.currentTime) * 1000);
      }
      return v ? 16000 : INTERVAL; // video metadata not loaded yet: sensible fallback
    }

    function goTo(index) {
      current = (index + slides.length) % slides.length;
      if (count) count.textContent = String(current + 1).padStart(2, '0');
      if (caption) caption.textContent = slides[current].dataset.caption || '';
      slides.forEach((slide, i) => {
        const active = i === current;
        slide.classList.toggle('is-active', active);
        slide.setAttribute('aria-hidden', String(!active));
        // Keep links in hidden slides out of the tab order
        slide.querySelectorAll('a, button').forEach((el) => { el.tabIndex = active ? 0 : -1; });

        const v = videoOf(slide);
        if (!v) return;
        if (active && !prefersReducedMotion) {
          v.currentTime = 0;
          const p = v.play();
          if (p && p.catch) p.catch(() => {}); // autoplay blocked: the poster stays visible
        } else {
          v.pause();
        }
      });
      // Start loading the next slide's video in advance, so it plays without a stall
      const upcoming = videoOf(slides[(current + 1) % slides.length]);
      if (upcoming && upcoming.preload !== 'auto') upcoming.preload = 'auto';

      dots.forEach((dot, i) => dot.setAttribute('aria-selected', String(i === current)));
    }

    // Schedule the next slide and restart the progress bar (CSS animation)
    function schedule() {
      clearTimeout(timer);
      const ms = durationOf(slides[current]);
      hero.style.setProperty('--slide-ms', `${ms}ms`);
      hero.classList.remove('is-playing');
      void hero.offsetWidth;
      hero.classList.add('is-playing');
      timer = setTimeout(() => { goTo(current + 1); schedule(); }, ms);
    }

    function start() {
      if (prefersReducedMotion) return;
      playing = true;
      schedule();
    }
    function stop() { playing = false; clearTimeout(timer); hero.classList.remove('is-playing'); }
    function restart() { stop(); start(); }

    // Once a video's real length is known, re-time its slide if it is showing
    slides.forEach((slide, i) => {
      const v = videoOf(slide);
      if (v) v.addEventListener('loadedmetadata', () => { if (playing && i === current) schedule(); });
    });

    if (prev) prev.addEventListener('click', () => { goTo(current - 1); restart(); });
    if (next) next.addEventListener('click', () => { goTo(current + 1); restart(); });

    // Pause while the pointer or keyboard focus is on the slider controls
    const controls = hero.querySelector('.hero__controls') || hero;
    controls.addEventListener('mouseenter', stop);
    controls.addEventListener('mouseleave', restart);
    controls.addEventListener('focusin', stop);
    controls.addEventListener('focusout', restart);

    addSwipe(hero, () => { goTo(current + 1); restart(); }, () => { goTo(current - 1); restart(); });

    goTo(0);
    start();
  }

  /* -------------------------------------------------------
     4b. Hero wedding-type text slider (Hindu / Christian / Muslim)
         Tabs, panels and keyboard come from initTabs ([data-tabs]);
         this only adds autoplay: next tab every INTERVAL, paused
         while hovered or focused, off for reduced motion.
     ------------------------------------------------------- */
  function initHeroWeddings() {
    const wrap = document.querySelector('.hero-weddings');
    if (!wrap || prefersReducedMotion) return;

    const tabs = [...wrap.querySelectorAll('[role="tab"]')];
    if (tabs.length < 2) return;

    const INTERVAL = 7000;
    let timer = null;
    wrap.style.setProperty('--weddings-ms', `${INTERVAL}ms`);

    const currentIndex = () => Math.max(0, tabs.findIndex((t) => t.getAttribute('aria-selected') === 'true'));

    function start() {
      stop();
      wrap.classList.add('is-playing'); // restarts the active tab's progress line
      timer = setInterval(() => tabs[(currentIndex() + 1) % tabs.length].click(), INTERVAL);
    }
    function stop() { clearInterval(timer); wrap.classList.remove('is-playing'); }

    wrap.addEventListener('mouseenter', stop);
    wrap.addEventListener('mouseleave', start);
    wrap.addEventListener('focusin', stop);
    wrap.addEventListener('focusout', (e) => { if (!wrap.contains(e.relatedTarget)) start(); });

    start();
  }

  /* -------------------------------------------------------
     5. Testimonial slider (slide)
     ------------------------------------------------------- */
  function initTestimonials() {
    const wrap = document.querySelector('.testimonials');
    if (!wrap) return;

    const track = wrap.querySelector('.testimonials__slides');
    const items = [...wrap.querySelectorAll('.testimonial')];
    let current = 0;
    let timer = null;

    const dots = buildDots(wrap.querySelector('.slider-dots'), items.length, 'Show testimonial', (i) => {
      goTo(i);
      restart();
    });

    function goTo(index) {
      current = (index + items.length) % items.length;
      track.style.transform = `translateX(-${current * 100}%)`;
      items.forEach((item, i) => item.setAttribute('aria-hidden', String(i !== current)));
      items.forEach((item, i) => { item.inert = i !== current; }); // links in hidden slides can't be tabbed to
      dots.forEach((dot, i) => dot.setAttribute('aria-selected', String(i === current)));
    }

    function start() {
      if (prefersReducedMotion) return;
      timer = setInterval(() => goTo(current + 1), 7000);
    }
    function stop() { clearInterval(timer); }
    function restart() { stop(); start(); }

    wrap.addEventListener('mouseenter', stop);
    wrap.addEventListener('mouseleave', restart);
    addSwipe(wrap, () => { goTo(current + 1); restart(); }, () => { goTo(current - 1); restart(); });

    goTo(0);
    start();
  }

  /* -------------------------------------------------------
     6. Scroll-reveal: add .reveal to any element in HTML
     ------------------------------------------------------- */
  function initReveal() {
    const els = document.querySelectorAll('.reveal');
    if (!els.length) return;

    if (!('IntersectionObserver' in window) || prefersReducedMotion) {
      els.forEach((el) => el.classList.add('is-visible'));
      return;
    }

    const observer = new IntersectionObserver((entries, obs) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          obs.unobserve(entry.target);
        }
      });
    }, { threshold: 0.15, rootMargin: '0px 0px -40px 0px' });

    els.forEach((el) => observer.observe(el));
  }

  /* -------------------------------------------------------
     7. Counter animation: <span data-count="500" data-suffix="+">
     ------------------------------------------------------- */
  function initCounters() {
    const counters = document.querySelectorAll('[data-count]');
    if (!counters.length) return;

    const animate = (el) => {
      const target = parseInt(el.dataset.count, 10);
      const suffix = el.dataset.suffix || '';
      const duration = 2000;
      const startTime = performance.now();

      const tick = (now) => {
        const progress = Math.min((now - startTime) / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 3); // ease-out cubic
        el.textContent = Math.floor(eased * target).toLocaleString('en-IN') + suffix;
        if (progress < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    };

    if (!('IntersectionObserver' in window) || prefersReducedMotion) {
      counters.forEach((el) => {
        el.textContent = parseInt(el.dataset.count, 10).toLocaleString('en-IN') + (el.dataset.suffix || '');
      });
      return;
    }

    const observer = new IntersectionObserver((entries, obs) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          animate(entry.target);
          obs.unobserve(entry.target);
        }
      });
    }, { threshold: 0.5 });

    counters.forEach((el) => observer.observe(el));
  }

  /* -------------------------------------------------------
     8. Gallery filter: buttons with data-filter,
        items with data-category
     ------------------------------------------------------- */
  function initGalleryFilter() {
    const buttons = document.querySelectorAll('.filter-btn');
    const items = document.querySelectorAll('.gallery-item');
    if (!buttons.length || !items.length) return;

    buttons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const filter = btn.dataset.filter;

        buttons.forEach((b) => {
          b.classList.toggle('is-active', b === btn);
          b.setAttribute('aria-pressed', String(b === btn));
        });

        items.forEach((item) => {
          const show = filter === 'all' || item.dataset.category === filter;
          item.classList.toggle('is-hidden', !show);
        });
      });
    });
  }

  /* -------------------------------------------------------
     9. Lightbox: opens any .gallery-item button
        (uses data-full for the large image if provided)
     ------------------------------------------------------- */
  function initLightbox() {
    const lightbox = document.querySelector('.lightbox');
    const triggers = document.querySelectorAll('.gallery-item button');
    if (!lightbox || !triggers.length) return;

    const img = lightbox.querySelector('.lightbox__img');
    const caption = lightbox.querySelector('.lightbox__caption');
    const btnClose = lightbox.querySelector('.lightbox__close');
    const btnPrev = lightbox.querySelector('.lightbox__prev');
    const btnNext = lightbox.querySelector('.lightbox__next');
    let visible = [];
    let index = 0;
    let lastFocus = null;

    function show(i) {
      index = (i + visible.length) % visible.length;
      const trigger = visible[index];
      const thumb = trigger.querySelector('img');
      img.src = trigger.dataset.full || thumb.src;
      img.alt = thumb.alt;
      caption.textContent = trigger.dataset.caption || thumb.alt;
    }

    function open(trigger) {
      // Only cycle through images that are currently visible (respects filter)
      visible = [...triggers].filter((t) => !t.closest('.gallery-item').classList.contains('is-hidden'));
      lastFocus = trigger;
      show(visible.indexOf(trigger));
      lightbox.classList.add('is-open');
      lightbox.setAttribute('aria-hidden', 'false');
      document.body.classList.add('lightbox-open');
      btnClose.focus();
    }

    function close() {
      lightbox.classList.remove('is-open');
      lightbox.setAttribute('aria-hidden', 'true');
      document.body.classList.remove('lightbox-open');
      if (lastFocus) lastFocus.focus();
    }

    triggers.forEach((t) => t.addEventListener('click', () => open(t)));
    btnClose.addEventListener('click', close);
    btnPrev.addEventListener('click', () => show(index - 1));
    btnNext.addEventListener('click', () => show(index + 1));

    // Click on dark background closes
    lightbox.addEventListener('click', (e) => { if (e.target === lightbox) close(); });

    // Keyboard: Esc, arrows, and keep Tab focus inside the dialog
    document.addEventListener('keydown', (e) => {
      if (!lightbox.classList.contains('is-open')) return;
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowLeft') show(index - 1);
      if (e.key === 'ArrowRight') show(index + 1);
      if (e.key === 'Tab') {
        const focusables = [btnClose, btnPrev, btnNext];
        const pos = focusables.indexOf(document.activeElement);
        e.preventDefault();
        const nextPos = e.shiftKey ? (pos - 1 + focusables.length) % focusables.length : (pos + 1) % focusables.length;
        focusables[nextPos].focus();
      }
    });

    addSwipe(lightbox, () => show(index + 1), () => show(index - 1));
  }

  /* -------------------------------------------------------
     10. Contact form validation
     ------------------------------------------------------- */
  function initForm() {
    const form = document.querySelector('#enquiry-form');
    if (!form) return;

    const status = form.querySelector('.form-status');

    // Validation rules per field name. Return an error message or ''.
    const rules = {
      name: (v) => {
        if (!v) return 'Please enter your name.';
        if (v.length < 2) return 'Name should be at least 2 characters.';
        return '';
      },
      phone: (v) => {
        if (!v) return 'Please enter your phone number.';
        // Indian mobile: optional +91 / 0, then 10 digits starting 6-9
        const digits = v.replace(/[\s-]/g, '');
        if (!/^(\+91|91|0)?[6-9]\d{9}$/.test(digits)) return 'Enter a valid 10-digit mobile number.';
        return '';
      },
      email: (v) => {
        if (!v) return 'Please enter your email address.';
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return 'Enter a valid email address.';
        return '';
      },
      service: (v) => (v ? '' : 'Please choose a service.'),
      date: (v) => {
        if (!v) return ''; // optional
        const chosen = new Date(v);
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        return chosen < today ? 'Please choose a future date.' : '';
      },
      message: (v) => {
        if (!v) return 'Please tell us a little about your requirement.';
        if (v.length < 10) return 'Message should be at least 10 characters.';
        return '';
      }
    };

    function validateField(field) {
      const rule = rules[field.name];
      if (!rule) return true;
      const message = rule(field.value.trim());
      const group = field.closest('.form-group');
      const errorEl = group.querySelector('.error-msg');

      group.classList.toggle('has-error', !!message);
      group.classList.toggle('is-valid', !message && field.value.trim() !== '');
      field.setAttribute('aria-invalid', String(!!message));
      if (errorEl) errorEl.textContent = message;
      return !message;
    }

    // Validate as the user leaves each field, and re-check while fixing errors
    form.querySelectorAll('input, select, textarea').forEach((field) => {
      field.addEventListener('blur', () => validateField(field));
      field.addEventListener('input', () => {
        if (field.closest('.form-group').classList.contains('has-error')) validateField(field);
      });
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const fields = [...form.querySelectorAll('input, select, textarea')];
      const results = fields.map(validateField);
      const firstInvalid = fields[results.indexOf(false)];

      if (firstInvalid) {
        status.className = 'form-status is-error';
        status.textContent = 'Please correct the highlighted fields and try again.';
        firstInvalid.focus();
        return;
      }

      // Send the enquiry to the business WhatsApp number (opens WhatsApp with the message ready)
      const WA_NUMBER = '918848291207';
      const val = (n) => (form.elements[n] ? form.elements[n].value.trim() : '');
      const svc = form.elements.service;
      const serviceText = svc.options[svc.selectedIndex].text;
      const dateText = val('date')
        ? new Date(val('date') + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })
        : '';
      const lines = [
        '*New enquiry from the website*',
        '',
        `*Name:* ${val('name')}`,
        `*Phone:* ${val('phone')}`,
        `*Email:* ${val('email')}`,
        `*Service:* ${serviceText}`,
        dateText ? `*Event / travel date:* ${dateText}` : null,
        val('guests') ? `*Guests:* ${val('guests')}` : null,
        '',
        '*Message:*',
        val('message')
      ].filter((l) => l !== null);
      const waUrl = `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(lines.join('\n'))}`;
      const link = document.createElement('a');
      link.href = waUrl;
      link.target = '_blank';
      link.rel = 'noopener';
      document.body.appendChild(link);
      link.click();
      link.remove();

      status.className = 'form-status is-success';
      status.textContent = 'Thank you! WhatsApp has opened with your details. Please press Send there so our team receives your enquiry.';
      form.reset();
      form.querySelectorAll('.form-group').forEach((g) => g.classList.remove('is-valid', 'has-error'));
    });

    // Pre-fill from links like contact.html?service=decor or ?tour=kerala
    const params = new URLSearchParams(window.location.search);
    const serviceSelect = form.querySelector('#service');
    const messageBox = form.querySelector('#message');
    if (params.get('service') && serviceSelect.querySelector(`option[value="${params.get('service')}"]`)) {
      serviceSelect.value = params.get('service');
    }
    if (params.get('tour')) {
      serviceSelect.value = 'tour';
      messageBox.value = `I am interested in the "${params.get('tour')}" tour package. Please share details.`;
    }

    // Prevent picking past dates in the date picker
    const dateInput = form.querySelector('input[type="date"]');
    if (dateInput) dateInput.min = new Date().toISOString().split('T')[0];
  }

  /* -------------------------------------------------------
     12. Footer year
     ------------------------------------------------------- */
  function initYear() {
    document.querySelectorAll('[data-year]').forEach((el) => {
      el.textContent = new Date().getFullYear();
    });
  }

  /* Footer visitor count (hosted counter; counts once per browser session) */
  function initVisitorCount() {
    const box = document.querySelector('[data-visitors]');
    if (!box) return;
    const out = box.querySelector('[data-visitors-count]');
    const base = 'https://abacus.jasoncameron.dev/';
    const path = 'esa-guruvayoor-website/visits';
    let counted = false;
    try { counted = sessionStorage.getItem('esa-visit') === '1'; } catch (e) {}
    fetch(base + (counted ? 'get/' : 'hit/') + path)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => {
        if (typeof d.value !== 'number') return;
        out.textContent = d.value.toLocaleString('en-IN');
        box.hidden = false;
        try { sessionStorage.setItem('esa-visit', '1'); } catch (e) {}
      })
      .catch(() => {});
  }

  /* ------------------------------------------------------- */
  document.addEventListener('DOMContentLoaded', () => {
    initVisitorCount();
    initNav();
    initTabs();
    initScrollUI();
    initSmoothScroll();
    initHeroSlider();
    initHeroWeddings();
    initTestimonials();
    initReveal();
    initCounters();
    initGalleryFilter();
    initLightbox();
    initForm();
    initYear();
  });
})();
