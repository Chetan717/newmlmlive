import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {recipientPrompt} from "../src/pages/Editor/editorConfig/detailsSheet.js";
import {getArtworkLayout} from "../src/pages/Editor/editorConfig/artworkLayout.js";

test("Only missing recipient lines and the pointer below them open the form", () => {
  for (const right of [false, true]) {
    const template = {isRank: true};
    const artwork = getArtworkLayout(template, right, 0, () => 10);
    const prompt = (name, city) => recipientPrompt({
      template, artwork, right, data: {form: {achiever: {name, city}}},
    });
    const {fields, top, x} = prompt("", "");
    assert.deepEqual(fields.map(f => f.label), ["Add Your Name","Add Your City"]);
    assert.equal(x, fields[1].x);
    assert.ok(top > artwork.recipientCity.y + artwork.recipientCity.height);
    assert.deepEqual(prompt("Sam", "  ").fields, [fields[1]]);
    assert.deepEqual(prompt("", "Pune").fields, [fields[0]]);
    assert.equal(prompt("Sam", "Pune"), null);
  }
});

test("The form overlays the editor and follows the app keyboard guard", () => {
  const read = path => readFileSync(new URL("../src/pages/" + path, import.meta.url), "utf8");
  const overlay = read("Editor/PosterDetails.jsx");
  const form = read("mainform/components/SalesExecutiveForm.jsx");
  assert.match(overlay,/createPortal\(/);
  assert.match(overlay,/className="poster-backdrop" data-keyboard-modal/);
  assert.match(form,/role="dialog" aria-modal="true"/);
  assert.doesNotMatch(overlay,/useSheetPosition|data-raised-sheet/);
  for (const cls of ["poster-anchor","poster-amount"]) {
    assert.ok(overlay.includes('className="'+cls+'" onClick={() => details.open()}'));
  }
});

test("Real photo taps only flip the image", () => {
  const source = readFileSync(new URL("../src/pages/Editor/GenralEditPage.jsx",import.meta.url),"utf8");
  for (const name of ["const handleImageClick", "function flipAward", "const flipFooterPortrait"]) {
    const code = source.slice(source.indexOf(name),source.indexOf(name)+235);
    assert.match(code,/if \(previewOnly \|\| .*Photo.*\) return;\s*\w+.cancelBubble = true;/);
  }
});
