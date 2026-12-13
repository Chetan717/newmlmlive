import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { openTemplateTile, skipsDesignGallery } from "../src/utils/templateTileNavigation.js";
import { EVERYDAY_MOMENT_ENTRIES } from "../src/utils/everydayMoments.js";
import { getEditorBackTarget } from "../src/utils/editorNavigation.js";
import { getEditorGraphicSelectionKey, readSelectedSeed } from "../src/utils/editorTemplateSelection.js";
import { rememberedTile } from "../src/utils/designFlow.js";
import { getHeaderLogoSlots } from "../src/pages/Editor/editorConfig/artworkLayout.js";

function storage() {
  const values = new Map();
  return {
    getItem: k => values.get(k) ?? null,
    setItem: (k, v) => values.set(k, String(v)),
    removeItem: k => values.delete(k),
  };
}
function setup(t) {
  const local = storage(), session = storage();
  session.setItem("mlmProfile", JSON.stringify({companyId:"A"}));
  for (const [key,value] of Object.entries({localStorage:local,sessionStorage:session,window:{}})) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable:true, value });
    t.after(() => previous ? Object.defineProperty(globalThis, key, previous) : delete globalThis[key]);
  }
}
const video = { id: "v", videoUrl: "clip.mp4" };
const image = { id: "i", url: "image.jpg", suggestionImage: "small.jpg" };
function open(type, overrides = {}) {
  const routes = [];
  let next;
  const selection = { MainType: "General", type, id: "tile", Subtype: "Chosen" };
  openTemplateTile({
    item: { ...selection, GraphicsLink: [null, {}, video, image], templateAccess:"premium" },
    selection, companyId:"A", setSelType: value => {next=value;},
    navigate: (...args) => routes.push(args), ...overrides,
  });
  assert.deepEqual(JSON.parse(localStorage.getItem("selType")), next);
  return { routes, next };
}

test("Everyday Moments and the four named types go directly to a seeded editor", t => {
  setup(t);
  for (const type of [...EVERYDAY_MOMENT_ENTRIES.map(e => e.type), "Festival",
    "Latest_update", "Motivational", "ThankYou_Birthday_Anniversary"]) {
    const {routes,next} = open(type);
    assert.deepEqual(routes, [["/editor", {state:{editorBackTarget:"/"}}]], type);
    assert.equal(getEditorBackTarget(next), "/");
    assert.equal(next.selectedGraphicKey, getEditorGraphicSelectionKey(image, "tile"));
    const seed = readSelectedSeed();
    assert.equal(seed.type, type);
    assert.equal(seed.subType, "Chosen");
    assert.equal(seed.companyId, "A");
    assert.equal(seed.templateAccess, "premium");
    assert.deepEqual(seed.items, [image,video]);
  }
});

test("Form-free Product and other unlisted types still open the two-column picker", t => {
  setup(t);
  for (const type of ["Product", "ThankYou_Banner_B", "Anniversary_Birthday", "Navratri_Special",
    "Today_Trending", "Trending", "Rank_Promotion_B", "Bonanza_Premium", "Meeting", "Achievements_B"]) {
    assert.equal(skipsDesignGallery(type), false);
    const {routes,next} = open(type);
    assert.deepEqual(routes, [["/mlmform"]], type);
    assert.equal(rememberedTile(next,"A").type, type);
  }
});

test("Prefer explicit graphics, handle video-only cards and clear stale selections on compact cards", t => {
  setup(t);
  const selection={id:"tile",type:"Festival",selectedGraphicKey:getEditorGraphicSelectionKey(video,"tile")};
  open("Festival", {selection});
  assert.deepEqual(readSelectedSeed().items[0], video);
  open("Festival", {item:{GraphicsLink:[video]}});
  assert.deepEqual(readSelectedSeed().items, [video]);
  const {routes} = open("Festival", {item:{id:"tile"}});
  assert.equal(routes[0][0], "/editor");
  assert.equal(readSelectedSeed(), null);
});

test("No template tap bypasses profile creation", t => {
  setup(t);
  sessionStorage.removeItem("mlmProfile");
  assert.deepEqual(open("Festival").routes, [["/mlmprofile"]]);
  let pending;
  const {routes,next} = open("Motivational", {onMissingProfile:s => {pending=s;}});
  assert.deepEqual(routes,[]);
  assert.deepEqual(pending,next);
});

const raw = readFileSync(new URL("../src/data/logolocalcdn.json", import.meta.url),"utf8");
const helper = readFileSync(new URL("../src/utils/getCompanyLogo.js",import.meta.url),"utf8")
  .replace('import logoData from "../data/logolocalcdn.json";', "const logoData = " + raw + ";");
const {getCompanyLogoUrl,getLocalLogo} = await import("data:text/javascript;base64,"+Buffer.from(helper).toString("base64"));
test("Use both stored logo slots in order for every company, including identical URLs", () => {
  const companies = JSON.parse(raw);
  for (const id of new Set(companies.map(c => c.ID))) {
    const catalog = getLocalLogo(id);
    const profile = [...catalog].reverse().map(l => ({link:l.link, size:l.size==="square"?"rectangle":"square"}));
    const slots = getHeaderLogoSlots({catalog, profile, company:{logos:profile}},getCompanyLogoUrl);
    assert.deepEqual(slots, catalog.slice(0,2).map(l => ({url:l.link, size:l.size})), id);
  }
});
test("A missing logo uses its own fallback slot and never moves the other logo", () => {
  const profile = ["one","two"];
  const company = {logos:[{link:"one",size:"square"},{link:"two",size:"rectangle"}]};
  const catalog = [{link:"catalog",size:"square"}];
  assert.deepEqual(getHeaderLogoSlots({catalog,profile,company},getCompanyLogoUrl),
    [{url:"catalog",size:"square"},{url:"two",size:"rectangle"}]);
  assert.deepEqual(getHeaderLogoSlots({profile,company},getCompanyLogoUrl),
    [{url:"one",size:"square"},{url:"two",size:"rectangle"}]);
});
