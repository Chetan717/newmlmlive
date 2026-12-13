import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {initialDetails, canDownloadDetails} from "../src/utils/designFlow.js";
const read = path => readFileSync(new URL("../src/pages/" + path, import.meta.url), "utf8");
const editor = read("Editor/GenralEditPage.jsx");
const sheet = read("Editor/PosterDetails.jsx");
const form = read("mainform/components/SalesExecutiveForm.jsx");

test("Close keeps drafts and a download request reveals required fields", () => {
  assert.doesNotMatch(sheet, /!disabled && selected && !sheet && !applied/);
  assert.equal(sheet.match(/setSheet\(\{/g)?.length,1);
  assert.match(sheet, /function open\(requested = false\)[^]*?setSheet\(\{initial: saved, requested\}\)/);
  const stage = editor.match(/<Stage\b[^]*?<Layer\b/);
  assert.ok(stage);
  assert.doesNotMatch(stage[0], /onTap=|onClick=/);
  assert.match(sheet, /className="poster-field"[^]*?onClick=\{\(\) => details.open\(\)\}/);
  assert.match(editor,/onClick=\{openDownload\}/);
  assert.match(editor,/if \(editing \|\| !details\.complete\) \{\s+if \(details\.hasSalesForm\) details\.open\(true\)/);
  const start = sheet.indexOf("function save(value)");
  const save = sheet.slice(start,sheet.indexOf("useEffect(() => {",start));
  assert.ok(save.includes("apply(value)") && save.includes("setSheet(null)"));
  assert.doesNotMatch(save,/canDownloadDetails/);
  assert.ok(sheet.includes("canDownloadDetails(tile, saved, profileImage, showMobile)"));
  assert.ok(form.includes("onClick={() => saveDetails(true)}"));
  assert.ok(form.includes("const errors = requested ? detailErrors("));
  assert.ok(form.includes("if (!closing && missing)"));
  assert.ok(form.includes('role="alert"'));
  assert.doesNotMatch(sheet, /\bcancel\(\)/);
  assert.doesNotMatch(editor, /details\.cancel/);
});

test("Each real photo has an independent flip handler and hint when the poster is visible", () => {
  for (const key of ["rank", "profile"]) {
    const ready = key === "rank" ? "hasRankPhoto" : "hasProfilePhoto";
    assert.ok(editor.includes(ready + " && !dismissedFlipHints." + key));
    assert.ok(editor.includes('onTap={handleImageClick("' + key + '")}'));
  }
  for (const [start, end] of [
    ["const handleImageClick", "const handleTransformEnd"],
    ["function flipAward", "const footerFrameLayout"],
    ["const flipFooterPortrait", "function addField"],
  ]) {
    const handler = editor.slice(editor.indexOf(start), editor.indexOf(end, editor.indexOf(start)));
    assert.match(handler, /cancelBubble = true/);
    assert.doesNotMatch(handler, /details\.(complete|open)/);
  }
  assert.doesNotMatch(read("Editor/posterDetails.css"), /--poster-preview|\.poster-editing\s+\[data-guide="editor-canvas"\]/);
});

test("Sample portrait stays outside the form and the profile can be edited again after applying", () => {
  const tile = { type:"Rank_Promotion" };
  const details = initialDetails(tile, {}, {});
  const a = details.form.achiever;
  Object.assign(a,{ name:"Maya", city:"Chennai", amount:"4000" });
  const valid = value => canDownloadDetails(tile,value,true,true);
  assert.equal(valid(details),false);
  a.image="photo";
  assert.ok(valid(details));
  const edited = structuredClone(details);
  edited.form.achiever.name=" ";
  assert.equal(valid(edited),false);
  assert.equal(details.form.achiever.name,"Maya");
  assert.ok(valid(details));
  assert.ok(editor.includes("poster-default-portrait.webp"));
  assert.ok(read("Editor/components/ListOfTemplates.jsx").includes("overflow-y-auto hide-scrollbar"));
  assert.ok(read("mainform/DesignGallery.jsx").includes("overflow-y-auto hide-scrollbar"));
});

test("Direct designs have no edit pencil, poster tap, edit event or details popup", () => {
  const header = read("../components/Header.jsx");
  assert.match(header, /editorType && !profileOnly\(editorType\) && \(\s*<button type="button" aria-label="Edit design"/);
  assert.match(sheet, /const personal = profileOnly\(tile.type\);\s*const hasSalesForm = Boolean\(tile.type\) && !personal/);
  assert.match(sheet, /if \(!hasSalesForm \|\| disabled \|\| !selected \|\| sheet\) return/);
  assert.match(sheet, /if \(!hasSalesForm\) return;\s*const edit = /);
  assert.match(editor, /function addField\(value\)\s*\{\s*if \(!details\.hasSalesForm \|\| previewOnly \|\| editing \|\| isVideoUnavailable \|\| String\(value \?\? ""\).trim\(\)\) return \{\}/);
  assert.doesNotMatch(editor, /data-tap-to-edit|handlePosterTap/);
  assert.match(sheet, /if \(!details\.hasSalesForm\) return null/);
});
