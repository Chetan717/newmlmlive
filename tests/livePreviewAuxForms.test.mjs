import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = (path) => fs.readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("Meeting, Training and Achievement use the real live canvas while editing", () => {
  const sales = read("src/pages/mainform/components/SalesExecutiveForm.jsx");

  assert.match(sales, /onPreview\(\{/);
  for (const token of ["isMeeting", "isTraining", "isAchievment", "isIncome"]) {
    assert.match(sales, new RegExp(`\\b${token}\\b`));
  }
  assert.match(sales, /<MeetingForm [^>]*onPreviewChange=\{setLiveMeetingData\}/);
  assert.match(sales, /onPreviewChange=\{setLiveAchievementForm\}/);
});

test("live preview receives Meeting, Achievement and Income auxiliary form data", () => {
  const sales = read("src/pages/mainform/components/SalesExecutiveForm.jsx");
  const editor = read("src/pages/Editor/GenralEditPage.jsx");

  assert.match(sales, /meeting: liveMeetingData/);
  assert.match(sales, /achievement: liveAchievementForm/);
  assert.match(sales, /income: liveIncomeFormData/);
  assert.match(editor, /onPreview=\{details.preview\}/);
  assert.match(editor, /previewMeetingData : data.meeting/);
  assert.match(editor, /previewAchievementForm : data.achievement/);
  assert.match(editor, /previewIncomeFormData : data.income/);
  const controller = read("src/pages/Editor/PosterDetails.jsx");
  assert.match(controller, /sheet \? draft \|\| sheet.initial : saved/);
});

test("Income crop result is pushed into the live template instead of leaving a stale saved image", () => {
  const income = read("src/pages/mainform/components/IncomeForm.jsx");
  const upload = read("src/pages/mainform/components/ImageUploadSquare.jsx");
  const crop = read("src/pages/mainform/components/ImageEditorCanvas.jsx");

  assert.match(income, /onPreviewChange\?\.\(formData\)/);
  assert.match(upload, /onImageSelect\(dataUrl\)/);
  assert.match(crop, /const z = zoomRef\.current/);
  assert.match(crop, /const \{ dw, dh \} = imgDims\(img, cw, ch, rot, z\)/);
  assert.match(crop, /ctx\.drawImage\([\s\S]*dw \* scale[\s\S]*dh \* scale/);
});
