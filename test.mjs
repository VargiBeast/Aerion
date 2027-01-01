import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";
const source = fs.readFileSync("app.js", "utf8").split('fetch("air.json")')[0];
const { params, normalize, initial } = vm.runInNewContext(
  source + ";({params,normalize,initial})",
  { document: { querySelector: () => ({}) }, localStorage: {}, Intl },
);
assert.equal(params(initial).to, "anywhere");
assert.equal(params(initial).min_days, 7);
assert.equal(params({ ...initial, trip: "One way" }).latest, initial.start);
assert.throws(() => params({ ...initial, filters: { checked_bags: 1 } }));
const party = params({
  ...initial,
  to: "LHR",
  ages: [35, 12, 4, 1],
  filters: { direct: true, checked_bags: 2 },
});
assert.deepEqual(
  [
    party.adults,
    party.children,
    party.infants,
    party.max_transfers,
    party.checked_bags,
  ],
  [2, 1, 1, 0, 2],
);
assert.equal(normalize({}, initial), undefined);
for (const icon of JSON.parse(fs.readFileSync("app.webmanifest")).icons) {
  let file = fs.readFileSync(icon.src);
  assert.equal(file.readUInt32BE(16) + "x" + file.readUInt32BE(20), icon.sizes);
}
assert.ok(JSON.parse(fs.readFileSync("air.json")).some((a) => a[0] === "TRD"));
console.log("Query, missing fare, airport and icon checks passed");
