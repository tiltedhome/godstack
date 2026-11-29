import { movements } from "./hearing.js";
import { instrument } from "./instrument.js";
const $ = (s) => document.querySelector(s),
  pad = (n) => String(n).padStart(2, "0");
const icons = {
  list: "M3 5h18M3 12h18M3 19h18",
  book: "M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14",
  rotate: "M4 10a8 8 0 1 1 1 8M4 4v6h6",
  scan: "M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5M7 12h10",
  zoom: "M16 16l5 5M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M7 10h6m-3-3v6",
  link: "M10 8l3-3a4 4 0 0 1 6 6l-3 3m-2 2-3 3a4 4 0 0 1-6-6l3-3m0 6 8-8",
  sliders: "M4 7h8m4 0h4M4 17h3m4 0h9M12 4v6M8 14v6",
  time: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 6v6l4 2",
  arrow: "M4 12h15m-6-6 6 6-6 6",
};
function icon(key) {
  return (
    '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"><path d="' +
    icons[key] +
    '"/></svg>'
  );
}
document
  .querySelectorAll("i[data-icon]")
  .forEach((el) => (el.innerHTML = icon(el.dataset.icon)));
let m = 0,
  p = 0,
  tilting = false;
const address = (m, p) => "#" + movements[m].id + "/" + (p + 1);
const apparatus = instrument($("canvas"), $("#diagram"), reveal);
function selectExhibit(open) {
  $("#hearing").classList.toggle("examining", open);
  $("#showText").setAttribute("aria-pressed", String(!open));
  $("#showExhibit").setAttribute("aria-pressed", String(open));
}
$("#showText").onclick = () => selectExhibit(false);
$("#showExhibit").onclick = () => selectExhibit(true);
function read() {
  selectExhibit(false);
  const [id, n] = location.hash.slice(1).split("/");
  m = Math.max(
    0,
    movements.findIndex((a) => a.id === id),
  );
  p = /^[1-3]$/.test(n) ? Number(n) - 1 : 0;
  if (location.hash !== address(m, p))
    history.replaceState(null, "", address(m, p));
  const item = movements[m],
    { title: heading, body, quote, voice, caption } = item.passages[p],
    parts = heading.split("|");
  $("#kicker").textContent = "Movement " + pad(m + 1) + " / " + item.name;
  $("#title").innerHTML = parts[0] + " <br><em>" + parts[1] + "</em>";
  $("#testimony").textContent = body;
  $("#aside").textContent = quote;
  $("#aside").classList.toggle(
    "scripture",
    voice.startsWith("Book of Measures"),
  );
  $("#voice").textContent = "— " + voice;
  $("#clock").innerHTML =
    icon("time") +
    (m === 7 ? "12:00 · Lunch" : "11:" + pad(51 + m) + " · Before lunch");
  $("#clock svg").style.width = "13px";
  $("#clock svg").style.height = "13px";
  $("#plate").textContent = caption;
  // Ack records a reply from the gate, including the erroneous echo at the start.
  const acknowledged = m === 0 || (m === 1 && p < 2) || (m === 7 && p === 2);
  $("#ack").textContent = acknowledged ? "ACK 1 · Heard" : "ACK 0 · Waiting";
  $("#fig").textContent =
    "FIG. " + String.fromCharCode(65 + m) + " / " + pad(p + 1);
  $("#next").innerHTML =
    (m === 7 && p === 2
      ? "Return to summons"
      : p === 2
        ? "Next movement"
        : "Next passage") + icon("arrow");
  $("#next svg").style.width = "17px";
  $("#next").href = address((m + Math.floor((p + 1) / 3)) % 8, (p + 1) % 3);
  $("#progress").textContent = pad(m + 1) + " / 08";
  $("#movements").innerHTML = movements
    .map(
      (v, i) =>
        '<a href="' +
        address(i, 0) +
        '" ' +
        (i === m ? 'aria-current="step"' : "") +
        "><small>" +
        pad(i + 1) +
        "</small>" +
        v.name +
        "</a>",
    )
    .join("");
  $("#passages").innerHTML =
    "Passage " +
    [0, 1, 2]
      .map(
        (i) =>
          '<a href="' +
          address(m, i) +
          '" ' +
          (p === i ? 'aria-current="page"' : "") +
          ">" +
          pad(i + 1) +
          "</a>",
      )
      .join("");
  $("#science").textContent = item.science;
  $("#fiction").textContent = item.fiction;
  showSection("hearing");
  $("#finding").hidden = true;
  apparatus.set(m, p, quote);
  measurement();
  document.title = parts.join(" ") + " · Godstack";
  $("#announce").textContent = item.name + ", passage " + (p + 1);
}
function measurement() {
  $("#scale").textContent = "× " + apparatus.scale.toFixed(2);
}
function reveal(action) {
  if (action === "inspect") apparatus.signal();
  const finding = movements[m].passages[p].finding;
  $("#finding").textContent =
    m === 4 && action === "rotate" && apparatus.turned
      ? "A second face comes into view on the right. The left gauge stays flat."
      : finding;
  $("#finding").hidden = false;
  measurement();
}
for (const key of ["rotate", "inspect", "zoom"])
  $("#" + key).onclick = () => {
    if (key !== "inspect") apparatus[key]();
    reveal(key);
  };
function modal(title, html) {
  $("#modalTitle").textContent = title;
  $("#modalBody").innerHTML = html;
  $("dialog").showModal();
}
const sectionControls = { index: $("#indexLink"), fieldNotes: $("#notes") };
function showSection(id) {
  for (const [panel, button] of Object.entries(sectionControls)) {
    const open = panel === id;
    $("#" + panel).hidden = !open;
    button.setAttribute("aria-expanded", String(open));
  }
  $("#hearing").hidden = id !== "hearing";
  $("#resume").hidden = id === "hearing";
  $(".reading").hidden = id !== "hearing";
  const current = $("#" + id);
  current.scrollTop = 0;
}
for (const [id, button] of Object.entries(sectionControls)) {
  button.onclick = () => showSection($("#" + id).hidden ? id : "hearing");
}
$("#resume").onclick = () => {
  showSection("hearing");
  $("#title").focus();
};
// Following the current passage produces no hashchange event.
document.querySelector("main").addEventListener("click", (event) => {
  const link = event.target.closest("a");
  if (link && link.hash === location.hash) {
    showSection("hearing");
    $("#title").focus();
  }
});
$(".brand").addEventListener("click", () => showSection("hearing"));
$("#close").onclick = () => $("dialog").close();
$("#copy").onclick = async () => {
  try {
    await navigator.clipboard.writeText(location.href);
    $("#copy span").textContent = "Link copied";
    setTimeout(() => ($("#copy span").textContent = "Passage link"), 1600);
  } catch {
    modal("Passage link", '<input aria-label="Passage URL" readonly>');
    const field = $("dialog input");
    field.value = location.href;
    field.select();
  }
};
function orientation(e) {
  if (typeof e.gamma === "number") apparatus.parallax(e.gamma);
}
$("#options").onclick = () => {
  modal(
    "Exhibit settings",
    '<button id="flat"></button><button id="tilt"></button><p id="sensor" role="status"></p>',
  );
  const f = $("#flat"),
    t = $("#tilt");
  function labels() {
    f.textContent = apparatus.flatView
      ? "Use full instrument"
      : "Use simplified 2D view";
    t.textContent = tilting ? "Turn tilt off" : "Enable gentle tilt";
  }
  labels();
  f.onclick = () => {
    apparatus.flat();
    labels();
  };
  t.onclick = async () => {
    if (tilting) {
      window.removeEventListener("deviceorientation", orientation);
      apparatus.parallax(0);
      tilting = false;
      $("#sensor").textContent = "Tilt off.";
    } else {
      try {
        if (!window.DeviceOrientationEvent) throw Error();
        if (
          typeof DeviceOrientationEvent.requestPermission === "function" &&
          (await DeviceOrientationEvent.requestPermission()) !== "granted"
        )
          throw Error();
        window.addEventListener("deviceorientation", orientation);
        tilting = true;
        $("#sensor").textContent = "Tilt enabled.";
      } catch {
        $("#sensor").textContent =
          "Tilt unavailable. Drag or use Rotate to examine the instrument.";
      }
    }
    labels();
  };
};
window.addEventListener("hashchange", () => {
  read();
  window.scrollTo(0, 0);
  $("#title").setAttribute("tabindex", "-1");
  $("#title").focus({ preventScroll: true });
});
read();
