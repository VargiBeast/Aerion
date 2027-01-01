function airportField(value, side) {
  let any = !value || value === "anywhere";
  let code = any
    ? "Anywhere"
    : value.includes(",")
      ? value.split(",").length + " airports"
      : value;
  return btn(
    "<span><small>" +
      icon(side ? "plane-landing" : "plane-takeoff") +
      (side ? "To" : "From") +
      '</small><strong class="' +
      (code.length > 3 ? "long" : "") +
      '">' +
      esc(code) +
      "</strong><span>" +
      esc(any ? "Explore the world" : label(value)) +
      "</span></span>",
    "place(" + side + ")",
    "field port",
  );
}
function flexTitle(o) {
  return o.mode === "± days" ? "± " + Number(o.flex) + " days" : esc(o.mode);
}
function searchHeader() {
  let o = query,
    dates = fmt(o.start);
  if (o.mode === "Entire month")
    dates = new Date(o.start).toLocaleDateString("en-GB", {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    });
  else if (o.trip !== "One way" || o.mode === "Window")
    dates += " – " + fmt(o.end);
  return (
    '<div class="between back">' +
    btn(icon("move-left") + "Edit search", "home()") +
    btn(icon("bookmark") + "Save", "storeQuery('saved')") +
    "</div><div class=journey><small>" +
    esc(o.trip) +
    " &nbsp; / &nbsp; " +
    pretty(esc(o.cabin)) +
    " &nbsp; / &nbsp; " +
    o.ages.length +
    " traveler" +
    (o.ages.length > 1 ? "s" : "") +
    "</small><h2>" +
    esc(o.from) +
    " " +
    icon("plane") +
    " " +
    esc(o.to && o.to !== "anywhere" ? o.to : "Anywhere") +
    "</h2><span>" +
    dates +
    (o.mode === "± days" ? " &nbsp; · &nbsp; " + flexTitle(o) : "") +
    "</span></div>"
  );
}
function noticeDetails() {
  return query.notice
    ? "<details class=note><summary>Provider details</summary><p>" +
        esc(query.notice) +
        "</p></details>"
    : "";
}
function resultTools() {
  return (
    '<div class="row resultTools">' +
    btn(icon("calendar-range") + "Prices", "matrix()") +
    btn(icon("map") + "Map", "mapView(-1,true)") +
    btn(icon("bell") + "Watch", "storeQuery('watch')") +
    btn(icon("refresh-cw") + "Recheck", "restoreQuery();search(true)") +
    "</div>"
  );
}
function emptyState() {
  let o = query,
    quota =
      /daily limit|quota|live fares were not|live seller prices are not/i.test(
        o.notice,
      );
  let text = quota
    ? "WhenToFly has reached its live search limit. No cached fares matched. Flights may still be available."
    : /verified requirements/.test(o.notice)
      ? "The returned offers didn’t meet all your filters. Try adjusting the requirements."
      : "WhenToFly returned no matching fares. Other dates or sellers may have options.";
  let link = "";
  if (o.to && o.to !== "anywhere") {
    let phrase =
      "Flights from " +
      o.from +
      " to " +
      o.to +
      " " +
      o.trip +
      " on " +
      o.start +
      (o.trip === "One way" ? "" : " returning " + o.end) +
      " " +
      o.cabin.replace("_", " ");
    link =
      '<a class="primary onward" target=_blank rel="noopener noreferrer" href="https://www.google.com/travel/flights?q=' +
      encodeURIComponent(phrase) +
      "&curr=" +
      encodeURIComponent(o.currency) +
      '">Search Google Flights ' +
      icon("arrow-up-right") +
      "</a><small>External search · Confirm dates, travelers and bags</small>";
  }
  return (
    "<section class=empty><div class=halo>" +
    icon("calendar-search") +
    "</div><h2>" +
    (quota ? "Live fares paused" : "No matching fares") +
    "</h2><p>" +
    text +
    "</p>" +
    link +
    "<div class=actions>" +
    btn(
      icon("calendar-days") + "Change dates",
      "restoreQuery();home();dates()",
    ) +
    btn(icon("bell") + "Watch route", "storeQuery('watch')") +
    "</div>" +
    noticeDetails() +
    "</section>"
  );
}
function airportCode(v) {
  let k = v?.split(",")[0];
  return air[k]
    ? k
    : {
        NYC: "JFK",
        LON: "LHR",
        PAR: "CDG",
        TYO: "HND",
        ROM: "FCO",
        MIL: "MXP",
      }[k];
}
function clockAt(k) {
  try {
    return new Date().toLocaleTimeString("en-GB", {
      timeZone: air[k][7],
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "—";
  }
}
function toolsStrip() {
  let k = airportCode(q.from) || "TRD";
  return (
    "<section class=quick>" +
    btn(
      "<span class=sweep>" +
        icon("radar") +
        "</span><span>Flight radar<small>Track aircraft</small></span>",
      "openRadar('" + k + "')",
      "radarTile",
    ) +
    btn(
      icon("tower-control") +
        "<span>" +
        k +
        " airport<small>Weather & time</small></span>",
      "airportInfo('" + k + "')",
    ) +
    btn(
      icon("earth") + "<span>Route globe<small>View in 3D</small></span>",
      "mapView()",
    ) +
    "</section>"
  );
}
let radarAirport,
  radarZoom = 8;
function openRadar(k) {
  radarAirport = k;
  radarZoom = [
    "LAX",
    "JFK",
    "LHR",
    "CDG",
    "AMS",
    "ORD",
    "ATL",
    "FRA",
    "HND",
    "DXB",
  ].includes(k)
    ? 9
    : 8;
  go(4);
}
function radar() {
  let k = radarAirport || airportCode(q.from) || "TRD";
  radarAirport = k;
  let p = air[k],
    url =
      "https://adsb.lol/?lat=" +
      p[4] +
      "&lon=" +
      p[5] +
      "&zoom=" +
      radarZoom +
      "&hideSidebar&hideButtons&baseMap=OpenFreeMapDark&mapDim=0";
  content.innerHTML =
    '<div class="between radarHead"><h2>Flight radar</h2>' +
    btn(icon("map-pin") + k + icon("chevron-down"), "airportPicker()", "pill") +
    '</div><div class="row radarBar">' +
    btn(
      icon("tower-control") + esc(nameOf(k)) + " · " + clockAt(k),
      "airportInfo(radarAirport)",
    ) +
    btn(icon("search") + "Callsign", "callsign()") +
    "</div><section class=scope>" +
    (navigator.onLine
      ? '<iframe title="Aircraft positions from ADSB.lol" src="' +
        url +
        '" allowfullscreen></iframe>'
      : "<p>Connect to load aircraft positions.</p>") +
    '</section><div class="between radarFoot"><div class=row>' +
    btn("−", "zoomRadar(-1)", "circle") +
    btn(icon("locate-fixed"), "radar()", "circle") +
    btn("+", "zoomRadar(1)", "circle") +
    '</div><a target=_blank rel="noopener noreferrer" href="' +
    url.split("&hide")[0] +
    '">Open ADSB.lol ' +
    icon("external-link") +
    "</a></div><p>Tap an aircraft for its details. Positions can be delayed or missing. ADSB.lol community coverage · For reference only.</p>";
}
function zoomRadar(n) {
  radarZoom = Math.min(13, Math.max(3, radarZoom + n));
  radar();
}
function airportPicker(info = false) {
  openBox(
    "Choose airport",
    '<input aria-label="Airport" placeholder="City or airport code"><div id=picker class=list></div>',
  );
  let input = $("dialog input");
  function draw() {
    let list = input.value
      ? matches(input.value).slice(0, 14)
      : [
          ...new Set([
            airportCode(q.from),
            airportCode(q.to),
            ...db.fav,
            "TRD",
            "OSL",
            "LHR",
            "DXB",
            "JFK",
            "HND",
          ]),
        ];
    $("#picker").innerHTML =
      list
        .filter((k) => air[k])
        .map((k) =>
          btn(
            k + " · " + esc(nameOf(k)),
            info
              ? "airportInfo('" + k + "')"
              : "modal.close();openRadar('" + k + "')",
          ),
        )
        .join("") || "<p>No airports found</p>";
  }
  input.oninput = draw;
  draw();
  input.focus();
}
function distance(a, b) {
  let [, , , , x, y] = air[a],
    [, , , , u, v] = air[b],
    r = Math.PI / 180;
  return Math.round(
    12742 *
      Math.asin(
        Math.min(
          1,
          Math.sqrt(
            Math.sin(((u - x) * r) / 2) ** 2 +
              Math.cos(x * r) *
                Math.cos(u * r) *
                Math.sin(((v - y) * r) / 2) ** 2,
          ),
        ),
      ),
  );
}
function stat(t, v) {
  return "<div><small>" + t + "</small><b>" + esc(v) + "</b></div>";
}
async function airportInfo(k) {
  let p = air[k],
    other = airportCode(q.from) === k ? airportCode(q.to) : airportCode(q.from);
  let routeInfo =
    other && other !== k
      ? stat(
          "Distance to " + other,
          distance(k, other).toLocaleString("en-GB") + " km",
        ) + stat(nameOf(other) + " time", clockAt(other))
      : "";
  openBox(
    k + " · " + esc(nameOf(k)),
    "<p>" +
      esc(p[2]) +
      " · " +
      esc(p[8]) +
      "</p><div class=metrics>" +
      stat("Local time", clockAt(k)) +
      stat(
        "Elevation",
        p[9] == null ? "Unknown" : Math.round(p[9] * 0.3048) + " m",
      ) +
      routeInfo +
      "</div><div id=weather><p>Loading weather…</p></div><div class=row>" +
      btn(
        icon("radar") + "Radar",
        "modal.close();openRadar('" + k + "')",
        "primary",
      ) +
      btn("Change airport", "airportPicker(true)", "pill") +
      "</div>",
  );
  let box = $("#weather");
  try {
    let url =
      "https://api.open-meteo.com/v1/forecast?latitude=" +
      p[4] +
      "&longitude=" +
      p[5] +
      "&current=temperature_2m,wind_speed_10m,wind_direction_10m,weather_code,visibility&daily=sunrise,sunset,temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=3";
    let { current: c, daily: d } = await (await fetch(url)).json();
    let w = c.weather_code,
      sky =
        w == null
          ? "Weather"
          : w === 0
            ? "Clear"
            : w < 4
              ? "Cloudy"
              : w < 50
                ? "Fog"
                : w < 60
                  ? "Drizzle"
                  : w < 70
                    ? "Rain"
                    : w < 80
                      ? "Snow"
                      : w < 85
                        ? "Showers"
                        : w < 90
                          ? "Snow showers"
                          : "Thunderstorms";
    box.innerHTML =
      "<h3>" +
      sky +
      " · " +
      (c.temperature_2m ?? "—") +
      " °C</h3><div class=metrics>" +
      stat(
        "Wind",
        c.wind_speed_10m == null
          ? "—"
          : c.wind_speed_10m + " km/h · " + (c.wind_direction_10m ?? "—") + "°",
      ) +
      stat(
        "Visibility",
        c.visibility == null ? "—" : (c.visibility / 1000).toFixed(1) + " km",
      ) +
      stat("Sunrise", d.sunrise[0]?.slice(11) || "—") +
      stat("Sunset", d.sunset[0]?.slice(11) || "—") +
      "</div>" +
      d.time
        .slice(1)
        .map(
          (day, i) =>
            "<p class=between>" +
            fmt(day) +
            "<b>" +
            esc(d.temperature_2m_min[i + 1]) +
            "° / " +
            esc(d.temperature_2m_max[i + 1]) +
            "°</b></p>",
        )
        .join("") +
      '<p><a href="https://open-meteo.com/" target=_blank rel=noopener>Open-Meteo</a> · Model data · ' +
      esc(c.time.replace("T", " ")) +
      " local</p>";
  } catch {
    box.innerHTML = "<p>Airport weather unavailable.</p>";
  }
}
function callsign() {
  openBox(
    "Callsign lookup",
    '<p>Enter the callsign shown on the radar, such as NOZ321.</p><form onsubmit="event.preventDefault();lookupFlight()"><input name=flight pattern="[a-zA-Z0-9]{3,10}" required autocapitalize=characters placeholder="Aircraft callsign"><button class="primary wide">Find route</button></form><div id=lookup></div>',
  );
  $("dialog input").focus();
}
async function lookupFlight() {
  let box = $("#lookup");
  box.innerHTML = "<p>Looking up callsign…</p>";
  try {
    let data = await (
        await fetch(
          "https://api.adsbdb.com/v0/callsign/" +
            encodeURIComponent(val("flight").toUpperCase()),
        )
      ).json(),
      f = data.response.flightroute,
      a = f.origin.iata_code,
      b = f.destination.iata_code;
    box.innerHTML =
      "<h3>" +
      esc(f.airline?.name || f.callsign) +
      "</h3><div class=metrics>" +
      stat(a, f.origin.municipality) +
      stat(b, f.destination.municipality) +
      "</div><p>ADSBDB · Reference route only. Actual routing may vary.</p>" +
      [a, b]
        .filter((k) => air[k])
        .map((k) =>
          btn(
            icon("tower-control") + k + " airport",
            "airportInfo('" + k + "')",
            "pill",
          ),
        )
        .join("");
  } catch {
    box.innerHTML =
      "<p>Route unavailable. Check the ICAO callsign or try again later.</p>";
  }
}
function schedule(r, l, j) {
  const prefix = j ? "return_" : "",
    dep = r[l + "_departure_local"],
    arr = r[l + "_arrival_local"],
    n = r[prefix + "transfers"];
  const direction = j ? "Return" : "Outbound";
  const from = j ? r.return_origin_airport || r.to : r.from,
    to = j ? r.return_destination_airport || r.from : r.to;
  const stops =
    n == null
      ? "Stops unknown"
      : n
        ? n + " stop" + (n === 1 ? "" : "s")
        : "Nonstop";
  const leave = dep?.slice(0, 10) || (j ? r.back : r.day),
    land = arr?.slice(0, 10);
  return (
    "<div class=segment><small>" +
    direction +
    " · " +
    fmt(leave) +
    "</small><div class=path><div><b>" +
    esc(dep?.slice(11, 16) || "—") +
    "</b><small>" +
    esc(from) +
    "</small></div><div class=track><small>" +
    hours((Date.parse(arr) - Date.parse(dep)) / 60000) +
    "</small><div class=line>" +
    icon("plane") +
    "</div><small>" +
    stops +
    "</small></div><div><b>" +
    esc(arr?.slice(11, 16) || "—") +
    "</b><small>" +
    esc(to) +
    (land && land !== leave ? " · " + fmt(land).slice(4) : "") +
    "</small></div></div>" +
    esc(r[prefix + "flight_numbers"]?.join?.(" · ")) +
    (r[prefix + "connections"] || [])
      .map(
        (c) =>
          "<small>Via " +
          esc(c.airport) +
          " · " +
          hours(c.minutes) +
          "</small>",
      )
      .join("") +
    "</div>"
  );
}
function canExport(r) {
  return (r.back ? ["outbound", "return"] : ["outbound"]).every((l) => {
    let a = r[l + "_departure_local"],
      b = r[l + "_arrival_local"];
    return (
      [a, b].every((s) => /(Z|[+-]\d{2}:\d{2})$/.test(s)) &&
      Date.parse(a) < Date.parse(b)
    );
  });
}
function exportTrip(i, archive) {
  let r = (archive ? db.flights : fares)[i];
  if (!r || !canExport(r)) return;
  const stamp = (t) =>
    new Date(t)
      .toISOString()
      .replaceAll("-", "")
      .replaceAll(":", "")
      .replace(".000", "");
  const clean = (x) => String(x).replace(/[^A-Z0-9]/gi, "");
  let data = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Aerion//Flight planner//EN",
  ];
  for (let l of r.back ? ["outbound", "return"] : ["outbound"]) {
    let back = l === "return",
      from = clean(back ? r.return_origin_airport || r.to : r.from),
      to = clean(back ? r.return_destination_airport || r.from : r.to),
      dep = stamp(r[l + "_departure_local"]);
    data.push(
      "BEGIN:VEVENT",
      "UID:" + from + to + dep + "@aerion",
      "DTSTAMP:" + stamp(Date.now()),
      "DTSTART:" + dep,
      "DTEND:" + stamp(r[l + "_arrival_local"]),
      "SUMMARY:Flight option " + from + " to " + to,
      "STATUS:TENTATIVE",
      "DESCRIPTION:Unbooked option. Confirm the schedule with your airline.",
      "END:VEVENT",
    );
  }
  data.push("END:VCALENDAR", "");
  let a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([data.join("\r\n")], { type: "text/calendar;charset=utf-8" }),
  );
  a.download = "AERION.ics";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
