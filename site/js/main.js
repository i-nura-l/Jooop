/* Router (hash: #about, #respondent, #orderer) and language switch. Loaded last. */
(function () {
  const root = document.getElementById("root");
  const VIEWS = ["about", "respondent", "orderer"];
  let current = null;

  function viewFromHash() {
    const h = (location.hash || "").replace("#", "");
    return VIEWS.includes(h) ? h : "about";
  }

  function show(name, keepScroll) {
    const changed = name !== current;
    current = name;
    document.querySelectorAll("#mainnav a").forEach((a) => a.setAttribute("aria-current", a.dataset.view === name ? "page" : "false"));
    const y = window.scrollY;
    J.views[name].render(root);
    document.title = "Jooop · " + J.views[name].title();
    if (changed && !keepScroll) {
      window.scrollTo(0, 0);
      // Keyboard and screen-reader users land on the new view instead of staying on the menu link.
      root.focus({ preventScroll: true });
    } else window.scrollTo(0, y);
  }

  J.setLang = function (lang) {
    J.lang = lang;
    try { localStorage.setItem("jooop.lang", lang); } catch (e) {}
    document.documentElement.lang = lang;
    const desc = document.querySelector('meta[name="description"]');
    if (desc) desc.content = J.t("meta.description");
    document.querySelectorAll("#langsw button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.lang === lang));
    J.applyStatic(document);
    if (current) show(current, true);
  };

  document.getElementById("langsw").addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (b) J.setLang(b.dataset.lang);
  });
  window.addEventListener("hashchange", () => show(viewFromHash()));

  J.setLang(J.lang);
  show(viewFromHash(), true);
})();
