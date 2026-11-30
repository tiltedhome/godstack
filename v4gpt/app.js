import { chapters } from "./story.js";
import { createStage } from "./stage.js";

const byId = (id) => document.getElementById(id);
const passages = chapters.flatMap((chapter) =>
  chapter.passages.map((passage, index) => ({
    chapter,
    passage,
    address: `#${chapter.id}/${index + 1}`,
  })),
);
const reading = byId("reading");
const contents = byId("contents");
const notes = byId("notes");
const sections = [
  {
    panel: contents,
    trigger: byId("contentsButton"),
    heading: byId("contentsTitle"),
  },
  { panel: notes, trigger: byId("notesButton"), heading: byId("notesTitle") },
];

let current;
let previous;
const action = byId("action");
const stage = createStage(
  byId("plate"),
  document.querySelector(".plate canvas"),
  byId("diagram"),
  ([metric, finding], step) => {
    updateText(byId("metric"), metric);
    updateText(byId("finding"), finding);
    const { passage } = current;
    updateText(action, actionLabel(passage, step));
  },
);

function updateText(element, value) {
  if (element.textContent !== value) element.textContent = value;
}

function actionLabel(passage, step) {
  switch (passage.scene) {
    case "gates":
      return [
        "Run the gates",
        "Record the answer",
        "Reverse the scratch gate",
        "Reset the gates",
      ][step];
    case "quarters":
      return step === 4 ? "Reset intervals" : passage.action;
    case "address":
      return step === 8 ? "Reset axes" : passage.action;
    case "erase":
      return step === 8 ? "Reset bits" : passage.action;
    case "copy":
      return step === 3 ? "Reset copies" : passage.action;
    case "finale":
      return step ? "Replay crossing" : passage.action;
    default:
      return passage.action;
  }
}

function showPanel(active) {
  reading.hidden = !!active;
  byId("resume").hidden = !active;
  byId("pageNav").hidden = !!active;
  for (const { panel, trigger, heading } of sections) {
    const selected = panel === active;
    panel.hidden = !selected;
    trigger.setAttribute("aria-expanded", String(selected));
    if (selected) {
      panel.scrollTop = 0;
      heading.focus({ preventScroll: true });
    }
  }
}

function showExhibit(examine) {
  reading.classList.toggle("examine", examine);
  byId("textView").setAttribute("aria-pressed", String(!examine));
  byId("exhibitView").setAttribute("aria-pressed", String(examine));
  reading.scrollTop = 0;
}

const chapterLinks = chapters.map((chapter) => {
  const li = document.createElement("li");
  const link = document.createElement("a");
  link.href = `#${chapter.id}/1`;
  for (const text of [chapter.number, chapter.title]) {
    const span = document.createElement("span");
    span.textContent = text;
    link.append(span);
  }
  li.append(link);
  byId("chapterLinks").append(li);
  return link;
});

function read(focusTitle = false) {
  const hash = location.hash.toLowerCase();
  const requested = /^#[a-z]+$/.test(hash) ? hash + "/1" : hash;
  const index = Math.max(
    0,
    passages.findIndex(({ address }) => address === requested),
  );
  current = passages[index];
  previous = passages[index - 1];
  const { chapter, passage, address } = current;
  const page = chapter.passages.indexOf(passage) + 1;
  if (location.hash !== address) history.replaceState(null, "", address);

  byId("chapterNumber").textContent = chapter.number;
  byId("chapterTitle").textContent = chapter.title;
  byId("titleFirst").textContent = passage.title[0];
  byId("titleLast").textContent = passage.title[1];
  byId("passage").textContent = passage.text;
  byId("caption").textContent = passage.caption;
  byId("figureNumber").textContent = `${chapter.number} · ${page}`;
  byId("medium").textContent = passage.medium;
  document.title =
    index === 0
      ? "Eight Ways to Spill Soup · Godstack"
      : passage.title.join(" ") + " · Eight Ways to Spill Soup";
  document.body.dataset.opening = String(index === 0);

  byId("science").textContent = chapter.science;
  byId("fiction").textContent = chapter.fiction;
  byId("notesChapter").textContent = `${chapter.number}. ${chapter.title}`;
  for (const [i, link] of chapterLinks.entries()) {
    if (chapters[i] === chapter) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  }

  byId("passageLinks").replaceChildren(
    ...chapter.passages.map((_, i) => {
      const link = document.createElement("a");
      link.href = `#${chapter.id}/${i + 1}`;
      link.textContent = String(i + 1).padStart(2, "0");
      link.setAttribute("aria-label", `Passage ${i + 1} of ${chapter.title}`);
      if (i + 1 === page) link.setAttribute("aria-current", "page");
      return link;
    }),
  );
  const last = index === passages.length - 1;
  byId("previous").disabled = !previous;
  byId("next").href = passages[(index + 1) % passages.length].address;
  byId("nextLabel").textContent = last
    ? "Read again"
    : page === chapter.passages.length
      ? "Next chapter"
      : "Next passage";

  showPanel(null);
  showExhibit(false);
  byId("rotate").hidden = !stage.show(passage, chapter.accent);
  byId("zoom").setAttribute("aria-label", "Magnify exhibit");
  if (focusTitle) byId("title").focus({ preventScroll: true });
}

for (const { panel, trigger } of sections) {
  trigger.addEventListener("click", () => {
    if (panel.hidden) showPanel(panel);
    else {
      showPanel(null);
      trigger.focus();
    }
  });
}
byId("resume").addEventListener("click", () => {
  const section = sections.find(({ panel }) => !panel.hidden);
  showPanel(null);
  section?.trigger.focus();
});
for (const link of [document.querySelector(".brand"), ...chapterLinks]) {
  link.addEventListener("click", () => {
    if (link.hash === location.hash) {
      showPanel(null);
      byId("title").focus({ preventScroll: true });
    }
  });
}
byId("textView").addEventListener("click", () => showExhibit(false));
byId("exhibitView").addEventListener("click", () => showExhibit(true));
byId("previous").addEventListener("click", () => {
  if (previous) location.hash = previous.address;
});
action.addEventListener("click", stage.advance);
byId("rotate").addEventListener("click", stage.rotate);
byId("zoom").addEventListener("click", () => {
  const zoom = stage.zoom();
  byId("zoom").setAttribute(
    "aria-label",
    zoom === 1 ? "Magnify exhibit" : `Magnify exhibit, ${zoom} times`,
  );
});
const simplified = byId("simplified");
byId("settingsButton").addEventListener("click", () => {
  simplified.checked = stage.flat;
  simplified.disabled = !stage.canDraw;
  byId("settings").showModal();
});
simplified.addEventListener("change", () =>
  stage.selectFlat(simplified.checked),
);
for (const button of document.querySelectorAll("[data-close]")) {
  button.addEventListener("click", () => byId(button.dataset.close).close());
}

byId("copyLink").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(location.href);
    byId("announcement").textContent = "Passage link copied.";
    byId("copyLink").title = "Link copied";
  } catch {
    const input = byId("shareURL");
    input.value = location.href;
    byId("share").showModal();
    input.select();
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !reading.hidden) return;
  if (event.key === "Escape") byId("resume").click();
});
window.addEventListener("hashchange", () => read(true));
read();
