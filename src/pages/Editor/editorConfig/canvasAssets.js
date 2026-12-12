import { useMemo } from "react";
import useResilientCanvasImage from "../../../hooks/useResilientCanvasImage";
import { getProfileReadCandidates } from "../../../utils/profileR2Urls";
import { useEditorImage } from "./useEditorImage.js";
import num0 from "../amount_numberImage/0.png";
import num1 from "../amount_numberImage/1.png";
import num2 from "../amount_numberImage/2.png";
import num3 from "../amount_numberImage/3.png";
import num4 from "../amount_numberImage/4.png";
import num5 from "../amount_numberImage/5.png";
import num6 from "../amount_numberImage/6.png";
import num7 from "../amount_numberImage/7.png";
import num8 from "../amount_numberImage/8.png";
import num9 from "../amount_numberImage/9.png";
import numComma from "../amount_numberImage/coma.png";
import numRupee from "../amount_numberImage/Rupee.png";
import numSlash from "../amount_numberImage/lash.png";

export const AMOUNT_GLYPHS = {
  spacing: 1.5,
  rightInset: 2,
  digitAspect: 0.62,
  symbolAspects: { "₹": 0.78, ",": 0.32, "/-": 0.8 },
  commaHeight: 0.4,
  commaOffsetY: 0.6,
  fallbackFontFamily: "Montserrat",
  fallbackFontStyle: "bold",
  fallbackFontScale: 0.8,
  fallbackColor: "#ffd700",
};

export function useAmountImages(isClosing) {
  const [imgNum0] = useEditorImage(num0);
  const [imgNum1] = useEditorImage(num1);
  const [imgNum2] = useEditorImage(num2);
  const [imgNum3] = useEditorImage(num3);
  const [imgNum4] = useEditorImage(num4);
  const [imgNum5] = useEditorImage(num5);
  const [imgNum6] = useEditorImage(num6);
  const [imgNum7] = useEditorImage(num7);
  const [imgNum8] = useEditorImage(num8);
  const [imgNum9] = useEditorImage(num9);
  const [imgComma] = useEditorImage(numComma);
  const [imgRupee] = useEditorImage(numRupee);

  const [imgSlash] = useEditorImage(numSlash);

  return useMemo(
    () => ({
      0: imgNum0,
      1: imgNum1,
      2: imgNum2,
      3: imgNum3,
      4: imgNum4,
      5: imgNum5,
      6: imgNum6,
      7: imgNum7,
      8: imgNum8,
      9: imgNum9,
      ",": imgComma,
      "₹": isClosing ? null : imgRupee,
      "/-": imgSlash,
    }),
    [
      imgNum0, imgNum1, imgNum2, imgNum3, imgNum4,
      imgNum5, imgNum6, imgNum7, imgNum8, imgNum9,
      imgComma, imgRupee, isClosing, imgSlash,
    ],
  );
}

function useTopUplineImage(url) {
  return useResilientCanvasImage(getProfileReadCandidates(url || ""));
}

// All 15 slots load in a fixed hook order as photos are added or removed.
export function useTopUplineAssets(urls) {
  const slots = [
    useTopUplineImage(urls?.[0]),
    useTopUplineImage(urls?.[1]),
    useTopUplineImage(urls?.[2]),
    useTopUplineImage(urls?.[3]),
    useTopUplineImage(urls?.[4]),
    useTopUplineImage(urls?.[5]),
    useTopUplineImage(urls?.[6]),
    useTopUplineImage(urls?.[7]),
    useTopUplineImage(urls?.[8]),
    useTopUplineImage(urls?.[9]),
    useTopUplineImage(urls?.[10]),
    useTopUplineImage(urls?.[11]),
    useTopUplineImage(urls?.[12]),
    useTopUplineImage(urls?.[13]),
    useTopUplineImage(urls?.[14]),
  ];
  return {
    images: slots.map(([image]) => image),
    loading: slots.some(([, status]) => status === "loading" || status === "retrying"),
  };
}

export function useTopUplineImages(urls) {
  return useTopUplineAssets(urls).images;
}
