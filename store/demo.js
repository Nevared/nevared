export function start({ $, all, dollars }) {
  const demo = $("#demoBody"),
    tabs = all(".tabs button"),
    location = $("#location"),
    station = $("#device");
  const places = ["Harbor Café", "Northside Gym", "Vista Hotel"],
    fleet = [
      ["Counter", 8, 6, 0],
      ["Patio", 8, 2, 0],
      ["Reception", 12, 11, 1],
      ["Lobby", 16, 1, 2],
    ];
  let active = "Overview",
    profiles = {};
  const initial = () => ({
    hourly: 6,
    daily: 15,
    interval: 30,
    free: 0,
    unlock: 0,
    cap: 35,
    deadline: 72,
    charge: 30,
  });
  const fields = {
    hourly: ["Hourly price ($)", 0, 100, 0.25],
    daily: ["Daily ceiling ($)", 1, 500, 0.25],
    interval: ["Billing interval (min)", 1, 60, 1],
    free: ["Free period (min)", 0, 180, 1],
    unlock: ["Unlock fee ($)", 0, 50, 0.25],
    cap: ["Rental maximum ($)", 1, 999, 0.25],
    deadline: ["Non-return deadline (hours)", 2, 720, 1],
    charge: ["Non-return charge ($)", 0, 500, 0.25],
  };
  const line = (a, b) =>
    `<div class="line row"><span>${a}</span><b>${b}</b></div>`;
  location.innerHTML = places
    .map((p, i) => `<option value="${i}">${p}</option>`)
    .join("");
  function select() {
    station.innerHTML = fleet
      .map(([name, n, , j], i) =>
        j === +location.value
          ? `<option value="${i}">${name} · NevaRed ${n}</option>`
          : "",
      )
      .join("");
    draw();
  }
  function draw() {
    tabs.forEach((t) =>
      t.setAttribute("aria-pressed", t.textContent === active),
    );
    const id = +station.value,
      [label, slots, available, site] = fleet[id],
      p = (profiles[id] ??= initial());
    const week = [6, 8, 5, 9, 10, 14, 12].map((n) => n + id);
    if (active === "Overview") {
      const gross = week.reduce((a, b) => a + b, 0) * 4;
      const refunds = Math.round(gross * 0.015);
      const payout = Math.round((gross - refunds) * 0.9);
      demo.innerHTML = `<div class="split"><div><div class="kicker">Simulated · Past 7 days</div><h2>${dollars(gross)} gross</h2><div class="chart" role="list" aria-label="Daily simulated rentals">${week.map((n, i) => `<div role="listitem" class="chartBar" aria-label="${["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][i]}: ${n} rentals"><b title="${n} rentals"><svg preserveAspectRatio="none" viewBox="0 0 20 100" aria-hidden="true"><rect width="20" height="${Math.max(0, 100 - n * 5)}" fill="#111514"/></svg></b><span>${n}</span></div>`).join("")}</div><small>Mon – Sun · ${week.join(", ")} rentals at $4 average</small></div><div>${line("Available", available + " of " + slots)}${line("Est. payout (90%)", dollars(payout)) + line("Simulated refunds", dollars(refunds)) + line("Alerts", available <= 2 ? "Restock soon" : "None")}<button class="plain" id="edit">Edit pricing →</button></div></div>`;
      $("#edit").onclick = () => {
        active = "Pricing";
        draw();
      };
    } else if (active === "Rentals")
      demo.innerHTML =
        "<h2>Example rentals</h2>" +
        ["Returned", "Active", "Refunded", "Returned"]
          .map((v, i) =>
            line(
              label +
                " #" +
                String(730 + id * 10 - i).padStart(4, "0") +
                " · " +
                (9 + i) +
                ":30",
              v + " · " + ["1 hour · $6", "—", "$3", "$6"][i],
            ),
          )
          .join("");
    else if (active === "Stations")
      demo.innerHTML =
        "<h2>Fleet status</h2>" +
        fleet
          .map(([name, n, b, j]) =>
            line(
              places[j] + " · " + name,
              b + " / " + n + " available · " + (b <= 2 ? "Low" : "Online"),
            ),
          )
          .join("");
    else if (active === "Locations")
      demo.innerHTML =
        "<h2>Location groups</h2>" +
        places
          .map((l, j) =>
            line(
              l,
              fleet
                .filter((x) => x[3] === j)
                .map((x) => x[0])
                .join(", "),
            ),
          )
          .join("") +
        "<p>Pick a location and station above to change its pricing.</p>";
    else {
      demo.innerHTML = `<div class="split"><div id="rates">${Object.entries(
        fields,
      )
        .map(
          ([k, [label, min, max, step]]) =>
            `<div class="numeric"><label>${label}<input type="number" required min="${min}" max="${max}" step="${step}" name="${k}" value="${p[k]}"></label></div>`,
        )
        .join(
          "",
        )}<button class="plain" id="apply">Apply to this location</button></div><div class="terminal"><div class="kicker">Guest screen · Simulation</div><h3>${places[site]}</h3><div id="guest" aria-live="polite"></div></div></div>`;
      const update = () => {
        const inputs = all("#rates input"),
          valid = inputs.every((i) => i.checkValidity());
        $("#apply").disabled = !valid;
        if (!valid) {
          $("#guest").textContent = "Check the rates and limits.";
          return;
        }
        for (const i of inputs) p[i.name] = i.valueAsNumber;
        const cost = Math.min(
          p.cap,
          p.unlock +
            Math.min(
              p.daily,
              (Math.ceil(Math.max(0, 60 - p.free) / p.interval) *
                p.hourly *
                p.interval) /
                60,
            ),
        );
        $("#guest").innerHTML =
          `<p>${dollars(p.hourly)} per hour, billed every ${p.interval} minutes after ${p.free} free minutes. ${dollars(p.unlock)} to unlock. Daily limit ${dollars(p.daily)}, rental limit ${dollars(p.cap)}.</p>${line("1 hour", dollars(Math.round(cost * 100) / 100))}<p>Return within ${p.deadline} hours. A ${dollars(p.charge)} replacement charge may apply with prior consent.</p>`;
      };
      $("#rates").oninput = update;
      update();
      $("#apply").onclick = () => {
        fleet.forEach((s, i) => {
          if (i !== id && s[3] === site) profiles[i] = { ...p };
        });
        $("#apply").textContent = "Applied to " + places[site];
      };
    }
  }
  tabs.forEach(
    (t) =>
      (t.onclick = () => {
        active = t.textContent;
        draw();
      }),
  );
  station.onchange = draw;
  location.onchange = select;
  $("#reset").onclick = () => {
    location.value = "0";
    profiles = {};
    active = "Overview";
    select();
  };
  select();
}
