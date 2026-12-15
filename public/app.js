const $ = (q) => document.querySelector(q);
$("#menu").onclick = (e) => {
  e.currentTarget.setAttribute(
    "aria-expanded",
    $("#nav").classList.toggle("open"),
  );
};
$("#nav").onclick = () => {
  $("#nav").classList.remove("open");
  $("#menu").setAttribute("aria-expanded", "false");
};
document.querySelectorAll("[data-image]").forEach(
  (b) =>
    (b.onclick = () => {
      $(".photo img").src = "/" + b.dataset.image + ".webp";
    }),
);
const money = (c) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(
    c / 100,
  );
const c = $(".calc");
if (c) {
  c.onsubmit = (e) => e.preventDefault();
  c.oninput = () => {
    const [count, amount, rate, fixed] = Array.from(
      c.querySelectorAll("input"),
      (i) => +i.value,
    );
    const cents = Math.round(amount * 100),
      gross = count * cents;
    const stripe =
        count * Math.round((cents * rate) / 100 + fixed * 100 + 1e-8),
      software = Math.round((gross * Number(c.dataset.fee)) / 100);
    c.querySelectorAll("output").forEach(
      (o, i) =>
        (o.textContent = c.matches(":valid")
          ? money([gross, -stripe, -software, gross - stripe - software][i])
          : "—"),
    );
  };
  c.oninput();
}
const req = $("#request");
if (req) {
  const { slots, qty, batch } = req.elements;
  const timing = () => {
    $("#timing").textContent = batch.selectedOptions[0].textContent;
  };
  batch.onchange = timing;
  slots.onchange = () => {
    const thumb = $("#thumbnail"),
      photo = slots.selectedOptions[0].dataset.photo;
    thumb.hidden = !photo;
    if (photo) thumb.src = "/" + photo + ".webp";
    for (const opt of batch.options)
      opt.disabled =
        !!opt.value && !opt.dataset.models.split(",").includes(slots.value);
    const list = Array.from(batch.options).filter((opt) => !opt.disabled);
    batch.value = (
      list.find((opt) => opt.dataset.active === "true") || list[0]
    ).value;
    timing();
  };
  req.oninput = () => {
    const p = +slots.selectedOptions[0].dataset.price;
    req.querySelector("output").textContent =
      p && qty.validity.valid ? money(p * qty.value * 100) : "Quote required";
  };
  slots.onchange();
  req.oninput();
}
