// Canvas coordinates are absolute except for the name, designation and social row,
// which are relative to profileGroup.
export const FOOTER_TEXT = {
  base: { fontFamily: "Montserrat", fontStyle: "bold", verticalAlign: "middle" },
  association: { width: 150, height: 5 },
  mobile: { width: 150, height: 20 },
  profileName: {
    width: 200,
    height: 2,
    align: "center",
    fontStyle: "1000",
  },
  designation: { width: 200, height: 2, align: "center" },
};

export const FOOTER_SOCIAL = {
  groupWidth: 200,
  y: 12,
  iconSize: 9,
  iconSpacing: 10,
  textGap: 2,
  textWidth: 100,
  characterWidth: 3.5,
  text: { y: 0, height: 9, fontSize: 6, fill: "white", align: "left" },
};

function getProfileNameSize(length, isTrendingMotivation, isTrendingTarget, isSubGeneralType) {
  if (isTrendingMotivation) return 9.5;
  if (isTrendingTarget) return 7;
  if (isSubGeneralType) return 11;
  if (length <= 20) return 9;
  if (length < 25) return 8;
  return 7;
}

// Standard right-side contact positions. Product also belongs to the second
// general list and takes precedence over that list here.
function getRightContactX(isProduct, isSubGeneralType2, isRank_B) {
  if (isProduct) return { association: 245, mobile: 247 };
  if (isSubGeneralType2) return { association: 240, mobile: 235 };
  if (isRank_B) return { association: 233, mobile: 230 };
  return { association: 252, mobile: 250 };
}

// Today Trending > Target Raftaar: fixed positions for the supplied poster design.
export function getTargetRaftaarFooter(fs) {
  return {
    showAssociation: false,

    mobile: {
      x: 196,
      y: 294,
      width: 118,
      height: 20,
      fontSize: fs(13),
      fill: "black",
      align: "center",
      fontStyle: "bold"
    },

    // Green name box beneath the profile photo
    profileGroup: {
      x: 12,
      y: 136,
    },

    profileName: {
      x: 0,
      y: 1.5,
      width: 102,
      height: 9,
      fontSize: fs(7),
      fill: "white",
      align: "center",
    },

    designation: {
      x: 0,
      y: 10.5,
      width: 102,
      height: 9,
      fontSize: fs(7),
      fill: "white",
      align: "center",
    },
  };
}

export function getFooterLayout({
  isRight,
  isMeeting,
  isSubGeneralType,
  isSubGeneralType2,
  isTrendingTarget,
  isTrendingMotivation,
  isProduct,
  isRank_B,
  showSocial,
  profileNameLength,
  fs,
}) {
  const leftDesignationY = showSocial === "no" ? 10.5 : 9.5;
  const profileNameSize = getProfileNameSize(
    profileNameLength, isTrendingMotivation, isTrendingTarget, isSubGeneralType,
  );

  if (isTrendingTarget) return getTargetRaftaarFooter(fs);

  if (isSubGeneralType) {
    const groupY = isProduct ? 300 : 295;
    const leftLabelY = isRank_B ? 295 : 298;

    // Trending Motivation
    if (isTrendingMotivation) {
      return {
        showAssociation: true,
        association: {
          x: isRight ? 193 : 240,
          y: isRight ? 296.5 : 280,
          fontSize: fs(isRight ? 7 : 4.5),
          fill: isRight ? "black" : "white",
        },
        mobile: {
          x: isRight ? 195 : 235,
          y: isRight ? 297.8 : 279,
          fontSize: fs(isRight ? 10 : 7.5),
          fill: isRight ? "black" : "white",
        },
        profileGroup: { x: isRight ? 119 : 0, y: isRight ? 291 : groupY },
        profileName: {
          x: isRight ? 15 : -5,
          y: -18,
          fontSize: fs(profileNameSize),
          fill: "white",
        },
        designation: {
          x: isRight ? 15 : -5,
          y: -7.5,
          fontSize: fs(7),
          fill: "white",
        },
      };
    }

    // Other motivational and thank-you templates
    const leftMobileY = isRank_B ? 295 : 297;
    return {
      showAssociation: true,
      association: {
        x: isRight ? 35 : 240,
        y: isRight ? 298 : leftLabelY,
        fontSize: fs(4.5),
        fill: "white",
      },
      mobile: {
        x: isRight ? 30 : 235,
        y: isRight ? 297 : leftMobileY,
        fontSize: fs(7.5),
        fill: "white",
      },
      profileGroup: { x: isRight ? 105 : 0, y: groupY },
      profileName: {
        x: isRight ? 23 : -10,
        y: 0,
        fontSize: fs(profileNameSize),
        fill: "white",
      },
      designation: {
        x: isRight ? 25 : -10,
        y: isRight ? 10.5 : leftDesignationY,
        fontSize: fs(7),
        fill: "white",
      },
    };
  }

  // Meeting templates render their own host and contact section.
  if (isMeeting) return null;

  const rightX = getRightContactX(isProduct, isSubGeneralType2, isRank_B);
  const leftX = isRank_B ? { association: 38, mobile: 36 } : { association: 30, mobile: 28 };
  const contactX = isRight ? rightX : leftX;
  const rankContactY = isRight ? 294 : 295;
  const leftProfileX = isRank_B ? 16.5 : 19.5;
  let profileGroupY = isRight ? 300 : 299;
  if (isProduct) profileGroupY = 300;
  else if (isSubGeneralType2) profileGroupY = 295;
  else if (isRank_B) profileGroupY = isRight ? 295 : 296;

  return {
    showAssociation: true,
    association: {
      x: contactX.association,
      y: isRank_B ? rankContactY : 298,
      fontSize: fs(4.5),
      fill: "white",
    },
    mobile: {
      x: contactX.mobile,
      y: isRank_B ? rankContactY : 297,
      fontSize: fs(7.5),
      fill: "white",
    },
    profileGroup: { x: isRight ? 28 : 50, y: profileGroupY },
    profileName: {
      x: isRight ? 23 : leftProfileX,
      y: 0,
      fontSize: fs(profileNameSize),
      fill: "white",
    },
    designation: {
      x: isRight ? 25 : leftProfileX,
      y: isRight ? 10.5 : leftDesignationY,
      fontSize: fs(6.5),
      fill: "white",
    },
  };
}
