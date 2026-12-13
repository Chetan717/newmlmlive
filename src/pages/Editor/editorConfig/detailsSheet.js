import { achievementLayout } from "../../../utils/achievementB.mjs";
import { premiumLayout } from "./bonanzaPremium.mjs";

// The buttons use the same 320-unit coordinates as the printed fields. Only
// the missing lines get a touch target. The hand points up from below both.
export function recipientPrompt({ template, artwork, right, data, meetingLayout, plate, footer }) {
  const person = data.form.achiever;
  const meeting = template.isMeeting;
  const missingName = !String((meeting ? data.meeting?.chiefName : person?.name) ?? "").trim();
  const missingSecond = !String((meeting ? data.meeting?.chiefDesignation : person?.city) ?? "").trim();
  if (!missingName && !missingSecond) return null;

  let name = artwork.recipientName;
  let city = artwork.recipientCity;
  let size = 20;
  let x;
  if (template.Template_Type === "Bonanza_Premium") {
    const { plate: badge, plateTextX } = premiumLayout(right, plate, footer);
    const line = (offset, height) => ({
      x: plateTextX, y: badge.y + badge.height * offset, width: 135, height: badge.height * height,
    });
    name = line(.25, .30);
    city = line(.53, .20);
    size = 12;
  } else if (template.isAchievementB) {
    ({ name, city } = achievementLayout(right));
    size = 17;
  } else if (meeting) {
    // Chief and designation are top-aligned, with the schedule just below.
    name = { ...meetingLayout.chiefName, height: meetingLayout.chiefName.fontSize };
    city = { ...meetingLayout.chiefDesignation, height: meetingLayout.chiefDesignation.fontSize };
    x = right ? 146 : 174;
    size = 16;
  } else if (!artwork.showRecipient) {
    return null;
  } else if (template.isIncome || template.isClosing || template.isAchievement) {
    size = 16;
  }
  const center = box => box.x + box.width / 2;
  const target = (box, label, width) => ({
    label, x: center(box), y: box.y + box.height / 2, width, height: Math.max(13, box.height),
  });
  const fields = [];
  if (missingName) fields.push(target(name, "Add Your Name", meeting ? 138 : 98));
  if (missingSecond) fields.push(target(city, meeting ? "Add Your Designation" : "Add Your City",
    meeting ? 132 : template.Template_Type === "Bonanza_Premium" ? 96 : 70));
  const bottom = city.y + (city.height + Math.max(city.height, city.fontSize || 0)) / 2;
  return { fields, x: x ?? center(city), top: bottom + 2, size };
}
