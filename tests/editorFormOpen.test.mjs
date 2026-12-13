import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL("../src/" + path, import.meta.url), "utf8");
const details = read("pages/Editor/PosterDetails.jsx");

test("The editor stays route-split while its details form is available on the first tap", () => {
  assert.match(read("App.jsx"), /lazy\(\(\) => import\("\.\/pages\/Editor\/MainEditor"\)\)/);
  assert.match(details, /import SalesExecutiveForm from "\.\.\/mainform\/components\/SalesExecutiveForm"/);
  assert.doesNotMatch(details, /import\([^)]*SalesExecutiveForm/);
});

test("Only the form is inside the recovery boundary. Recovery is local to this editor", () => {
  assert.match(details, /class FormBoundary extends React.Component/);
  assert.match(details, /getDerivedStateFromError\(\)[^]*?failed: true/);
  assert.match(details, /createPortal\([^]*?<FormBoundary \{\.\.\.props\} \/>/);
  assert.match(details, /onApply\(initial\)/);
  assert.match(details, /onPreview\(null\);\s*this.setState\(\{ failed: false \}\)/);
  assert.doesNotMatch(details, /location\.reload|localStorage\.clear|sessionStorage\.clear/);
});
