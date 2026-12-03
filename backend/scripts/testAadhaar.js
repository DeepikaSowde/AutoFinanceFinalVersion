// Made-up Aadhaar numbers for testing, and a checker.
//
//   node scripts/testAadhaar.js              five numbers that pass the rules
//   node scripts/testAadhaar.js 20           twenty of them
//   node scripts/testAadhaar.js 521463259658 why a number passes or fails
//
// The numbers are random digits with a correct Verhoeff check digit. They are
// not issued Aadhaar numbers as far as anyone here knows, but a random number
// can match a real person's: use them as test data only. This script changes
// no validation; the app applies the same rules everywhere.
import { randomInt } from "node:crypto";

import { aadhaarError, normalizeAadhaar } from "../src/services/kyc.js";

// the one check digit that makes eleven digits pass
const complete = (eleven) => [..."0123456789"].map((digit) => eleven + digit).find((number) => !aadhaarError(number));

const grouped = (number) => number.replace(/(.{4})(?=.)/g, "$1 ");

const argument = normalizeAadhaar(process.argv.slice(2).join(""));

if (argument.length >= 11) {
  const message = aadhaarError(argument);
  console.log(`${grouped(argument)}: ${message || "passes the format and checksum rules"}`);
  const suggestion = message && /^[2-9]\d{10}/.test(argument) ? complete(argument.slice(0, 11)) : "";
  if (suggestion) console.log(`A test number with the same first 11 digits that passes: ${grouped(suggestion)}`);
} else {
  const count = Math.min(Math.max(Number(argument) || 5, 1), 100);
  for (let i = 0; i < count; i += 1) {
    const eleven = `${randomInt(2, 10)}${Array.from({ length: 10 }, () => randomInt(0, 10)).join("")}`;
    console.log(grouped(complete(eleven)));
  }
}
