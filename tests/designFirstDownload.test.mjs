import test from "node:test";
import assert from "node:assert/strict";
import {initialDetails, detailErrors, canDownloadDetails} from "../src/utils/designFlow.js";

function check(tile, data, expected, photo = "", showMobile = true) {
  const errors = detailErrors(tile, data, photo, showMobile);
  assert.deepEqual(Object.keys(errors).sort(), [...expected].sort());
  assert.equal(canDownloadDetails(tile, data, photo, showMobile), !expected.length);
  for (const message of Object.values(errors)) assert.ok(message.trim().length);
}

test("The latest draft determines what blocks download, even after a valid poster", () => {
  const tile = {type:"Rank_Promotion"};
  const data = initialDetails(tile);
  check(tile, data, ["achieverName", "achieverCity", "achieverImage", "achieverAmount"]);
  const a = data.form.achiever;
  Object.assign(a, {name:"Meera", image:"real-photo"});
  check(tile, data, ["achieverCity", "achieverAmount"]);
  Object.assign(a, {city:"Delhi", amount:"4200"});
  check(tile, data, []);
  a.city="  ";
  check(tile, data, ["achieverCity"]);
  assert.equal(a.image, "real-photo");
  assert.equal(a.name, "Meera");
});

test("Complete profile data can pass directly. Only a visible number is required", () => {
  const tile = {type:"Festival"};
  const data = initialDetails(tile,{fullName:"Meera",designation:"Director",mobile:"+91 9000000000"});
  check(tile, data, [], "saved-photo");
  data.contact.mobile="900";
  check(tile, data, ["promoterImage","promoterMobile"]);
  check(tile, data, [], "saved-photo",false);
  data.contact.role="";
  check(tile, data, ["promoterRole"], "saved-photo",false);
});

test("For Self requires the added contact and switches back to the team requirements", () => {
  const tile = {type:"Bonanza_Premium"};
  const data = initialDetails(tile);
  data.form.achiever={name:"Meera",city:"Pune",image:"real-photo"};
  data.form.tab = "self";
  check(tile, data, ["promoterName","promoterImage","promoterRole","promoterMobile"], "saved-photo");
  data.form.promoter={name:"Ram",role:"Leader",mobile:"9000000000",image:"new-photo"};
  check(tile, data, []);
  data.form.promoter.mobile="";
  check(tile, data, ["promoterMobile"]);
  data.form.tab="team";
  check(tile, data, []);
});

test("The meeting reminder follows the current venue, platform and date", () => {
  const tile = {type:"Meeting"};
  const data = initialDetails(tile);
  const meeting = data.meeting;
  Object.assign(meeting,{teamName:"Delta",time:"10:00 AM",chiefName:"Jay",
    chiefDesignation:"Leader",chiefImage:"photo",meetingMode:"online",platformType:"zoom"});
  check(tile, data, ["date","meetingId","meetingPassword"]);
  meeting.date="05-10-2027";
  meeting.platformType="youtube";
  check(tile, data, ["platformInput"]);
  meeting.meetingMode="offline";
  check(tile, data, ["address1","address2"]);
  Object.assign(meeting,{address1:"Hall",address2:"Pune"});
  check(tile, data, []);
});

test("Special forms surface their own incomplete fields without demanding hidden fields", () => {
  const data=initialDetails({type:"Income"});
  data.form.achiever={name:"Jay",city:"Pune",image:"photo"};
  check({type:"Income"},data,["amount","noOfDay"]);
  check({type:"Training"},data,["date"]);
  check({type:"Achievements_B",id:"B"},data,["award"]);
  data.form.awardTemplateId="other";
  data.form.award={nameDesignUrl:"label",achievementDesignUrl:"product"};
  check({type:"Achievements_B",id:"B"},data,["award"]);
  data.form.awardTemplateId="B";
  check({type:"Achievements_B",id:"B"},data,[]);
  delete data.form.achiever.image;
  check({type:"Achievements"},data,["name","price","mainImage"]);
});
