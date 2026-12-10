const centeredText = {
  fontFamily: "Montserrat",
  fontStyle: "1000",
  fill: "white",
  letterSpacing: 0,
  verticalAlign: "center",
  align: "center",
};

const startText = { ...centeredText, verticalAlign: "start", align: "start" };
const endText = { ...centeredText, verticalAlign: "end", align: "end" };
const venueIcon = { x: 0, y: 0, width: 25, height: 25 };

function getMeetingVenue(isRight, meeting, fs) {
  if (meeting?.meetingMode !== "online") {
    return {
      group: { x: isRight ? 140 : 15, y: 285 },
      icon: venueIcon,
      iconName: "location",
      lines: [
        { field: "address1", props: { ...centeredText, x: 30, y: 5, fontSize: fs(10), fontVariant: "italic" } },
        { field: "address2", props: { ...endText, x: 30, y: 15, fontSize: fs(7.5), fontVariant: "italic" } },
      ],
    };
  }

  const platform = meeting?.platformType;
  const icon = { ...venueIcon, x: isRight ? 0 : 10 };
  const text = { ...startText, x: isRight ? 35 : 45 };
  if (["instagram", "youtube", "facebook"].includes(platform)) {
    const rightX = meeting?.hostMode === "add" ? 180 : 135;
    return {
      group: { x: isRight ? rightX : 0, y: 285 },
      icon,
      iconName: platform,
      lines: [
        { field: "platformInput", props: { ...text, y: 8, fontSize: fs(12) } },
      ],
    };
  }

  return {
    group: { x: isRight ? 175 : 0, y: 285 },
    icon,
    iconName: ["zoom", "meet"].includes(platform) ? platform : null,
    lines: [
      { field: "meetingId", props: { ...text, y: 4, fontSize: fs(9) } },
      { field: "meetingPassword", props: { ...text, y: 15, fontSize: fs(9) } },
    ],
  };
}

export function getMeetingLayout(isRight, meeting, fs) {
  const chief = { ...centeredText, x: isRight ? -13 : 135, width: 200, height: 30 };
  const schedule = { ...(isRight ? startText : endText), x: 0, fontSize: fs(13) };
  const host = { ...centeredText, x: 20, width: 180, height: 30 };

  return {
    chiefName: { ...chief, y: 175, fontSize: fs(13) },
    chiefDesignation: { ...chief, y: 190, fontSize: fs(9), fontStyle: "500" },
    scheduleGroup: { x: isRight ? 50 : 190, y: 210 },
    date: { ...schedule, y: isRight ? 1 : 3 },
    time: { ...schedule, y: 21 },
    team: { ...centeredText, x: isRight ? 12 : 125, y: 40, width: 180, height: 30, fontSize: fs(9) },
    showHost: meeting?.hostMode === "add",
    // Keep the original Konva prop names for this group.
    hostGroup: { X: isRight ? 5 : 100, Y: 0.9 },
    hostName: { ...host, y: 285.5, fontSize: fs(7) },
    hostDesignation: { ...host, y: 295, fontSize: fs(6) },
    hostMobile: { ...host, y: 303, fontSize: fs(6) },
    venue: getMeetingVenue(isRight, meeting, fs),
    showContact: meeting?.hostMode === "none",
    contactGroup: { x: isRight ? 0 : 240, y: 298 },
    contactLabel: { ...centeredText, x: 3, y: 0, fontSize: fs(5.5), fontVariant: "italic" },
    contactMobile: { ...endText, x: 12, y: 6, fontSize: fs(7.5) },
  };
}

export function getFooterFrameLayout({ isMeeting, isSubGeneralType, showImageFooter, isRight }) {
  if (!showImageFooter || (isMeeting && !isSubGeneralType)) return null;

  const frame = { y: 280, width: 350, height: 41, listening: true };
  const mirrored = isSubGeneralType ? !isRight : isRight;
  return mirrored ? { ...frame, x: 320, scaleX: -1, scaleY: 1 } : { ...frame, x: 0 };
}

const footerPortraits = {
  meeting: { leftX: 260, rightX: 60, y: 250, width: 60, height: 70 },
  targetRaftaar: { leftX: 19, rightX: 86, y: 20, width: 87.5, height: 115 },
  default: { leftX: 234, rightX: 86, y: 210, width: 87.5, height: 115 },
};

export function getFooterPortraitLayout({
  isMeeting, isTrendingTarget, isSubGeneralType, hostMode, isRight, footerImgFlip,
}) {
  if (isSubGeneralType || (isMeeting && hostMode === "none")) return null;

  let portrait = footerPortraits.default;
  if (isMeeting) portrait = footerPortraits.meeting;
  else if (isTrendingTarget) portrait = footerPortraits.targetRaftaar;

  const baseScale = isRight ? -1 : 1;
  const scaleX = footerImgFlip ? -baseScale : baseScale;
  return {
    x: isRight ? portrait.rightX - portrait.width : portrait.leftX,
    y: portrait.y,
    width: portrait.width,
    height: portrait.height,
    scaleX,
    offsetX: scaleX === -1 ? portrait.width : 0,
  };
}
