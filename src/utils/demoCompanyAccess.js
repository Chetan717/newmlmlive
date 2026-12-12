// This is a UI visibility rule. Database and CDN permissions are independent.
// Use fingerprints to keep the two raw phone numbers out of the web bundle.
// The Firebase utility also works in local HTTP WebViews without Web Crypto.
import { Sha1 } from "@firebase/util";

const team = new Set([
  "8a0794d64e27156c1c33c3f64787e1b6a8d73ab8",
  "f4110f0351970da172cf5ebb8c6bab9bc7cd6f78",
]);

function indianMobile(value) {
  const input = String(value ?? "").trim().replace(/[\s()-]/gu, "");
  return /^(?:\+?91|0)?([6-9]\d{9})$/.exec(input)?.[1] || "";
}

// Only AuthContext's verified identity for the active Firebase user is valid.
// A poster's contact number, editable profile or pending selection is never proof.
export function hasDemoAccess(user, identity) {
  if (!user?.uid || user.uid !== identity?.uid) return false;
  const mobile = indianMobile(identity.mobileNo);
  if (!mobile || (user.phoneNumber && indianMobile(user.phoneNumber) !== mobile)) return false;
  const digest = new Sha1();
  digest.update("MLMLIVE:demo-company:" + mobile);
  return team.has(digest.digest().map(byte => byte.toString(16).padStart(2, "0")).join(""));
}

const isDemoName = value => String(value ?? "")
  .normalize("NFKC").replace(/[\s_\p{Dash_Punctuation}\u200B-\u200D\uFEFF]/gu, "")
  .toUpperCase() === "DEMOCOMPANY";

export const isDemoProfile = profile =>
  isDemoName(profile?.companyName) || isDemoName(profile?.company_name);

export const isDemoCompany = company =>
  isDemoName(company?.name) || isDemoProfile(company) || company?.demoOnly === true;

export function visibleCompanies(directory, demoAllowed) {
  return demoAllowed === true ? directory : directory.filter(company => !isDemoCompany(company));
}
