const $ = (s) => document.querySelector(s),
  panel = $("#panel"),
  content = $("#content"),
  modal = $("dialog");
const esc = (x) =>
  String(x ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
const icon = (n) =>
  '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="icons.svg#' +
  n +
  '"/></svg>';
const btn = (t, fn, c = "") =>
  '<button class="' + c + '" onclick="' + fn + '">' + t + "</button>";
const date = (n = 0, start = new Date()) => {
  let d = new Date(start);
  if (typeof start != "string")
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  d.setUTCDate(d.getUTCDate() + Number(n));
  return d.toISOString().slice(0, 10);
};
const fmt = (d) =>
  d
    ? new Date(d).toLocaleDateString("en-GB", {
        weekday: "short",
        day: "numeric",
        month: "short",
        timeZone: "UTC",
      })
    : "Choose date";
const iso = new Intl.DisplayNames("en", { type: "region" }),
  country = (c) => {
    try {
      return iso.of(c);
    } catch {
      return c;
    }
  };
const initial = {
  from: "TRD",
  to: "",
  trip: "Round trip",
  start: date(30),
  end: date(37),
  ages: [30],
  cabin: "economy",
  mode: "Exact",
  flex: 2,
  min: 5,
  max: 9,
  currency: "NOK",
  filters: {},
};
let db = {
    q: initial,
    fav: [],
    recent: [],
    saved: [],
    watch: [],
    flights: [],
    history: [],
    presets: [],
    graphics: "Adaptive",
    ...JSON.parse(localStorage.aerion || "{}"),
  },
  q = db.q,
  air = {},
  fares = [],
  compare = [],
  active = 0,
  controller,
  query,
  sort = "Recommended",
  stopMap,
  watching = false;
const save = () => (localStorage.aerion = JSON.stringify(db));
const cities = {
  LON: "London",
  NYC: "New York",
  TYO: "Tokyo",
  PAR: "Paris",
  ROM: "Rome",
  MIL: "Milan",
};
const nameOf = (k) =>
  k === "anywhere" ? "Anywhere" : cities[k] || air[k]?.[1] || k;
const label = (k) => (k.includes(",") ? k : k ? nameOf(k) : "Anywhere");
const titles = ["Flights", "Explore", "Saved", "Settings", "Radar"],
  icons = ["plane", "compass", "heart", "settings-2", "radar"];
const cabins = ["economy", "premium_economy", "business", "first"],
  pretty = (s) => s[0].toUpperCase() + s.slice(1).replaceAll("_", " ");
const select = (k, t, values, v = q[k]) =>
  "<label>" +
  t +
  '<select name="' +
  k +
  '">' +
  values
    .map(
      (x) =>
        '<option value="' +
        esc(x) +
        '" ' +
        (v == x ? "selected" : "") +
        ">" +
        esc(pretty(String(x))) +
        "</option>",
    )
    .join("") +
  "</select></label>";
const input = (k, t, v = "", type = "text", attrs = "") =>
  "<label>" +
  t +
  '<input name="' +
  k +
  '" type="' +
  type +
  '" value="' +
  esc(v) +
  '" ' +
  attrs +
  "></label>";
const val = (k) => modal.querySelector('[name="' + k + '"]').value;
function openBox(title, body, action = "", caption = "Apply") {
  modal.className = "";
  modal.innerHTML =
    "<div class=between><h2>" +
    title +
    "</h2>" +
    btn(icon("x"), "modal.close()", "circle") +
    "</div>" +
    body +
    (action ? btn(caption, action, "primary") : "");
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
}
modal.onclick = (e) => {
  if (e.target === modal && e.clientY < modal.getBoundingClientRect().top)
    modal.close();
};
modal.onclose = () => {
  clearTimeout(timer);
  stopMap?.();
  stopMap = null;
};
function apply() {
  modal.close();
  if (
    document.body.classList.contains("searching") &&
    JSON.stringify(q) !== JSON.stringify(query)
  ) {
    home();
    return;
  }
  render();
}
function render() {
  save();
  document.body.classList.toggle("low", db.graphics === "Low power");
  document.body.dataset.view = active;
  $("nav").innerHTML = [0, 1, 4, 2, 3]
    .map((i) => {
      let t = titles[i];
      return btn(
        icon(icons[i]) + t,
        "go(" + i + ")",
        active === i ? "active" : "",
      );
    })
    .join("");
  $("#tools").innerHTML =
    btn("🇳🇴 &nbsp;" + esc(q.currency) + icon("chevron-down"), "settings()") +
    btn(icon("earth"), "mapView()", "circle");
  $("#tools button:last-child").ariaLabel = "Route globe";
  $("#globe").innerHTML = icon("earth") + "Globe view";
  const drop = (i, t, fn, c) =>
    btn(icon(i) + esc(t) + icon("chevron-down"), fn, c);
  const field = (i, t, v, fn) =>
    btn(
      icon(i) + "<span><small>" + t + "</small>" + esc(v) + "</span>",
      fn,
      "field",
    );
  panel.innerHTML =
    "<div class=controls>" +
    drop("arrow-right-left", q.trip, "trip()") +
    drop(
      "users",
      q.ages.length + " traveler" + (q.ages.length > 1 ? "s" : ""),
      "people()",
    ) +
    drop("armchair", pretty(q.cabin), "people()") +
    btn(
      icon("sliders-horizontal") +
        "Filters" +
        (Object.keys(q.filters).length ? " •" : ""),
      "filters()",
      "right",
    ) +
    "</div><div class=fields><div class=pair>" +
    airportField(q.from, 0) +
    btn(icon("arrow-right-left"), "swap()", "swap") +
    airportField(q.to, 1) +
    "</div><div class=pair>" +
    field(
      "calendar-days",
      q.mode === "Entire month" ? "Travel month" : "Departure",
      q.mode === "Entire month"
        ? new Date(q.start).toLocaleDateString("en-GB", {
            month: "long",
            year: "numeric",
            timeZone: "UTC",
          })
        : fmt(q.start),
      "calendar(0)",
    ) +
    (q.mode === "Entire month" || (q.trip === "One way" && q.mode !== "Window")
      ? ""
      : field(
          "calendar-days",
          ["Window", "Weekend"].includes(q.mode) ? "Latest" : "Return",
          fmt(q.end),
          "calendar(1)",
        )) +
    "</div>" +
    btn(icon("search") + "Search flights", "search()", "primary") +
    '</div><div class="between sub">' +
    btn(icon("sparkles") + "Smart search", "smart()") +
    btn(
      icon("calendar-range") +
        (q.mode === "Exact" ? "Flexible dates" : flexTitle(q)),
      "dates()",
    ) +
    "</div>";
  if ($(".quick")) $(".quick").outerHTML = toolsStrip();
  $(".swap").ariaLabel = "Swap airports";
  $(".controls .right").ariaLabel = "Filters";
}
function go(i) {
  if (i === 3) return settings();
  document.body.classList.remove("searching");
  active = i;
  controller?.abort();
  render();
  if (!i) discover();
  if (i === 1) {
    q.to = "anywhere";
    render();
    explore();
  }
  if (i === 2) saved();
  if (i === 4) radar();
  window.scrollTo(0, 0);
}
function home() {
  go(0);
}
const featured = ["LHR", "HND", "DXB", "CPH"];
function discover() {
  content.innerHTML =
    toolsStrip() +
    "<div class=between><h2>Explore destinations</h2>" +
    btn("Explore all " + icon("arrow-right"), "go(1)", "link") +
    "</div><div class=cards>" +
    featured
      .map(
        (k, i) =>
          "<div class=card>" +
          btn(
            '<img src="' +
              k +
              '.webp" alt=""><span>' +
              nameOf(k) +
              "<small>" +
              country(air[k][3]) +
              "</small></span>",
            "choose(" + i + ")",
            "photo",
          ) +
          btn(
            icon("heart"),
            "favorite(" + i + ")",
            "heart " + (db.fav.includes(k) ? "liked" : ""),
          ) +
          "</div>",
      )
      .join("") +
    "</div>";
  document
    .querySelectorAll(".heart")
    .forEach((b) => (b.ariaLabel = "Favorite destination"));
}
function choose(i) {
  q.to = featured[i];
  render();
  calendar(0);
}
function favorite(i) {
  let k = featured[i];
  db.fav = db.fav.includes(k) ? db.fav.filter((x) => x !== k) : [...db.fav, k];
  save();
  discover();
}
function swap() {
  if (!q.to || q.to === "anywhere" || q.to.includes(",")) return place(1);
  [q.from, q.to] = [q.to, q.from];
  render();
}
function trip() {
  openBox(
    "Journey type",
    "<div class=list>" +
      ["Round trip", "One way"]
        .map((t, i) =>
          btn(
            t,
            "q.trip=this.textContent;if(q.trip==='One way'&&q.mode==='Weekend')q.mode='Exact';apply()",
          ),
        )
        .join("") +
      btn("Multi-city", "planner(false)") +
      btn("Open-jaw", "planner(true)") +
      btn("Flexible destination", "q.to='anywhere';apply()") +
      "</div><p>For multi-city and open-jaw trips, save and search each leg as a separate one-way ticket. Connections are not protected.</p>",
  );
}
let side, chosen, timer;
function place(i) {
  side = i ? "to" : "from";
  chosen = q[side] && q[side] !== "anywhere" ? q[side].split(",") : [];
  openBox(
    i ? "Flying to" : "Flying from",
    '<input placeholder="City, country or airport code" oninput="clearTimeout(timer);timer=setTimeout(()=>suggest(this.value),120)"><div id=chosen></div><div id=options class=list></div>',
    "setPlace(chosen)",
    "Use selected airports",
  );
  suggest("");
  $("dialog input").focus();
}
const norm = (x) =>
  x
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replaceAll("æ", "ae")
    .replaceAll("ø", "o");
function matches(x) {
  let s = norm(x.trim());
  return Object.keys(air)
    .filter((k) => air[k][6].includes(s))
    .sort((a, b) => rank(b) - rank(a));
  function rank(k) {
    return (
      (k.toLowerCase() === s ? 100 : 0) +
      (norm(nameOf(k)) === s ? 20 : 0) +
      (norm(nameOf(k)).startsWith(s) ? 10 : 0) +
      ("TRD OSL CPH HND LHR JFK DXB BKK ALC CDG AMS BCN MAD FCO".includes(k)
        ? 5
        : 0)
    );
  }
}
function suggest(x) {
  $("#chosen").innerHTML = chosen
    .map((k, i) =>
      btn(
        esc(k) + " ×",
        "chosen.splice(" +
          i +
          ",1);suggest(modal.querySelector('input').value)",
        "pill",
      ),
    )
    .join("");
  let list = x
    ? matches(x).slice(0, 12)
    : [...new Set([...db.fav, "TRD", "OSL", ...featured])];
  let base = air[chosen[0]];
  if (!x && base) {
    let distance = (p) =>
      6371 *
      Math.acos(
        Math.min(
          1,
          Math.sin((p[4] * Math.PI) / 180) *
            Math.sin((base[4] * Math.PI) / 180) +
            Math.cos((p[4] * Math.PI) / 180) *
              Math.cos((base[4] * Math.PI) / 180) *
              Math.cos(((p[5] - base[5]) * Math.PI) / 180),
        ),
      );
    list = [
      ...new Set([
        ...Object.values(air)
          .filter((p) => distance(p) > 1 && distance(p) < 140)
          .sort((a, b) => distance(a) - distance(b))
          .slice(0, 4)
          .map((p) => p[0]),
        ...list,
      ]),
    ];
  }
  $("#options").innerHTML =
    "<p>Choose one or add with +. Nearby airports appear first when selected.</p>" +
    (!x && side === "to"
      ? btn(icon("globe") + "Anywhere", "setPlace(['anywhere'])")
      : "") +
    Object.keys(cities)
      .filter(
        (k) => x && (cities[k] + k).toLowerCase().includes(x.toLowerCase()),
      )
      .map((k) =>
        btn(
          cities[k] + " · All airports (" + k + ")",
          "setPlace(['" + k + "'])",
        ),
      )
      .join("") +
    list
      .filter((k) => air[k])
      .map(
        (k) =>
          "<div class=between>" +
          btn(
            "<span>" +
              esc(nameOf(k)) +
              " · " +
              esc(k) +
              "<small>" +
              esc(air[k][2]) +
              " · " +
              country(air[k][3]) +
              "</small></span>",
            "setPlace(['" + k + "'])",
            "airport",
          ) +
          btn(
            icon("heart"),
            "toggleAirport('" + k + "',this)",
            db.fav.includes(k) ? "liked" : "",
          ) +
          btn(
            icon("plus"),
            "if(!chosen.includes('" +
              k +
              "'))chosen.push('" +
              k +
              "');suggest('')",
          ) +
          "</div>",
      )
      .join("") +
    (list.length ? "" : "<p>No matching airport</p>");
}
function toggleAirport(k, b) {
  db.fav = db.fav.includes(k) ? db.fav.filter((x) => x !== k) : [...db.fav, k];
  b.classList.toggle("liked");
  save();
  if (content.querySelector(".cards")) discover();
}
function setPlace(a) {
  if (!a.length || a.length > (side === "to" ? 8 : 4))
    return alert("Select 1–" + (side === "to" ? 8 : 4) + " airports");
  q[side] = a.join(",");
  if (side === "from") radarAirport = undefined;
  apply();
}
function people(ages = q.ages, cabin = q.cabin) {
  openBox(
    "Travelers & cabin",
    select("cabin", "Cabin", cabins, cabin) +
      "<p>Adults and teens 12+ · Children 2–11 · Infants under 2</p><div class=grid>" +
      ages
        .map((a, i) =>
          input(
            "age",
            "Traveler " + (i + 1) + " · age",
            a,
            "number",
            "min=0 max=120",
          ),
        )
        .join("") +
      "</div><div class=row>" +
      btn("− Remove", "resizeParty(-1)", "pill") +
      btn("+ Traveler", "resizeParty(1)", "pill") +
      "</div>",
    "setPeople()",
  );
}
const ages = () =>
  [...modal.querySelectorAll("[name=age]")].map((e) =>
    e.value === "" ? -1 : +e.value,
  );
function resizeParty(i) {
  let a = ages();
  if (i > 0 && a.length < 9) a.push(30);
  if (i < 0 && a.length > 1) a.pop();
  people(a, val("cabin"));
}
function setPeople() {
  let a = ages(),
    n = a.filter((x) => x >= 12).length;
  if (
    !n ||
    a.some((x) => x < 0 || x > 120 || !Number.isInteger(x)) ||
    a.filter((x) => x < 2).length > n
  )
    return alert(
      "Check ages. Include at least one adult and at most one infant per adult.",
    );
  q.ages = a;
  q.cabin = val("cabin");
  apply();
}
function dates() {
  openBox(
    "Flexible dates",
    select("mode", "Date matching", [
      "Exact",
      "± days",
      "Window",
      "Weekend",
      "Entire month",
    ]) +
      "<div class=grid>" +
      input("start", "First departure", q.start, "date") +
      input("end", "Return / window end", q.end, "date") +
      select("flex", "Days either side", [1, 2, 3, 4, 5, 6, 7]) +
      input("min", "Minimum nights between dates", q.min, "number") +
      input("max", "Maximum nights between dates", q.max, "number") +
      "</div><p>Month uses the departure month. Window and month include the return date. Weekend searches Friday to Sunday in the window.</p>",
    "setDates()",
  );
  const mode = modal.querySelector("select");
  function showRelevant() {
    let one = q.trip === "One way",
      windowed = ["Window", "Weekend"].includes(mode.value);
    for (let k of ["end", "min", "max", "flex"])
      modal.querySelector("[name=" + k + "]").parentElement.hidden =
        k === "end"
          ? mode.value === "Entire month" || (one && !windowed)
          : k === "flex"
            ? mode.value !== "± days"
            : one || !["Window", "Entire month"].includes(mode.value);
    modal.querySelector("p").textContent = one
      ? "Choose a departure date or a range of departures."
      : "Window and month include the return. Weekend searches Friday to Sunday.";
  }
  if (q.trip === "One way") mode.querySelector("[value=Weekend]").remove();
  mode.onchange = showRelevant;
  showRelevant();
}
function setDates() {
  if (
    !val("start") ||
    !val("end") ||
    +val("min") < 1 ||
    +val("max") < +val("min")
  )
    return alert("Check dates and duration");
  for (let k of ["start", "end", "mode", "flex", "min", "max"]) q[k] = val(k);
  apply();
}
function calendar(i, m = (i ? q.end : q.start).slice(0, 7)) {
  let first = m + "-01",
    d = new Date(first),
    next = date(32, first).slice(0, 7),
    last = +date(-1, next + "-01").slice(-2),
    prices = {};
  for (let r of db.history.filter((r) => r.key === key(q))) {
    let day = i ? r.back : r.day;
    if (day?.startsWith(m) && (!i || r.day === q.start))
      prices[day] = Math.min(prices[day] ?? Infinity, r.price);
  }
  let p = Object.values(prices),
    lo = Math.min(...p),
    hi = Math.max(...p);
  openBox(
    i
      ? q.mode === "Window" || q.mode === "Weekend"
        ? "Latest date"
        : "Return date"
      : "Departure date",
    "<div class=between>" +
      btn(
        icon("chevron-left"),
        "calendar(" + i + ",'" + date(-1, first).slice(0, 7) + "')",
      ) +
      "<h3>" +
      d.toLocaleDateString("en-GB", {
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      }) +
      "</h3>" +
      btn(icon("chevron-right"), "calendar(" + i + ",'" + next + "')") +
      "</div><div class=days>" +
      [..."MTWTFSS"].map((x) => "<small>" + x + "</small>").join("") +
      "<span></span>".repeat((d.getUTCDay() + 6) % 7) +
      Array.from({ length: last }, (_, j) => {
        let day = date(j, first),
          price = prices[day],
          v = (price - lo) / (hi - lo || 1);
        return (
          "<button " +
          (day < (i ? q.start : date()) ? "disabled" : "") +
          ' class="' +
          (day === (i ? q.end : q.start) ? "selected" : "") +
          '" onclick="pick(' +
          i +
          ",'" +
          day +
          "')\">" +
          (j + 1) +
          '<small style="color:' +
          (v < 0.34 ? "#72e8ae" : v < 0.67 ? "#ffc971" : "#ff9090") +
          '">' +
          (price != null ? Math.round(price) : "") +
          "</small></button>"
        );
      }).join("") +
      "</div><p>Lowest locally observed " +
      esc(q.currency) +
      " per adult. Blank days have no observations.</p>" +
      btn("Flexible dates", "dates()", "pill"),
  );
}
function pick(i, d) {
  let wasSearching = document.body.classList.contains("searching");
  if (wasSearching) home();
  q[i ? "end" : "start"] = d;
  if (q.mode === "Entire month") q.mode = "Exact";
  if (q.end <= q.start && !i) q.end = date(7, d);
  render();
  if (!i && (q.trip !== "One way" || q.mode === "Window")) calendar(1);
  else modal.close();
}
const fields = {
  minimum: "Minimum per adult",
  budget: "Total budget",
  cap: "Maximum per adult",
  stops: "Maximum stops per leg",
  airlines: "Only airlines (IATA)",
  exclude: "Exclude airlines (IATA)",
  preferred: "Prefer airlines (IATA)",
  via: "Require connection at",
  avoid: "Avoid connecting at",
  duration: "Max hours per leg",
  layMin: "Minimum layover (min)",
  layMax: "Maximum layover (min)",
  cabin_bags: "Cabin bags · party",
  checked_bags: "Suitcases · party",
  country: "Destination country (ES, FR) · Anywhere",
  ...Object.fromEntries(
    ["outbound", "return"].flatMap((l) =>
      ["departure", "arrival"].flatMap((a) =>
        ["after", "before"].map((b) => [
          l + "_" + a + "_" + b,
          pretty(l) + " " + a + " " + b,
        ]),
      ),
    ),
  ),
};
const checks = {
  direct: "Nonstop only",
  self: "Exclude self-transfers",
  night: "Exclude overnight connections",
  change: "Exclude airport changes",
  same: "Avoid overnight journeys",
};
function filters(f = q.filters) {
  openBox(
    "Flight filters",
    "<p>Required filters exclude unverified matches. Separate codes with commas. Times are local.</p><div class=grid>" +
      Object.keys(checks)
        .map((k) =>
          input(k, "", 1, "checkbox", f[k] ? "checked" : "").replace(
            "</label>",
            checks[k] + "</label>",
          ),
        )
        .join("") +
      Object.entries(fields)
        .map(([k, t]) =>
          input(
            k,
            t,
            f[k],
            k.includes("_a") || k.includes("_before")
              ? "time"
              : [
                    "airlines",
                    "exclude",
                    "preferred",
                    "via",
                    "avoid",
                    "country",
                  ].includes(k)
                ? "text"
                : "number",
            "min=0",
          ),
        )
        .join("") +
      "</div><h3>Recommendation priorities</h3>" +
      ["Price", "Duration", "Stops", "Airline", "Departure", "Arrival"]
        .map((k) =>
          input(k, k, f[k] ?? (k === "Price" ? 75 : 25), "range", "max=100"),
        )
        .join("") +
      "<p>Time scores favor departures near 10:00 and arrivals near 17:00. Unavailable from this feed: bag weights, equipment, comfort, aircraft, operating carrier, alliances, fare rules and guaranteed direct booking. These cannot be required.</p><div class=row>" +
      btn("Clear", "filters({})", "pill") +
      btn("Save preset", "preset()", "pill") +
      "</div>" +
      db.presets
        .map((p, i) => btn(esc(p.title), "filters(db.presets[" + i + "].f)"))
        .join(""),
    "q.filters=readFilters();apply()",
  );
}
function readFilters() {
  return Object.fromEntries(
    [...modal.querySelectorAll("input")]
      .filter((e) => (e.type === "checkbox" ? e.checked : e.value !== ""))
      .map((e) => [e.name, e.value.trim()]),
  );
}
function preset() {
  let title = prompt("Preset name");
  if (title) {
    let f = readFilters();
    db.presets.push({ title, f });
    save();
    filters(f);
  }
}
function explore() {
  discover();
  content.innerHTML =
    "<div class=box><h2>Explore from " +
    esc(label(q.from)) +
    "</h2><p>Search Anywhere for observed fares. Set a budget and country in Filters, or a stay length in Flexible dates.</p>" +
    btn("Find destinations", "search()", "primary") +
    "</div>" +
    content.innerHTML;
}
function smart() {
  openBox(
    "Smart search",
    '<input placeholder="From Oslo to Dubai in July for two adults"><p>Local parser recognizes English cities, month, cabin, direct, adult count, duration, departure after and budget. Review every requirement before searching.</p>',
    "parseText(modal.querySelector('input').value)",
    "Review search",
  );
}
function parseText(x) {
  let s = x.toLowerCase(),
    m = s.match(/\bto (.+?)(?= in | for | under | after | on | with |$)/),
    a = s.match(/from (.+?) to/),
    f = {},
    to = m?.[1],
    n = s.match(/(one|two|three|four|[1-9]) adults?/),
    month = Array.from({ length: 12 }, (_, i) =>
      new Date(2026, i, 1)
        .toLocaleString("en", { month: "long" })
        .toLowerCase(),
    ).findIndex((t) => s.includes(t)),
    days = s.match(/(\d+) days/),
    budget = s.match(/under ([\d, ]+)/),
    after = s.match(/after (\d\d:\d\d)/);
  if (!to) return alert("Include “to” and a destination");
  let c = Object.values(air).find(
      (r) => country(r[3]).toLowerCase() === to,
    )?.[3],
    find = (t) =>
      Object.keys(cities).find((k) => cities[k].toLowerCase() === t) ||
      matches(t)[0];
  let dest = c ? "anywhere" : find(to),
    from = a ? find(a[1]) : q.from;
  if (!dest || !from) return alert("Check the airport or city");
  if (c) f.country = c;
  if (budget) f.budget = budget[1].replace(/\D/g, "");
  if (after) f.outbound_departure_after = after[1];
  if (s.includes("direct")) f.direct = 1;
  let draft = {
    ...q,
    to: dest,
    from,
    filters: f,
    cabin:
      cabins
        .slice()
        .reverse()
        .find((k) => s.includes(k.replace("_", " "))) || "economy",
    ages: Array(
      +n?.[1] ||
        (["", "one", "two", "three", "four"].indexOf(n?.[1]) > 0 &&
          ["", "one", "two", "three", "four"].indexOf(n[1])) ||
        1,
    ).fill(30),
  };
  if (month >= 0) {
    let y = new Date().getFullYear() + (month < new Date().getMonth() ? 1 : 0);
    draft.start = date(0, new Date(y, month, 1));
    draft.end = date(0, new Date(y, month + 1, 0));
    draft.mode = "Entire month";
    draft.min = draft.max = days?.[1] || 7;
  }
  if (s.includes("friday")) {
    draft.start = date((12 - new Date().getDay()) % 7 || 7);
    draft.end = date(2, draft.start);
    draft.mode = "Exact";
    if (s.includes("sunday evening")) f.return_departure_after = "18:00";
  }
  if (/kg|luggage|bag/.test(s))
    return alert(
      "Baggage weight cannot be verified. Select bag counts manually in Filters.",
    );
  if (
    confirm(
      "Only these settings will apply. Review for missing requirements.\n" +
        JSON.stringify(draft, null, 2),
    )
  ) {
    db.q = q = draft;
    apply();
  }
}
const key = (o) =>
  [
    o.from,
    o.to || "anywhere",
    o.currency,
    o.cabin,
    o.ages.join(","),
    o.trip,
    JSON.stringify(o.filters),
  ].join("|");
function params(o, verify = false) {
  let { start, end, mode, from, to, currency, cabin, ages, filters: f } = o,
    one = o.trip === "One way",
    days = Math.round((new Date(end) - new Date(start)) / 86400000),
    wide = ["Window", "Entire month", "Weekend"].includes(mode),
    delta = mode === "± days" ? +o.flex : 0;
  if (one && Object.keys(f).some((k) => k.startsWith("return_")))
    throw Error("Clear return-only filters for a one-way search.");
  if (one && mode === "Weekend") throw Error("Weekend requires a round trip.");
  if (mode === "Entire month") {
    start = start.slice(0, 7) + "-01";
    end = date(-1, date(32, start).slice(0, 7) + "-01");
  }
  let earliest = date(-delta, start),
    latest = date(delta, one && !wide ? start : end);
  if (earliest < date() && (delta || mode === "Entire month"))
    earliest = date();
  if (earliest < date() || latest < earliest || (!one && !wide && days < 1))
    throw Error("Select valid future travel dates.");
  let p = {
    from,
    to: to || "anywhere",
    earliest,
    latest,
    currency,
    cabin,
    ch: "out-aerion",
    top_n: 50,
    adults: ages.filter((a) => a >= 12).length,
    children: ages.filter((a) => a >= 2 && a < 12).length,
    infants: ages.filter((a) => a < 2).length,
  };
  if (one) p.one_way = true;
  else {
    p.min_days = wide
      ? mode === "Weekend"
        ? 2
        : o.min
      : Math.max(1, days - 2 * delta);
    p.max_days = wide ? (mode === "Weekend" ? 2 : o.max) : days + 2 * delta;
  }
  if (f.direct || f.stops) p.max_transfers = f.direct ? 0 : f.stops;
  if (f.self) p.self_transfer = false;
  if (f.country) {
    if (p.to !== "anywhere") throw Error("Country filters require Anywhere.");
    p.to_country = f.country.toUpperCase().replaceAll(" ", "");
  }
  if (p.to === "anywhere") p.fallback = false;
  if (verify && p.to !== "anywhere") p.verify = true;
  for (let k of ["checked_bags", "cabin_bags"])
    if (+f[k]) {
      if (p.to === "anywhere" || (from + to).includes(","))
        throw Error("Bag counts need one specific route.");
      p[k] = f[k];
    }
  return p;
}
const codes = (x) => x?.toUpperCase().split(/[ ,]+/).filter(Boolean) || [];
function normalize(r, o, cached) {
  let f = o.filters,
    day = r.departure_date || r.depart_date,
    back = r.return_date,
    price = r.price?.amount ?? r.price,
    cur = r.price?.currency || r.currency,
    amount = o.ages.length === 1 ? price : r.party_total_estimate?.amount;
  if (Boolean(back) !== (o.trip === "Round trip")) return;
  if (r.depart_date && !r.cabin) r = { ...r, cabin: "economy" };
  if (
    f.self &&
    r.self_transfer !== false &&
    !(r.transfers === 0 && (!back || r.return_transfers === 0))
  )
    return;
  if (
    !day ||
    r.outside_requested_window ||
    r.relaxed?.length ||
    cur !== o.currency ||
    !Number.isFinite(price) ||
    r.cabin !== o.cabin ||
    !/^https:\/\//.test(r.book_url)
  )
    return;
  if (o.mode === "Exact" && (day !== o.start || (back && back !== o.end)))
    return;
  if (o.mode === "Weekend" && new Date(day).getUTCDay() !== 5) return;
  if (
    o.mode === "± days" &&
    [day, back].some(
      (d, i) =>
        d &&
        Math.abs(new Date(d) - new Date(i ? o.end : o.start)) >
          o.flex * 86400000,
    )
  )
    return;
  if (
    (f.budget && (!amount || amount > +f.budget)) ||
    price < +f.minimum ||
    price > +f.cap ||
    (f.airlines && !codes(f.airlines).includes(r.airline)) ||
    (f.exclude && (!r.airline || codes(f.exclude).includes(r.airline)))
  )
    return;
  if (
    (+f.checked_bags || +f.cabin_bags) &&
    r.price_basis !== "fare_plus_requested_baggage"
  )
    return;
  let duration = 0,
    stops = 0,
    via = [],
    legs = back ? ["outbound", "return"] : ["outbound"];
  for (let l of legs) {
    let prefix = l === "return" ? "return_" : "",
      n = r[prefix + "transfers"],
      cs = r[prefix + "connections"] || [],
      dep = r[l + "_departure_local"],
      arr = r[l + "_arrival_local"],
      minutes = (new Date(arr) - new Date(dep)) / 60000;
    if (
      (f.duration && (!minutes || minutes > f.duration * 60)) ||
      (f.same && (!dep || !arr || dep.slice(0, 10) !== arr.slice(0, 10)))
    )
      return;
    if ((f.direct || f.stops) && (n == null || n > +(f.direct ? 0 : f.stops)))
      return;
    if (
      (f.avoid || f.night || f.change || f.layMin || f.layMax) &&
      cs.length !== n
    )
      return;
    for (let c of cs) {
      via.push(c.airport);
      if (
        (f.night && c.overnight !== false) ||
        (f.change && c.next_airport && c.next_airport !== c.airport) ||
        codes(f.avoid).includes(c.airport) ||
        ((f.layMin || f.layMax) &&
          (c.minutes == null || c.minutes < +f.layMin || c.minutes > +f.layMax))
      )
        return;
    }
    for (let t of ["departure", "arrival"]) {
      let k = l + "_" + t,
        time = r[k + "_local"]?.slice(11, 16);
      if (
        (f[k + "_after"] && (!time || time < f[k + "_after"])) ||
        (f[k + "_before"] && (!time || time > f[k + "_before"]))
      )
        return;
    }
    duration += minutes;
    stops += n ?? NaN;
  }
  if (f.via && !codes(f.via).some((k) => via.includes(k))) return;
  return {
    ...r,
    day,
    back,
    price,
    cur,
    amount,
    duration,
    stops,
    cached,
    from: r.origin_airport || r.origin,
    to: r.destination_airport || r.destination,
    options: [],
    observed: Date.now(),
  };
}
async function request(o, signal, verify = false) {
  let url =
    "https://whentofly.io/search?" + new URLSearchParams(params(o, verify));
  for (let i = 0; i < 2; i++) {
    let res = await fetch(url, { signal, cache: "no-store" });
    if (res.status === 503 && !i && +res.headers.get("Retry-After") <= 15) {
      await new Promise((done) =>
        setTimeout(done, 1000 * Math.max(2, +res.headers.get("Retry-After"))),
      );
      continue;
    }
    if (!res.ok)
      throw Error(
        "WhenToFly " +
          res.status +
          " · " +
          (res.status === 422
            ? "Check dates, passenger and baggage combinations."
            : "Try again later."),
      );
    let { results, metadata } = await res.json(),
      rows = [];
    for (let r of results) {
      let x = normalize(
        r,
        o,
        metadata.cached || String(r.freshness).includes("cached"),
      );
      if (!x) continue;
      let same = rows.find(
        (y) =>
          x.flight_numbers?.length &&
          [
            "day",
            "back",
            "from",
            "to",
            "flight_numbers",
            "return_flight_numbers",
            "outbound_departure_local",
            "return_departure_local",
            "price_basis",
            "cabin",
          ].every((k) => JSON.stringify(x[k]) === JSON.stringify(y[k])),
      );
      if (same) {
        if (![same, ...same.options].some((z) => z.book_url === x.book_url))
          same.options.push(x);
      } else rows.push(x);
    }
    for (let r of rows)
      db.history.unshift({
        key: key(o),
        day: r.day,
        back: r.back,
        price: r.price,
        time: r.observed,
        to: r.to,
      });
    db.history = db.history.slice(0, 600);
    save();
    return { rows, metadata, count: results.length };
  }
}
async function search(verify = false) {
  if (
    controller &&
    !controller.signal.aborted &&
    content.querySelector("progress") &&
    JSON.stringify(query) === JSON.stringify(q)
  )
    return;
  controller?.abort();
  controller = new AbortController();
  let { signal } = controller;
  query = structuredClone(q);
  fares = [];
  compare = [];
  active = 0;
  document.body.classList.add("searching");
  window.scrollTo(0, 0);
  render();
  content.innerHTML =
    "<div class=box><h2>Searching WhenToFly…</h2><progress></progress>" +
    btn("Cancel", "home()") +
    "</div>";
  content.scrollIntoView({ behavior: "smooth", block: "nearest" });
  try {
    let { rows, metadata, count } = await request(query, signal, verify);
    if (signal.aborted) return;
    db.recent = [
      query,
      ...db.recent.filter((o) => JSON.stringify(o) !== JSON.stringify(query)),
    ].slice(0, 12);
    save();
    fares = rows;
    query.notice =
      metadata.completeness?.message ||
      metadata.hints?.find(
        (h) => h.type === "no_fares" || h.message?.includes("daily limit"),
      )?.message ||
      (metadata.failed_months?.length &&
        "Some months could not be searched.") ||
      (!rows.length
        ? count
          ? "No returned fares meet the verified requirements."
          : "No offers returned. This does not establish that flights are sold out."
        : "");
    results();
  } catch (e) {
    if (!signal.aborted)
      content.innerHTML =
        searchHeader() +
        "<div class=box><h3>Search unavailable</h3><p>" +
        esc(e.message) +
        "</p>" +
        btn("Retry", "restoreQuery();search()", "pill") +
        btn("Save search", "storeQuery('saved')") +
        "</div>";
  }
}
const money = (r) => r.price.toLocaleString("en-GB") + " " + esc(r.cur);
const hours = (n) =>
  Number.isFinite(n) && n > 0
    ? Math.floor(n / 60) + "h " + Math.round(n % 60) + "m"
    : "Duration unknown";
const route = (r) => esc(r.from) + " → " + esc(r.to || "Anywhere");
function score(r) {
  let f = query.filters,
    dep = r.outbound_departure_local,
    arr = r.outbound_arrival_local;
  return (
    ((f.Price ?? 75) * r.price) / Math.min(...fares.map((x) => x.price)) +
    ((f.Duration ?? 25) * (r.duration || 1440)) / 600 +
    (f.Stops ?? 25) * (Number.isFinite(r.stops) ? r.stops : 3) -
    (f.Airline ?? 25) *
      Number(codes(f.preferred || db.airlines).includes(r.airline)) +
    (f.Departure ?? 25) * (dep ? Math.abs(+dep.slice(11, 13) - 10) / 12 : 1) +
    (f.Arrival ?? 25) * (arr ? Math.abs(+arr.slice(11, 13) - 17) / 12 : 1)
  );
}
function results() {
  let modes = {
    Recommended: score,
    Cheapest: (r) => r.price,
    Fastest: (r) => r.duration,
    "Fewest stops": (r) => r.stops,
    Earliest: (r) => Date.parse(r.outbound_departure_local),
    Latest: (r) => -Date.parse(r.outbound_departure_local),
  };
  let value = (r) =>
    Number.isFinite(modes[sort](r)) ? modes[sort](r) : Infinity;
  let ranked = fares.slice().sort((a, b) => value(a) - value(b)),
    low = Math.min(...fares.map((r) => r.price));
  if (!fares.length) {
    content.innerHTML = searchHeader() + emptyState();
    return;
  }
  content.innerHTML =
    searchHeader() +
    '<div class="between sorting"><h2>' +
    fares.length +
    (fares.length === 1 ? " flight" : " flights") +
    "</h2>" +
    select("sort", "Sort by", Object.keys(modes), sort) +
    "</div>" +
    resultTools() +
    (compare.length
      ? btn("Compare (" + compare.length + ")", "comparison()", "primary wide")
      : "") +
    noticeDetails() +
    ranked
      .map((r, j) =>
        card(
          r,
          fares.indexOf(r),
          j === 0 && sort === "Recommended" ? "Best match · " : "",
          low,
        ),
      )
      .join("");
  $("[name=sort]").onchange = (e) => {
    sort = e.target.value;
    results();
  };
}
function booking(r) {
  let seller = r.action_provenance?.seller || r.gate;
  let partner =
    r.action_provenance?.affiliate_program ||
    (r.agent_display?.includes("Aviasales") ? "Aviasales" : "");
  return /^https:\/\//.test(r.book_url)
    ? '<a class="primary pill" target=_blank rel="noopener noreferrer sponsored" href="' +
        esc(r.book_url) +
        '">View ' +
        money(r) +
        " ↗</a><p>" +
        (r.booking_action === "date_search"
          ? "Pre-filled date search"
          : "WhenToFly partner link") +
        " · " +
        (partner ? esc(pretty(partner)) + " · " : "") +
        esc(seller || "Seller unknown") +
        " · Confirm itinerary and final price after redirect.</p>"
    : "";
}
function card(r, i, badge = "", low = 0, archive = false, multi = false) {
  let time = r.price_checked_at || r.found_at;
  let legs = (r.back ? ["outbound", "return"] : ["outbound"])
    .map((l, j) => schedule(r, l, j))
    .join("");
  return (
    "<article id=fare" +
    i +
    " class=box><div class=between><div><small class=blue>" +
    [badge.replace(/ · $/, ""), r.price === low ? "Lowest price" : ""]
      .filter(Boolean)
      .join(" · ") +
    "</small><h2>" +
    esc(nameOf(r.to)) +
    "</h2><p>" +
    esc(r.airline_name || r.airline || "Airline unknown") +
    " · " +
    esc(r.cabin) +
    " · " +
    hours(r.duration) +
    "</p></div><div><strong class=price>" +
    money(r) +
    "</strong> per adult" +
    (r.party_total_estimate
      ? "<small>Estimated party total " +
        esc(r.amount) +
        " " +
        esc(r.cur) +
        "</small>"
      : "") +
    "</div></div>" +
    legs +
    (low && r.price > low
      ? "<p>+" +
        (r.price - low).toFixed(2) +
        " " +
        esc(r.cur) +
        " vs cheapest" +
        (r.duration < fares.find((x) => x.price === low)?.duration
          ? " · saves " +
            hours(fares.find((x) => x.price === low).duration - r.duration)
          : "") +
        "</p>"
      : "") +
    (canExport(r)
      ? btn(
          icon("calendar-days") + "Add option to calendar",
          "exportTrip(" + i + "," + archive + ")",
          "calendarExport",
        )
      : "") +
    "<details><summary>Fare & booking details</summary><p>" +
    esc(r.price_provenance?.provider || "WhenToFly") +
    " · " +
    esc(r.price_basis?.replaceAll("_", " ") || "Baggage unknown") +
    " · Self-transfer " +
    (r.self_transfer == null ? "unknown" : r.self_transfer ? "yes" : "no") +
    "</p><p>Bag weights, aircraft, amenities and ticket conditions unverified.</p>" +
    r.options.map(booking).join("") +
    "</details><p>" +
    (archive || r.cached
      ? "Cached"
      : r.price_checked_at
        ? "Seller checked"
        : "Observed") +
    " · " +
    (time
      ? (r.price_checked_at ? "Checked " : "Found ") +
        new Date(time).toLocaleString("en-GB")
      : "Check time unknown") +
    " · Retrieved " +
    new Date(r.observed).toLocaleString("en-GB") +
    "</p><div class=between><div>" +
    booking(r) +
    "</div><div class=row>" +
    (archive
      ? btn("Remove", "removeItem('flights'," + i + ")")
      : multi
        ? btn(icon("globe"), "mapView(" + i + ")", "circle")
        : btn(
            db.flights.some((x) => x.book_url === r.book_url)
              ? "Saved"
              : "Save",
            "saveFlight(" + i + ")",
            "pill",
          ) +
          btn(
            compare.includes(i) ? "✓ Compare" : "Compare",
            "toggleCompare(" + i + ")",
            "pill",
          ) +
          btn(icon("globe"), "mapView(" + i + ")", "circle")) +
    "</div></div></article>"
  );
}
function toggleCompare(i) {
  if (compare.includes(i)) compare = compare.filter((n) => n !== i);
  else if (compare.length < 4) compare.push(i);
  else return alert("Select up to four");
  results();
}
function comparison() {
  let low = Math.min(...compare.map((i) => fares[i].price));
  openBox(
    "Compare offers",
    "<div class=scroll>" +
      compare
        .map((i) => {
          let r = fares[i];
          return (
            "<div class=box>" +
            route(r) +
            "<h3>" +
            money(r) +
            "</h3>" +
            esc(r.airline_name || r.airline) +
            "<p>" +
            esc(r.day) +
            " · " +
            hours(r.duration) +
            " · " +
            (Number.isFinite(r.stops) ? r.stops : "Unknown") +
            " stops</p><p>" +
            (r.price === low
              ? "Lowest price"
              : "+" + (r.price - low) + " " + esc(r.cur)) +
            "</p>" +
            booking(r) +
            "</div>"
          );
        })
        .join("") +
      "</div>",
  );
  modal.className = "map";
}
function restoreQuery() {
  db.q = q = structuredClone(query);
  render();
}
function saveFlight(i) {
  if (!db.flights.some((x) => x.book_url === fares[i].book_url))
    db.flights.unshift(fares[i]);
  save();
  results();
}
function storeQuery(k) {
  if (!db[k].some((o) => JSON.stringify(o) === JSON.stringify(query)))
    db[k].unshift(query);
  save();
  go(2);
}
function removeItem(k, i) {
  db[k].splice(i, 1);
  save();
  saved();
}
function loadQuery(k, i) {
  db.q = q = structuredClone(db[k][i]);
  home();
}
function saved() {
  content.innerHTML =
    "<h2>Your trips</h2>" +
    (![
      db.watch,
      db.saved,
      db.recent,
      db.fav,
      db.flights,
      db.presets,
      db.history,
    ].some((x) => x.length)
      ? "<section class=empty><div class=halo>" +
        icon("bookmark") +
        "</div><h2>Plan your first trip</h2><p>Save a fare or watch a route to keep it here on this device.</p>" +
        btn("Find flights", "home()", "primary wide") +
        "</section>"
      : "") +
    ["watch", "saved", "recent", "fav", "flights", "presets"]
      .map((k, n) =>
        !db[k].length
          ? ""
          : "<h3>" +
            [
              "Price watch",
              "Saved searches",
              "Recent searches",
              "Favorite destinations",
              "Saved offers",
              "Filter presets",
            ][n] +
            "</h3>" +
            (db[k]
              .map((o, i) =>
                k === "flights"
                  ? card(o, i, "", 0, true)
                  : '<div class="box between">' +
                    (k === "fav"
                      ? btn(esc(nameOf(o)), "q.to=db.fav[" + i + "];home()")
                      : k === "presets"
                        ? btn(esc(o.title), "filters(db.presets[" + i + "].f)")
                        : btn(
                            route(o) + " · " + esc(o.start) + " " + esc(o.last),
                            "loadQuery('" + k + "'," + i + ")",
                          )) +
                    btn(icon("trash-2"), "removeItem('" + k + "'," + i + ")") +
                    "</div>",
              )
              .join("") || "<p>Nothing saved yet.</p>"),
      )
      .join("") +
    (db.history.length ? "<h3>Observation history</h3>" : "") +
    db.history
      .slice(0, 40)
      .map(
        (h) =>
          "<p>" +
          esc(h.key.split("|")[0]) +
          " → " +
          esc(h.to) +
          " · " +
          esc(h.day) +
          " / " +
          esc(h.back) +
          " · " +
          esc(h.price) +
          " " +
          esc(h.key.split("|")[2]) +
          " · Retrieved " +
          new Date(h.time).toLocaleString("en-GB") +
          "</p>",
      )
      .join("");
}
async function refresh() {
  if (!navigator.onLine) return;
  for (let o of db.watch
    .slice()
    .sort((a, b) => (a.checked || 0) - (b.checked || 0))
    .filter((x) => !x.checked || Date.now() - x.checked > 3600000)
    .slice(0, 3)) {
    try {
      let { rows } = await request(o);
      o.last = rows.length
        ? "Observed " +
          Math.min(...rows.map((r) => r.price)) +
          " " +
          o.currency +
          " per adult"
        : "No matches";
      o.checked = Date.now();
      o.last += " · " + new Date(o.checked).toLocaleString("en-GB");
    } catch {
      o.last = "Refresh unavailable";
    }
    save();
    if (active === 2) saved();
  }
}
function settings() {
  openBox(
    "Settings",
    select("currency", "Currency", [
      "NOK",
      "EUR",
      "GBP",
      "USD",
      "SEK",
      "DKK",
      "JPY",
      "AED",
      "CHF",
      "CAD",
      "AUD",
    ]) +
      input(
        "airlines",
        "Favorite airlines · IATA codes, comma-separated",
        db.airlines || "",
      ) +
      select("graphics", "Graphics", ["Adaptive", "Low power"], db.graphics) +
      "<p>Norway · English · 24-hour time · kilometers</p><h3>Local storage</h3><p>Saved data stays in this browser. Watchlist refreshes up to three searches on launch, at most hourly per search. Search parameters are sent to WhenToFly.</p>" +
      btn("Export data", "download()", "pill") +
      '<label>Restore a trusted AERION backup<input type=file accept=".json" onchange="restore(this.files[0])"></label><p>On iPhone, use Safari → Share → Add to Home Screen.</p>',
    "db.airlines=val('airlines');q.currency=val('currency');db.graphics=val('graphics');apply()",
  );
}
function download() {
  let a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(db)], { type: "application/json" }),
  );
  a.download = "aerion.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
async function restore(file) {
  try {
    let data = JSON.parse(await file.text());
    if (
      !data.q?.ages?.length ||
      !cabins.includes(data.q.cabin) ||
      ![
        "fav",
        "watch",
        "flights",
        "recent",
        "saved",
        "history",
        "presets",
      ].every((k) => Array.isArray(data[k]))
    )
      throw Error();
    if (
      [...data.history].some(
        (r) => !Number.isFinite(r.price) || typeof r.key !== "string",
      ) ||
      [data.q, ...data.saved, ...data.watch, ...data.recent].some(
        (o) =>
          !/^\d{4}-\d{2}-\d{2}$/.test(o.start) ||
          !/^\d{4}-\d{2}-\d{2}$/.test(o.end) ||
          !Array.isArray(o.ages) ||
          typeof o.from !== "string" ||
          typeof o.to !== "string" ||
          !o.filters,
      ) ||
      data.fav.some((k) => !air[k])
    )
      throw Error();
    if (confirm("Replace all local AERION data with this trusted backup?")) {
      localStorage.aerion = JSON.stringify(data);
      location.reload();
    }
  } catch {
    alert("Invalid backup");
  }
}
async function mapView(i, flat = db.graphics === "Low power") {
  stopMap?.();
  let r = i >= 0 ? fares[i] : i === -1 ? query : q;
  let points = [
    r.from?.split(",")[0],
    ...(r.connections || []).map((c) => c.airport),
    r.to?.split(",")[0],
  ]
    .map(
      (k) =>
        air[
          {
            LON: "LHR",
            NYC: "JFK",
            TYO: "HND",
            PAR: "CDG",
            MIL: "MXP",
            ROM: "FCO",
          }[k] || k
        ],
    )
    .filter(Boolean);
  let markers =
    i === -1
      ? fares
          .filter((x) => air[x.to])
          .map((x) => [air[x.to], money(x), fares.indexOf(x)])
      : [];
  openBox(
    "Route explorer",
    "<p>" +
      points.map((p) => esc(p[0])).join(" → ") +
      " <span id=distance></span> · Geographic path, outbound only</p><div id=map></div><div class=between><small>Drag to rotate · Pinch or scroll to zoom</small>" +
      btn(
        flat ? "3D globe" : "2D map",
        "mapView(" + i + "," + !flat + ")",
        "pill",
      ) +
      "</div>",
  );
  modal.className = "map";
  try {
    let mod = await import("./map.js");
    stopMap = await mod.draw(
      $("#map"),
      points,
      flat,
      markers,
      (j) => {
        modal.close();
        document.getElementById("fare" + j)?.scrollIntoView();
      },
      db.graphics === "Low power",
    );
  } catch (e) {
    if (!flat) mapView(i, true);
    else $("#map").textContent = "Map unavailable";
  }
}
fetch("air.json")
  .then((r) => r.json())
  .then((list) => {
    for (let a of list) {
      if (!/^[A-Z]{3}$/.test(a[0])) continue;
      a[6] = norm(a.slice(0, 4).join(" ") + " " + country(a[3]));
      air[a[0]] = a;
    }
    render();
    discover();
    refresh();
  })
  .catch((e) => {
    panel.textContent = "Could not load airports. Reload online.";
    console.error(e);
  });
if ("serviceWorker" in navigator)
  navigator.serviceWorker
    .register("sw.js", { updateViaCache: "none" })
    .then((reg) => {
      function update() {
        if (!navigator.serviceWorker.controller) return;
        let bar = $("aside");
        bar.hidden = false;
        bar.innerHTML =
          "An update is available " +
          btn("Update", "installUpdate()", "primary");
        window.installUpdate = () => {
          navigator.serviceWorker.addEventListener(
            "controllerchange",
            () => location.reload(),
            { once: true },
          );
          reg.waiting?.postMessage("update");
        };
      }
      if (reg.waiting) update();
      reg.onupdatefound = () => {
        let sw = reg.installing;
        sw.onstatechange = () => {
          if (sw.state === "installed") update();
        };
      };
      document.addEventListener("visibilitychange", () => {
        if (!document.hidden) reg.update().catch(() => {});
      });
    });

function matrix() {
  let rows = db.history.filter((r) => r.key === key(query));
  if (!rows.length)
    return openBox(
      "Price calendar",
      "<p>No observations for this search yet.</p>",
    );
  let days = [...new Set(rows.map((r) => r.day))].sort(),
    backs = [...new Set(rows.map((r) => r.back || ""))].sort();
  let min = Math.min(...rows.map((r) => r.price)),
    max = Math.max(...rows.map((r) => r.price));
  const shade = (p) =>
    p === min
      ? "#65e2af"
      : p > min + (max - min) * 0.65
        ? "#ff8c94"
        : "#ffc36a";
  let body =
    "<p>Lowest observed " +
    esc(query.currency) +
    " per adult by departure (rows) and return (columns). Tap a price to load dates. Older offers may have expired.</p><div class=scroll><table><tr><th>Depart</th>" +
    backs.map((d) => "<th>" + esc(d || "One way") + "</th>").join("") +
    "</tr>";
  for (let d of days)
    body +=
      "<tr><th>" +
      esc(d) +
      "</th>" +
      backs
        .map((b) => {
          let list = rows
            .filter((r) => r.day === d && (r.back || "") === b)
            .sort((a, b) => a.price - b.price);
          return (
            "<td>" +
            (list.length
              ? '<button style="color:' +
                shade(list[0].price) +
                '" onclick="loadDay(' +
                db.history.indexOf(list[0]) +
                ')">' +
                Math.round(list[0].price) +
                "</button>"
              : "—") +
            "</td>"
          );
        })
        .join("") +
      "</tr>";
  body += "</table></div><h3>Observations by retrieval date</h3>";
  for (let r of rows.slice(0, 24)) {
    let prior = rows
      .slice(rows.indexOf(r) + 1)
      .find((o) => o.to === r.to && o.day === r.day && o.back === r.back);
    body +=
      "<small>" +
      new Date(r.time).toLocaleDateString("en-GB") +
      " · " +
      esc(r.to) +
      " · " +
      esc(r.day) +
      " · " +
      esc(r.price) +
      (prior
        ? " (" +
          (r.price - prior.price > 0 ? "+" : "") +
          (r.price - prior.price).toFixed(2) +
          ")"
        : "") +
      '</small><div style="height:6px;border-radius:8px;margin-bottom:12px;background:' +
      shade(r.price) +
      ";width:" +
      Math.round((r.price / max) * 100) +
      '%"></div>';
  }
  openBox("Price matrix", body);
}
function loadDay(i) {
  let r = db.history[i];
  restoreQuery();
  q.start = r.day;
  q.end = r.back || date(7, r.day);
  q.mode = "Exact";
  if (r.to && air[r.to]) q.to = r.to;
  modal.close();
  home();
}
let legs = [];
function planner(jaw) {
  let dest = q.to && q.to !== "anywhere" ? q.to.split(",")[0] : "",
    origin = q.from.split(",")[0];
  legs = [
    { from: origin, to: dest, start: q.start, cabin: q.cabin },
    {
      from: jaw ? "" : dest,
      to: jaw ? origin : "",
      start: q.end,
      cabin: q.cabin,
    },
  ];
  editLegs();
}
function editLegs() {
  openBox(
    "Multi-city & open-jaw",
    "<p>Each leg is a separate one-way search and ticket. Filters and budget apply per leg. Allow time for baggage and check-in. No connection protection is assumed.</p>" +
      legs
        .map(
          (l, i) =>
            "<div class=grid>" +
            input(
              "from" + i,
              "From · IATA",
              l.from,
              "text",
              "maxlength=3 list=codes",
            ) +
            input(
              "to" + i,
              "To · IATA",
              l.to,
              "text",
              "maxlength=3 list=codes",
            ) +
            input("start" + i, "Departure", l.start, "date") +
            select("cabin" + i, "Cabin", cabins, l.cabin) +
            "</div>",
        )
        .join("") +
      "<datalist id=codes>" +
      Object.keys({ ...cities, ...air })
        .map((k) => '<option value="' + k + '">' + esc(nameOf(k)) + "</option>")
        .join("") +
      "</datalist><div class=row>" +
      (legs.length < 5
        ? btn(
            "+ Leg",
            'readLegs();legs.push({from:legs.at(-1).to,to:"",start:legs.at(-1).start,cabin:q.cabin});editLegs()',
            "pill",
          )
        : "") +
      (legs.length > 2
        ? btn("Remove last", "readLegs();legs.pop();editLegs()")
        : "") +
      "</div>",
    "planSearch()",
    "Search separate tickets",
  );
}
function readLegs() {
  legs.forEach((l, i) => {
    for (let k of ["from", "to", "start", "cabin"]) l[k] = val(k + i);
    l.from = l.from.toUpperCase();
    l.to = l.to.toUpperCase();
  });
}
async function planSearch() {
  readLegs();
  if (
    legs.some(
      (l, i) =>
        !(air[l.from] || cities[l.from]) ||
        !(air[l.to] || cities[l.to]) ||
        l.from === l.to ||
        !l.start ||
        l.start < (legs[i - 1]?.start || date()),
    )
  )
    return alert("Check codes and chronological travel dates.");
  if (Object.keys(q.filters).some((k) => k.startsWith("return_")))
    return alert(
      "Clear return-only time filters before searching separate tickets.",
    );
  controller?.abort();
  controller = new AbortController();
  let { signal } = controller;
  modal.close();
  fares = [];
  compare = [];
  content.innerHTML =
    "<h2>Separate tickets</h2><p>Review every leg before booking. No combined availability or protection.</p><div id=legs></div><div id=pending></div>";
  let list = $("#legs"),
    pending = $("#pending");
  list.scrollIntoView({ block: "center" });
  let itinerary = legs.map((l) => ({
    ...structuredClone(q),
    ...l,
    trip: "One way",
    mode: "Exact",
    end: date(7, l.start),
  }));
  db.saved.unshift(...itinerary);
  save();
  for (let o of itinerary) {
    pending.innerHTML =
      "<progress></progress>" +
      btn(
        "Cancel",
        'controller.abort();document.getElementById("pending").textContent="Cancelled"',
      );
    list.insertAdjacentHTML(
      "beforeend",
      "<h3>" + route(o) + " · " + esc(o.start) + "</h3>",
    );
    try {
      let { rows } = await request(o, signal);
      if (signal.aborted) return;
      if (!rows.length)
        list.insertAdjacentHTML(
          "beforeend",
          "<p>No matching offers returned</p>",
        );
      for (let r of rows) {
        let i = fares.push(r) - 1;
        list.insertAdjacentHTML("beforeend", card(r, i, "", 0, false, true));
      }
    } catch (e) {
      if (signal.aborted) return;
      list.insertAdjacentHTML("beforeend", "<p>" + esc(e.message) + "</p>");
    }
  }
  pending.innerHTML =
    "<p>Each leg was added to Saved for individual searches.</p>";
}
