const menu = $("#menu");
function closeMenu() {
  menu.setAttribute("aria-expanded", "false");
  $("#nav").classList.remove("open");
}
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && $("#nav").classList.contains("open")) {
    closeMenu();
    menu.focus();
  }
});
document.addEventListener("click", (e) => {
  if (!e.target.closest("header")) closeMenu();
});
if ($("#plan")) {
  const slots = $("#model"),
    units = $("#units"),
    url = new URL(location.href);
  const n = url.searchParams.get("slots");
  if (Array.from(slots.options).some((o) => o.value === n)) slots.value = n;
  const q = url.searchParams.get("qty");
  if (/^[1-9]\d{0,2}$/.test(q)) units.value = q;
  function update() {
    const { price, photo, batch } = slots.selectedOptions[0].dataset;
    const valid = units.validity.valid;
    $("#thumbnail").hidden = !photo;
    if (photo) $("#thumbnail").src = "/" + photo + ".webp";
    $("#unit").textContent = price ? money(price * 100) : "Quote required";
    $("#total").textContent = !valid
      ? "Enter 1–999"
      : price
        ? money(price * 100 * units.value)
        : "Quote required";
    $("#window").textContent = batch
      ? "Target batch · " + batch + ". Dispatch dates pending."
      : price
        ? "Preliminary price. Final configuration and pricing require a quote."
        : "A custom quote will be needed. Quote requests are not yet open.";
    $("#notice").textContent = "";
    $("#copy").disabled = !valid;
    url.searchParams.set("slots", slots.value);
    url.searchParams.set("qty", units.value);
  }
  slots.onchange = units.oninput = update;
  update();
  $("#copy").onclick = async () => {
    try {
      await navigator.clipboard.writeText(url.href);
      $("#notice").textContent = "Plan link copied.";
    } catch {
      $("#notice").textContent =
        "Copy this link to share your plan. " + url.href;
    }
  };
}
