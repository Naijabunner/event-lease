// Fires simultaneous requests at a running app to prove the concurrency guarantees.
// Run on DRY-RUN data only: it really adds guests and checks people in.
//
//   BASE_URL=http://localhost:3000 PIN=246810 STAFF_CODE=CHO npm run test:race
//
// Expect: distinct guest codes, no more guests than the limit, exactly one check-in success.

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const PIN = process.env.PIN;
const CODE = process.env.STAFF_CODE;
const N = Number(process.env.PARALLEL ?? 6);
if (!PIN || !CODE) {
  console.error("Set PIN and STAFF_CODE (and optionally BASE_URL, PARALLEL)");
  process.exit(1);
}

const login = await fetch(`${BASE}/api/auth/login`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ operator: "race-test", pin: PIN }),
});
if (!login.ok) throw new Error(`Login failed: ${await login.text()}`);
const cookie = login.headers.get("set-cookie").split(";")[0];
const call = (path, method = "GET", body) =>
  fetch(`${BASE}${path}`, {
    method,
    headers: { cookie, "Content-Type": "application/json" },
    body: body && JSON.stringify(body),
  }).then(async (r) => ({ status: r.status, body: await r.json() }));

const { body: results } = await call(`/api/search?q=${encodeURIComponent(CODE)}`);
const staff = results.find((r) => r.type === "staff" && r.code === CODE.toUpperCase());
if (!staff) throw new Error(`Staff ${CODE} not found`);
console.log(`Staff ${staff.code}: ${staff.guest_count}/${staff.guest_limit} guests before test`);

console.log(`\n${N} simultaneous "add guest" requests…`);
const adds = await Promise.all(
  Array.from({ length: N }, (_, i) => call(`/api/staff/${staff.id}/guests`, "POST", { name: `Race Guest ${i + 1}` })),
);
const codes = adds.filter((r) => r.status === 201).map((r) => r.body.code);
console.log(`  created: ${codes.join(", ") || "none"}`);
console.log(`  blocked: ${adds.filter((r) => r.status === 409).length}`);
console.log(`  distinct codes: ${new Set(codes).size === codes.length ? "PASS" : "FAIL"}`);
const { body: detail } = await call(`/api/staff/${staff.id}`);
const active = detail.guests.filter((g) => g.status === "active").length;
console.log(`  within limit (${active}/${detail.staff.guest_limit}): ${active <= detail.staff.guest_limit ? "PASS" : "FAIL"}`);

if (detail.staff.checked_in) {
  console.log("\nStaff already checked in; undo it in the app to rerun the check-in race.");
} else {
  console.log(`\n${N} simultaneous "check in" requests…`);
  const checks = await Promise.all(Array.from({ length: N }, () => call(`/api/staff/${staff.id}/checkin`, "POST")));
  const ok = checks.filter((r) => r.status === 200).length;
  console.log(`  succeeded: ${ok}, already-checked-in: ${checks.filter((r) => r.status === 409).length}`);
  console.log(`  exactly one success: ${ok === 1 ? "PASS" : "FAIL"}`);
}
