import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";

const moduleUrl = new URL("../src/utils/demographics.js", import.meta.url).href;

for (const timezone of ["Africa/Addis_Ababa", "Asia/Kathmandu", "Pacific/Kiritimati", "America/Los_Angeles", "UTC"]) {
  test(`birth dates validate as calendar dates in ${timezone}`, () => {
    const result = spawnSync(process.execPath, ["--input-type=module", "-e", `
      import assert from "node:assert/strict";
      import { checkBirthDate, today, demographicsBody } from ${JSON.stringify(moduleUrl)};
      for (const value of ["2002-08-23", "2000-02-29", "2024-02-29", "1900-01-01"])
        assert.equal(checkBirthDate(value), "", value + " must be accepted");
      for (const value of ["2002-02-29", "1900-02-29", "2024-02-30", "2024-04-31", "2024-13-01", "2024-00-10", "2024-01-00", "2024-01-32", "1899-12-31", "08/23/2002", "not-a-date"])
        assert.equal(checkBirthDate(value), "Enter a valid date of birth.", value + " must be rejected");
      assert.equal(checkBirthDate(""), "Enter your date of birth.");
      assert.equal(checkBirthDate(today()), "Date of birth must be in the past.");
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      const pad = n => String(n).padStart(2, "0");
      const future = tomorrow.getFullYear() + "-" + pad(tomorrow.getMonth() + 1) + "-" + pad(tomorrow.getDate());
      assert.equal(checkBirthDate(future), "Date of birth must be in the past.");
      assert.deepEqual(demographicsBody("2002-08-23", "MALE"), { dateOfBirth: "2002-08-23", gender: "MALE" });
    `], { env: { ...process.env, TZ: timezone }, encoding: "utf8", timeout: 10_000 });
    assert.equal(result.status, 0, result.error?.message || result.stderr || result.stdout);
  });
}
