import test from "node:test";
import assert from "node:assert/strict";
import {hasDemoAccess, isDemoCompany, isDemoProfile, visibleCompanies} from "../src/utils/demoCompanyAccess.js";
const user = { uid: "current" };
const allowed = mobileNo => hasDemoAccess(user, {uid: user.uid, mobileNo});

test("Only both internal verified mobiles match, including Indian dialling formats", () => {
  for (const number of ["9852223014", "7387427755"]) {
    for (const prefix of ["", "+91 ", "91", "0"]) assert.ok(allowed(prefix + number));
    assert.equal(allowed("44" + number), false);
    assert.equal(allowed("abc" + number), false);
    assert.equal(hasDemoAccess(user, {uid:"previous",mobileNo:number}), false);
    assert.equal(hasDemoAccess({...user,phoneNumber:"+449876543210"}, {...user,mobileNo:number}), false);
  }
  for (const other of ["", null, undefined, "7387427756", "9852223015", "9876543201"]) assert.equal(allowed(other),false);
  assert.equal(hasDemoAccess(null, null), false);
});

test("Exact company name is normalized without hiding similarly named companies", () => {
  for (const name of [" DEMO COMPANY  ", "demo  Company", "Demo_Company","Demo-Company", "demo\u200bcompany"]) {
    assert.ok(isDemoCompany({name}));
    assert.ok(isDemoCompany({companyName:name}));
    assert.ok(isDemoProfile({company_name:name}));
  }
  assert.equal(isDemoProfile({name:"Demo Company", companyName:"Regular"}),false);
  assert.equal(isDemoCompany({name:"Demo Company India"}),false);
  assert.equal(isDemoCompany({name:"DEMO"}),false);
});

test("Shared cached directory is filtered separately for each account before search and paging", () => {
  const entries = Object.freeze([{name:"Normal"},{name:"Demo Company"},{name:"Demo Company Limited"},{demoOnly:true}]);
  for (const permission of [false,true,false,undefined]) {
    assert.deepEqual(visibleCompanies(entries,permission),permission ? entries : [entries[0], entries[2]]);
  }
  assert.equal(entries.length,4);
});
