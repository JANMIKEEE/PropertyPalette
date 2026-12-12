/* Property Palette — small, dependency-free behaviour for rebuilt pages. */
(function () {
  "use strict";

  /* ---------- Navigation ---------- */
  var nav = document.querySelector(".nav");
  if (nav) {
    var burger = nav.querySelector(".nav__burger");
    var desktop = window.matchMedia("(min-width: 1200px)");
    var items = Array.prototype.slice.call(nav.querySelectorAll(".nav__item--menu"));

    function closeAll(except) {
      items.forEach(function (item) {
        if (item !== except) {
          item.classList.remove("is-open");
          item.querySelector(".nav__toggle").setAttribute("aria-expanded", "false");
        }
      });
    }
    function setOpen(item, open) {
      item.classList.toggle("is-open", open);
      item.querySelector(".nav__toggle").setAttribute("aria-expanded", String(open));
    }

    items.forEach(function (item) {
      var toggle = item.querySelector(".nav__toggle");
      var timer;
      toggle.addEventListener("click", function () {
        var open = !item.classList.contains("is-open");
        closeAll(item);
        setOpen(item, open);
      });
      item.addEventListener("mouseenter", function () {
        if (!desktop.matches) return;
        clearTimeout(timer);
        closeAll(item);
        setOpen(item, true);
      });
      item.addEventListener("mouseleave", function () {
        if (!desktop.matches) return;
        timer = setTimeout(function () { setOpen(item, false); }, 150);
      });
    });

    if (burger) {
      burger.addEventListener("click", function () {
        var open = !nav.classList.contains("is-open");
        nav.classList.toggle("is-open", open);
        burger.setAttribute("aria-expanded", String(open));
        burger.setAttribute("aria-label", open ? "Close menu" : "Open menu");
      });
    }
    document.addEventListener("click", function (e) {
      if (!nav.contains(e.target)) closeAll();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        closeAll();
        if (nav.classList.contains("is-open") && burger) burger.click();
      }
    });
  }

  /* ---------- Carousels ---------- */
  Array.prototype.forEach.call(document.querySelectorAll("[data-carousel]"), function (root) {
    var track = root.querySelector(".carousel__track");
    var slides = track.children;
    var prev = root.querySelector("[data-prev]");
    var next = root.querySelector("[data-next]");
    var count = root.querySelector(".carousel__count");
    function index() { return Math.round(track.scrollLeft / track.clientWidth); }
    function update() {
      var i = index();
      prev.disabled = i <= 0;
      next.disabled = i >= slides.length - 1;
      if (count) count.textContent = (i + 1) + " / " + slides.length;
    }
    function go(d) { track.scrollTo({ left: (index() + d) * track.clientWidth, behavior: "smooth" }); }
    prev.addEventListener("click", function () { go(-1); });
    next.addEventListener("click", function () { go(1); });
    track.addEventListener("scroll", function () { window.requestAnimationFrame(update); }, { passive: true });
    track.addEventListener("keydown", function (e) {
      if (e.key === "ArrowRight") { e.preventDefault(); go(1); }
      if (e.key === "ArrowLeft") { e.preventDefault(); go(-1); }
    });
    update();
  });

  /* ---------- Contact form: WhatsApp + email copy ---------- */
  Array.prototype.forEach.call(document.querySelectorAll("[data-contact-form]"), function (form) {
    var status = form.querySelector(".contact-form__status");
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!form.reportValidity()) return;
      var data = new FormData(form);
      if (data.get("_honey")) return; // bot trap

      var first = (data.get("first_name") || "").trim();
      var last = (data.get("last_name") || "").trim();
      var phone = (data.get("contact_number") || "").trim();
      var email = (data.get("email") || "").trim();
      var property = (data.get("property") || "").trim();
      var message = (data.get("message") || "").trim();

      var lines = [
        "Hi Property Palette! I'd like to inquire.",
        "Name: " + (first + " " + last).trim(),
        "Contact number: " + phone
      ];
      if (email) lines.push("Email: " + email);
      if (property) lines.push("Property: " + property);
      if (message) lines.push("Message: " + message);
      var waUrl = "https://wa.me/" + form.dataset.whatsapp + "?text=" + encodeURIComponent(lines.join("\n"));

      // Open WhatsApp first, inside the click, so pop-up blockers allow it.
      var win = window.open(waUrl, "_blank");
      if (win) { try { win.opener = null; } catch (err) {} }

      // Email a copy to the inbox (FormSubmit). keepalive lets it finish even if the page is left.
      var payload = {
        _subject: "Website inquiry: " + (property || "General"),
        _template: "table",
        _captcha: "false",
        "First Name": first,
        "Last Name": last,
        "Contact Number": phone,
        "Email": email,
        "Property": property,
        "Message": message,
        "Page": window.location.href
      };
      if (email) payload._replyto = email;
      status.textContent = "Sending…";
      fetch(form.action, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify(payload),
        keepalive: true
      }).then(function (r) {
        status.textContent = r.ok
          ? "Thank you! Your inquiry was sent. Finish sending it in WhatsApp too."
          : "Your WhatsApp message is ready. We couldn't email a copy, so please send it in WhatsApp.";
        if (r.ok) form.reset();
      }).catch(function () {
        status.textContent = "Your WhatsApp message is ready. We couldn't email a copy, so please send it in WhatsApp.";
      });

      if (!win) window.location.href = waUrl; // pop-up blocked: go straight to WhatsApp
    });
  });
})();
