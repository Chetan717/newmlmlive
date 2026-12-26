import { normalizeCompanyDesignations } from "../../utils/designFlow";
import { usePosterDetails, PosterHints, DetailsForm } from "./PosterDetails";
import samplePortrait from "../../assets/poster-default-portrait.webp";
import footerCatalog from "../../data/footerframes.json";
import TrendingMotivationArtwork from "./TrendingMotivationArtwork";
import BonanzaPremiumArtwork, { useBonanzaFont } from "./BonanzaPremiumArtwork";
import { premiumLogoBox, premiumUplineSlots } from "./editorConfig/bonanzaPremium.mjs";
import { useSelectedCompany } from "../../Context/SelectedCompanyContext";
import AchievementBArtwork from "./AchievementBArtwork";
import GestureHand from "./components/GestureHand";
import { achievementLayout } from "../../utils/achievementB.mjs";
import { FooterDots, FooterTrack } from "./FooterTrack";

import { CANVAS, CANVAS_VIEW, FLIP_HINTS, IMAGE_CONTROLS } from "./editorConfig/editorSettings.js";
import { DEFAULT_AMOUNT_STYLE } from "./editorConfig/amountStyles.js";
import { FadeBottomFilter, FadeEdgesFilter } from "./editorConfig/imageFilters.js";
import AmountStylePicker from "./editorPanels/AmountStylePicker.jsx";
import ExportProgress from "./editorPanels/ExportProgress.jsx";
import VideoCanvas from "./editorPanels/VideoCanvas.jsx";
import { getArtworkLayout, getUplineBorder, getUplineSlots, originalLogoBox, getHeaderLogoSlots } from "./editorConfig/artworkLayout.js";
import {
  getFooterFrameLayout,
  getFooterPortraitLayout,
  getMeetingLayout,
} from "./editorConfig/meetingAndPortraitLayout.js";
import { FOOTER_SOCIAL, FOOTER_TEXT, getFooterLayout, getTargetRaftaarFooter } from "./editorConfig/footerLayout.js";
import {
  EDITOR_DEFAULTS,
  EDITOR_STORAGE,
  getEditorAmount,
  getEditorSocials,
  getPreviewGraphic,
  getPromoterContact,
  getPromoterDesignation,
  getTopuplineURLs,
  readSelectedTemplate,
  readStoredJson,
} from "./editorConfig/editorPreferences.js";
import { isAppWebView } from "../../services/membershipMode.mjs";
import MembershipPrompt from "../Subscription/MembershipPrompt";
import React, {
  useState,
  useEffect,
  useLayoutEffect,
  useRef,
  useCallback,
  useMemo,
} from "react";
import { useNavigate } from "react-router";
import { payments } from "../../services/paymentService";
import { canExportPoster } from "../Subscription/planState.mjs";
import { getUser } from "../../utils/authStorage";
import { Stage, Layer, Text, Image, Transformer, Group, Circle } from "react-konva";
import Konva from "konva";
Konva.hitOnDragEnabled = true;
import { getTemplateBadgeSources, useEditorImage } from "./editorConfig/useEditorImage.js";
import useTemplateCanvasImage from "../../hooks/useTemplateCanvasImage";
import ListOfTemplates from "./components/ListOfTemplates";
import CompanyLogoCanvas from "./components/CompanyLogoCanvas";
import AiRetouchModal from "./AiRetouchModal";
import CaptionModal from "../../components/CaptionModal";
import {
  getTemplateSettings,
  resolveTemplateSelection,
  getProfilePhotoAttrs,
  getRankPhotoAttrs,
  getRankBadgeHeight,
  getStickerAttrs,
} from "./editorConfig/templateLayout.js";
export { GENERAL_SELECT_TYPES, GENERAL_SELECT_TYPES2 } from "./editorConfig/templateLayout.js";
import facebook from "./sociallogo/facebook.png";
import featurec from "./sociallogo/featurecoming.webp";
import instagram from "./sociallogo/insta.png";
import youtube from "./sociallogo/youtube.png";
import x from "./sociallogo/x.png";
import Loc from "./sociallogo/loc.png";
import zoom from "./sociallogo/zoom.png";
import meet from "./sociallogo/meet.png";
import MusicPicker from "./editorPanels/MusicPicker.jsx";
import { getCompanyLogoUrl, getLocalLogo } from "@/utils/getCompanyLogo";
import spdoneimg from "./closinglogo/Sp.webp";
import {
  collection,
  query,
  where,
  getDocs,
  orderBy,
  limit,
  startAfter,
} from "firebase/firestore";
import { db } from "@firebase-config";
import { validateUploadFile } from "../../lib/fileValidation";
import GoldenAmountImages from "./editorPanels/GoldenAmountImages.jsx";
import { useAmountImages, useTopUplineAssets } from "./editorConfig/canvasAssets.js";
import { COLLECTIONS } from "../../collections";
import { celebrateDownload } from "../../utils/downloadCelebration";
import { recordImageDownload } from "../../services/userActivityService";
import {
  DAILY_DOWNLOAD_LIMIT,
  reserveDailyDownload,
  releaseDailyDownload,
} from "../../services/downloadLimitService";
import { getAchieverDisplayName } from "./utils/canvasDataUtils";
import {
  IMAGE_EXPORT,
  VIDEO_EXPORT,
  MUSIC_EXPORT,
  MUSIC_LIBRARY,
  DOWNLOAD_TIMING,
  getMusicEncodingArgs,
} from "./editorConfig/mediaExport.js";
import { getImageExportPixelRatio } from "./exportUtils";
import useResilientCanvasImage, {
  normalizeImageSources,
} from "../../hooks/useResilientCanvasImage";
import { getProfileReadCandidates } from "../../utils/profileR2Urls";
import FlipTapHint from "./components/FlipTapHint";
import { getFlipHintPosition } from "./utils/flipHintGeometry";
import { getTopUplineHeadCrop } from "./utils/topUplineCrop";
import { getBottomFeatheredProfilePhoto } from "./utils/profilePhotoFeather";

const fs = (n) => n;

import { REEL_HEIGHT, REEL_RATIO, rankBFooters, rankBBoxes, rankBUplines, captureRankBOverlay, rewindRankBVideo } from "./rankB";
import { RankBArtwork, readRankBFooter, Portrait } from "./components/RankBArtwork";
import { RankBHints } from "./components/RankBControls";
import { useRankBSlides, RankBDownload } from "./components/RankBSlides";
const { width: STAGE_WIDTH } = CANVAS;

const isIOS = () =>
  /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

const EXPORT_PIXEL_RATIO = isIOS() ? IMAGE_EXPORT.pixelRatio.ios : IMAGE_EXPORT.pixelRatio.other;
const VIDEO_PIXEL_RATIO = isIOS() ? VIDEO_EXPORT.pixelRatio.ios : VIDEO_EXPORT.pixelRatio.other;

const sortMusicTracks = (tracks) =>
  [...tracks].sort((a, b) =>
    String(a.Name_Music || "").localeCompare(
      String(b.Name_Music || ""),
      undefined,
      {
        sensitivity: "base",
      },
    ),
  );

function SlowLoadingHint({ delay = 3500, message }) {
  const [show, setShow] = React.useState(false);
  React.useEffect(() => {
    setShow(false);
    const id = setTimeout(() => setShow(true), delay);
    return () => clearTimeout(id);
  }, [delay]);
  if (!show) return null;
  return (
    <p
      style={{
        color: "rgba(255,255,255,0.85)",
        fontSize: 11,
        fontWeight: 500,
        textAlign: "center",
        maxWidth: 220,
        lineHeight: 1.4,
        marginTop: 2,
      }}
    >
      {message}
    </p>
  );
}

function LoadingDots() {
  const [dots, setDots] = React.useState("");
  React.useEffect(() => {
    const id = setInterval(
      () => setDots((d) => (d.length >= 3 ? "" : d + ".")),
      450,
    );
    return () => clearInterval(id);
  }, []);
  return (
    <span style={{ display: "inline-block", width: 18, textAlign: "left" }}>
      {dots}
    </span>
  );
}

function Toast({ message, type }) {
  const colors = { error: "#ef4444", success: "#22c55e", info: "#6366f1" };
  return (
    <div
      style={{
        position: "fixed",
        bottom: 20,
        left: "50%",
        transform: "translateX(-50%)",
        background: colors[type] || colors.info,
        color: "#fff",
        padding: "10px 20px",
        borderRadius: 30,
        fontWeight: 600,
        fontSize: 13,
        zIndex: 2000,
        boxShadow: "0 4px 16px rgba(0,0,0,0.2)",
        whiteSpace: "nowrap",
      }}
    >
      {message}
    </div>
  );
}

const getAudioDuration = (fileOrUrl) =>
  new Promise((resolve, reject) => {
    const isUrl = typeof fileOrUrl === "string";
    const url = isUrl ? fileOrUrl : URL.createObjectURL(fileOrUrl);
    const cleanup = () => {
      if (!isUrl) URL.revokeObjectURL(url);
    };
    const audio = new Audio();
    audio.preload = "metadata";
    audio.onloadedmetadata = () => {
      cleanup();
      resolve(isFinite(audio.duration) ? audio.duration : null);
    };
    audio.onerror = () => {
      cleanup();
      reject(new Error("Could not read audio metadata."));
    };
    audio.src = url;
  });

function useAnimatedProgress(target) {
  const [displayed, setDisplayed] = React.useState(0);
  React.useEffect(() => {
    let raf;
    const step = () => {
      setDisplayed((prev) => {
        const diff = target - prev;
        if (Math.abs(diff) < 0.5) return target;
        raf = requestAnimationFrame(step);
        return prev + diff * 0.12;
      });
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target]);
  return Math.round(displayed);
}

function GeneralEditPage({
  selectedTopFrame,
  setIsOpenFtr = () => { },
  setIsOpen = () => { },
  selectedFooterFrame,
  footerFrames = [],
  onSelectFooter,
  middaleImage,
  setmiddaleImage = () => { },
  previewOnly = false,
  previewFormData = null,
  previewSelectedGraphic = null,
  previewAchievementForm = undefined,
  previewIncomeFormData = undefined,
  previewMeetingData = undefined,
  previewSize = null,
}) {
  const navigate = useNavigate();
  const stageRef = useRef(null);
  const suppressFooterTap = useRef(0);
  const [swipeLearned, setSwipeLearned] = useState(false);
  const [rankGuideDone, setRankGuideDone] = useState(false);
  const videoElRef = useRef(null);
  const profileImageRef = useRef(null);
  const rankImageRef = useRef(null);
  const stickerImageRef = useRef(null);
  const transformerRef = useRef(null);
  const stageContainerRef = useRef(null);
  const bgFirstLoadDoneRef = useRef(false);
  const toastTimerRef = useRef(null);
  const [stageScale, setStageScale] = useState(1);

  useLayoutEffect(() => {
    const el = stageContainerRef.current;
    if (!el) return;
    const update = () => {
      const w = el.getBoundingClientRect().width;
      if (w > 0) setStageScale(w / STAGE_WIDTH);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const [mlmProfile, setMlmProfile] = useState(() =>
    readStoredJson("session", EDITOR_STORAGE.session.profile),
  );
  const [selected, setSelected] = useState(() =>
    previewOnly ? getPreviewGraphic(previewSelectedGraphic) : null,
  );

  useEffect(() => {
    if (!previewOnly) return;
    const nextGraphic = getPreviewGraphic(previewSelectedGraphic);
    if (nextGraphic) setSelected(nextGraphic);
  }, [previewOnly, previewSelectedGraphic]);

  // Editor-only guidance: hints are DOM overlays, never Konva/export content.
  const [flipHintPositions, setFlipHintPositions] = useState({
    profile: null,
    rank: null,
  });
  const [dismissedFlipHints, setDismissedFlipHints] = useState({
    profile: false,
    rank: false,
  });

  const [isImageSelected, setIsImageSelected] = useState(false);
  const [selectedImageType, setSelectedImageType] = useState(null);
  const [, setToolbarPos] = useState({ x: 0, y: 0, width: 0 });

  const selectedForExport = useRef(null);
  useLayoutEffect(() => {
    selectedForExport.current = selected;
    return () => { selectedForExport.current = null; };
  }, [selected]);
  const [userData, setUserData] = useState(null);
  const [subLoading, setSubLoading] = useState(false);
  const [exportLoading, setExportLoading] = useState(false);
  const [toast, setToast] = useState(null);
  const [exportedUri, setExportedUri] = useState(null);
  const [showSocial, setShowSocial] = useState(EDITOR_DEFAULTS.showSocial);
  const [footerImgFlip, setFooterImgFlip] = useState(false);
  const [showTopupline] = useState(
    () => localStorage.getItem(EDITOR_STORAGE.local.showTopupline) ?? EDITOR_DEFAULTS.showTopupline,
  );
  const [showLogo] = useState(
    () => localStorage.getItem(EDITOR_STORAGE.local.showLogo) ?? EDITOR_DEFAULTS.showLogo,
  );
  const [showMobile] = useState(
    () => localStorage.getItem(EDITOR_STORAGE.local.showMobile) ?? EDITOR_DEFAULTS.showMobile,
  );

  const [selectedMusic, setSelectedMusic] = useState(null);
  const [musicExporting, setMusicExporting] = useState(false);
  const [videoExporting, setVideoExporting] = useState(false);
  const [musicModalOpen, setMusicModalOpen] = useState(false);
  const [captionModalOpen, setCaptionModalOpen] = useState(false);
  const [checkingPoster, setCheckingPoster] = useState(false);
  const [membershipOpen, setMembershipOpen] = useState(false);
  const [videoPlaying, setVideoPlaying] = useState(false);
  const [presetLoadingUrl, setPresetLoadingUrl] = useState(null);
  const [deviceLoading, setDeviceLoading] = useState(false);
  const [audioUploadProgress, setAudioUploadProgress] = useState(0);
  const [firestoreAudios, setFirestoreAudios] = useState([]);
  const [audioLoading, setAudioLoading] = useState(false);
  const [audioHasMore, setAudioHasMore] = useState(true);
  const [audioLastDoc, setAudioLastDoc] = useState(null);
  const [audioSearch, setAudioSearch] = useState("");
  const [audioCategory, setAudioCategory] = useState("all");
  const [playingAudioUrl, setPlayingAudioUrl] = useState(null);
  const [playingAudioId, setPlayingAudioId] = useState(null);
  const audioPlayerRef = useRef(null);
  const audioListRef = useRef(null);
  const [activeTabFromList, setActiveTabFromList] = useState("image");
  const [progressTarget, setProgressTarget] = useState(0);
  const [progressLabel, setProgressLabel] = useState("");
  const [progressLogs, setProgressLogs] = useState([]);
  const musicInputRef = useRef(null);
  const ffmpegRef = useRef(null);
  const exportInProgressRef = useRef(false);
  const displayProgress = useAnimatedProgress(progressTarget);

const showToast = useCallback((message, type = "info", duration = 3000) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ message, type });
    toastTimerRef.current = setTimeout(() => setToast(null), duration);
  }, []);

  useEffect(() => {
    setShowSocial(EDITOR_DEFAULTS.showSocial);
  }, []);

  const isRight = selected?.position === "right";
  const [selectedTile] = useState(readSelectedTemplate);
  const selll = resolveTemplateSelection(selectedTile, selected);

  const template = getTemplateSettings(selll);
  const {
    Template_Type,
    isSubGeneralType,
    isSubGeneralType2,
    isBonanza,
    isThankyouRank,
    isTraining,
    isWelcomeClosing,
    isAchievement,
    isWelcome,
    isClosing,
    isIncome,
    isMeeting,
    isRank_B,
    isRank,
  } = template;
  const premium = Template_Type === "Bonanza_Premium";
  // All large profile cutouts share one layout on first paint and on tap.
  const fixedProfile = isSubGeneralType && !template.isTrendingMotivation;
  const posterFont = useBonanzaFont(premium || isRank_B);
  const isReel = isRank_B && selected?.rankBFormat === "reel";
  const STAGE_HEIGHT = isReel ? REEL_HEIGHT : CANVAS.height;
  const { selectedCompany } = useSelectedCompany();
  const matchingCompany = mlmProfile?.companyId && selectedCompany?.id === mlmProfile.companyId
    ? selectedCompany : null;
  const company = String(mlmProfile?.companyName || matchingCompany?.companyName || matchingCompany?.name || "").trim();
  const stripUrl = isRank_B && !isReel ? selected?.mute_footer?.trim?.() || "" : "";
  const [strip, stripStatus, retryStrip] = useTemplateCanvasImage(stripUrl);
  const stripBroken = !!stripUrl && stripStatus==="failed";
  const modes = isRank_B && !stripBroken
    ? rankBFooters(selected).filter(mode=>mode!=="company" || !!company)
    : ["original"];
  const [choice, choose] = useState(0);
  const footerKey = isRank_B ? JSON.stringify([selected?.rankBKey, selected?.id, selected?.url,
    selected?.backgroundVideoUrl, stripUrl, isReel, isRight, !!company]) : "";
  const footerMode = modes[choice] || "original";
  const companyOnly = footerMode === "company";

  const changeFooter = (index,manual) => {
    if (exportInProgressRef.current || captionModalOpen) return;
    if(manual) setSwipeLearned(true);
    choose(index);
  };
  useLayoutEffect(() => {
    if (isRank_B) {
      choose(0);
      setSwipeLearned(false);
      setFooterImgFlip(false);
      setDismissedFlipHints({profile:false,rank:false});
    }
  }, [footerKey, isRank_B, stripBroken]);
  useLayoutEffect(()=>{
    if(isRank_B)setCaptionModalOpen(false);
  },[footerKey,isRank_B]);
  const realPhoto = middaleImage || mlmProfile?.profileImageURLs?.find(Boolean) || "";
  const details = usePosterDetails({
    tile: selectedTile, profile: mlmProfile, selected, profileImage: realPhoto, showMobile: showMobile === "yes",
    disabled: previewOnly || exportLoading || musicExporting || videoExporting || checkingPoster ||
      captionModalOpen || musicModalOpen || membershipOpen,
  });
  const editing = Boolean(details.sheet);
  const data = details.data;
  const mlmForm = previewOnly && previewFormData ? previewFormData : data.form;
  const incomeFormData = previewOnly ? previewIncomeFormData : data.income;
  const achievementForm = previewOnly ? previewAchievementForm : data.achievement;
  const meeting = previewOnly ? previewMeetingData : data.meeting;
  const meetingData = isMeeting ? {
    ...meeting,
    chiefName: meeting?.chiefName || "Add Your Name",
    chiefDesignation: meeting?.chiefDesignation || "Add Your Designation",
    teamName: meeting?.teamName || "Add Your Team Name",
    date: meeting?.date || "Add Your Date",
    time: meeting?.time || "Add Your Time",
    hostName: meeting?.hostName || mlmProfile?.fullName || "",
    meetingMode: meeting?.meetingMode || "online",
    platformType: meeting?.platformType || "zoom",
    meetingId: meeting?.meetingId || "Add Your Meeting ID",
    meetingPassword: meeting?.meetingPassword || "Add Your Password",
    address1: meeting?.address1 || "Add Your Address",
    address2: meeting?.address2 || "Add Your Location",
    platformInput: meeting?.platformInput || "Add Your Link",
  } : null;

  const rankBadgeSize = Template_Type === "Rank_Promotion" ? selected?.badgeSize : "small";
  const rankBadgeHeight = getRankBadgeHeight(template, rankBadgeSize);

  const [profileAttrs, setProfileAttrs] = useState(() => getProfilePhotoAttrs(isRight, "active"));
  const rankInitialAttrs = useMemo(
    () => getRankPhotoAttrs(template, isRight),
    [isRight, Template_Type, selll?.Subtype],
  );
  const [rankAttrs, setRankAttrs] = useState(() => rankInitialAttrs);

  const stickerInitialAttrs = useMemo(
    () => getStickerAttrs(template, isRight, rankBadgeHeight, rankBadgeSize),
    [isRight, Template_Type, rankBadgeHeight],
  );
  const [stickerAttrs, setStickerAttrs] = useState(() => stickerInitialAttrs);

  useLayoutEffect(() => {
    setProfileAttrs(getProfilePhotoAttrs(isRight, "active"));
    setRankAttrs(rankInitialAttrs);
  }, [isRight, Template_Type, rankInitialAttrs, selected?.id, selected?.url, selected?.backgroundVideoUrl, selected?.videoUrl]);

  useEffect(() => {
    setStickerAttrs(stickerInitialAttrs);
  }, [stickerInitialAttrs]);

  const justDraggedRef = useRef(false);
  const pinchRef = useRef({ dist: 0, active: false });

  const getAttrsByType = (type) =>
    type === "profile"
      ? profileAttrs
      : type === "rank"
        ? rankAttrs
        : stickerAttrs;

  const setAttrsByType = (type, updater) => {
    if (type === "profile") setProfileAttrs(updater);
    else if (type === "rank") setRankAttrs(updater);
    else if (type === "sticker") setStickerAttrs(updater);
  };

  const flipImageInPlace = (type) => {
    const prev = getAttrsByType(type);
    if (!prev) return;
    const W = prev.width;
    const left =
      prev.scaleX === -1 ? prev.x + prev.offsetX - W : prev.x - prev.offsetX;
    const newScaleX = prev.scaleX === -1 ? 1 : -1;
    const next = {
      ...prev,
      scaleX: newScaleX,
      offsetX: newScaleX === -1 ? W : 0,
      x: left,
    };
    setAttrsByType(type, next);
    const nodeMap = {
      profile: profileImageRef.current,
      rank: rankImageRef.current,
      sticker: stickerImageRef.current,
    };
    const node = nodeMap[type];
    if (node) {
      node.scaleX(next.scaleX);
      node.offsetX(next.offsetX);
      node.x(next.x);
      node.getLayer()?.batchDraw();
      transformerRef.current?.forceUpdate();
    }
  };

  const handleImageClick = (type) => (e) => {
    if (previewOnly || (type === "rank" ? !hasRankPhoto : !hasProfilePhoto)) return;
    e.cancelBubble = true;
    setIsImageSelected(true);
    setSelectedImageType(type);
    if (justDraggedRef.current) return;
    if (type === "profile" || type === "rank") {
      setDismissedFlipHints((previous) => ({ ...previous, [type]: true }));
    }
    flipImageInPlace(type);
  };

  const handleTransformEnd = (type) => (e) => {
    const node = e.target;
    const s = node.scaleX();
    const sy = node.scaleY();
    const ox = node.offsetX();
    const oy = node.offsetY();
    const w0 = node.width();
    const h0 = node.height();
    const px = node.x();
    const py = node.y();
    const newWidth = Math.max(IMAGE_CONTROLS.minTransformSize, w0 * Math.abs(s));
    const newHeight = Math.max(IMAGE_CONTROLS.minTransformSize, h0 * Math.abs(sy));
    const left = Math.min(px + s * (0 - ox), px + s * (w0 - ox));
    const top = Math.min(py + sy * (0 - oy), py + sy * (h0 - oy));
    const currentScaleX = s < 0 ? -1 : 1;
    const currentScaleY = sy < 0 ? -1 : 1;
    const newOffsetX = currentScaleX === -1 ? newWidth : 0;
    const newOffsetY = currentScaleY === -1 ? newHeight : 0;
    node.scaleX(currentScaleX);
    node.scaleY(currentScaleY);
    node.width(newWidth);
    node.height(newHeight);
    node.offsetX(newOffsetX);
    node.offsetY(newOffsetY);
    node.x(left);
    node.y(top);
    node.getLayer()?.batchDraw();
    transformerRef.current?.forceUpdate();
    const update = (prev) => ({
      ...prev,
      x: left,
      y: top,
      width: newWidth,
      height: newHeight,
      scaleX: currentScaleX,
      offsetX: newOffsetX,
      scaleY: currentScaleY,
      offsetY: newOffsetY,
    });
    if (type === "profile") setProfileAttrs(update);
    else if (type === "rank") setRankAttrs(update);
    else if (type === "sticker") setStickerAttrs(update);
  };

  const handleDragEnd = (type) => (e) => {
    const node = e.target;
    applyDragClamp(node, type);
    justDraggedRef.current = true;
    setTimeout(() => {
      justDraggedRef.current = false;
    }, 0);
    setIsImageSelected(true);
    setSelectedImageType(type);
    if (type === "profile")
      setProfileAttrs((prev) => ({ ...prev, x: node.x(), y: node.y() }));
    else if (type === "rank")
      setRankAttrs((prev) => ({ ...prev, x: node.x(), y: node.y() }));
    else if (type === "sticker")
      setStickerAttrs((prev) => ({ ...prev, x: node.x(), y: node.y() }));
  };

  const boundBoxFunc = (oldBox, newBox) => {
    const w = Math.abs(newBox.width);
    const h = Math.abs(newBox.height);
    if (w < IMAGE_CONTROLS.minBoundingBox || h < IMAGE_CONTROLS.minBoundingBox) return oldBox;
    const left = Math.min(newBox.x, newBox.x + newBox.width);
    const top = Math.min(newBox.y, newBox.y + newBox.height);
    if (left < 0 || top < 0 || left + w > STAGE_WIDTH || top + h > STAGE_HEIGHT)
      return oldBox;
    return newBox;
  };

  const MOVE_RANGE = IMAGE_CONTROLS.dragRange;
  const homePos = {
    profile: getProfilePhotoAttrs(isRight, "active"),
    rank: { x: rankInitialAttrs.x, y: rankInitialAttrs.y },
    sticker: { x: stickerInitialAttrs.x, y: stickerInitialAttrs.y },
  };

  const applyDragClamp = (node, type) => {
    const home = homePos[type];
    if (!node || !home) return;
    const box = node.getClientRect({
      relativeTo: node.getLayer(),
      skipStroke: true,
      skipShadow: true,
    });
    let dx = 0;
    let dy = 0;
    if (box.x < home.x - MOVE_RANGE) dx = home.x - MOVE_RANGE - box.x;
    else if (box.x > home.x + MOVE_RANGE) dx = home.x + MOVE_RANGE - box.x;
    if (box.y < home.y - MOVE_RANGE) dy = home.y - MOVE_RANGE - box.y;
    else if (box.y > home.y + MOVE_RANGE) dy = home.y + MOVE_RANGE - box.y;
    if (dx !== 0) node.x(node.x() + dx);
    if (dy !== 0) node.y(node.y() + dy);
  };
  const makeDragMove = (type) => (e) => applyDragClamp(e.target, type);

  const MIN_IMG_SIZE = IMAGE_CONTROLS.minPinchSize;
  const endPinch = () => {
    pinchRef.current.dist = 0;
    if (!pinchRef.current.active) return;
    pinchRef.current.active = false;
    setTimeout(() => {
      justDraggedRef.current = false;
    }, IMAGE_CONTROLS.pinchReleaseDelayMs);
  };
  const makePinchMove = (type) => (e) => {
    const touches = e.evt.touches;
    if (!touches || touches.length < 2) return;
    e.evt.preventDefault();
    e.cancelBubble = true;
    const node = e.target;
    node.stopDrag();
    pinchRef.current.active = true;
    justDraggedRef.current = true;
    const [t1, t2] = [touches[0], touches[1]];
    const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
    const last = pinchRef.current.dist;
    pinchRef.current.dist = dist;
    if (!last) return;
    const baseW = node.width();
    const baseH = node.height();
    const left = node.x();
    const top = node.y();
    const sx = node.scaleX() < 0 ? -1 : 1;
    const sy = node.scaleY() < 0 ? -1 : 1;
    let factor = dist / last;
    factor = Math.min(
      factor,
      (STAGE_WIDTH - left) / baseW,
      (STAGE_HEIGHT - top) / baseH,
    );
    factor = Math.max(factor, MIN_IMG_SIZE / baseW, MIN_IMG_SIZE / baseH);
    const newW = baseW * factor;
    const newH = baseH * factor;
    node.width(newW);
    node.height(newH);
    node.offsetX(sx === -1 ? newW : 0);
    node.offsetY(sy === -1 ? newH : 0);
    node.getLayer()?.batchDraw();
    transformerRef.current?.forceUpdate();
    setAttrsByType(type, (prev) => ({
      ...prev,
      width: newW,
      height: newH,
      offsetX: sx === -1 ? newW : 0,
      offsetY: sy === -1 ? newH : 0,
    }));
  };
  const handlePinchEnd = (e) => {
    if (!e.evt.touches || e.evt.touches.length < 2) endPinch();
  };
  const handleTouchCancel = () => endPinch();

  useEffect(() => {
    const profileData = sessionStorage.getItem(EDITOR_STORAGE.session.profile);
    if (profileData) {
      const parsed = JSON.parse(profileData);
      setMlmProfile(parsed);
      if (!middaleImage) setmiddaleImage(parsed?.profileImageURLs?.[0] || null);
    }
  }, [middaleImage, previewFormData, setmiddaleImage]);

  const fetchDownloadUser = useCallback(async () => {
    try {
      setSubLoading(true);
      const user = getUser();
      if (!user) return;
      const mobileNo = user?.mobileNo;
      if (!mobileNo) return;
      const userQuery = query(
        collection(db, COLLECTIONS.USERS),
        where("mobileNo", "==", mobileNo),
      );
      const userResult = await getDocs(userQuery);
      if (!userResult.empty) {
        const userDocument = userResult.docs[0];
        setUserData({
          ...userDocument.data(),
          id: userDocument.id,
          _documentId: userDocument.id,
        });
      }
    } catch (err) {
    } finally {
      setSubLoading(false);
    }
  }, []);

  useEffect(() => {
    if (previewOnly) return;
    fetchDownloadUser();
  }, [fetchDownloadUser, previewOnly]);

  const getSelectedImageRef = () => {
    if (selectedImageType === "profile") return profileImageRef.current;
    if (selectedImageType === "rank") return rankImageRef.current;
    if (selectedImageType === "sticker") return stickerImageRef.current;
    return null;
  };

  const getSelectedImageAttrs = () => {
    if (selectedImageType === "profile") return profileAttrs;
    if (selectedImageType === "rank") return rankAttrs;
    if (selectedImageType === "sticker") return stickerAttrs;
    return null;
  };

  useEffect(() => {
    if (!transformerRef.current) return;
    if (isImageSelected) {
      const node = getSelectedImageRef();
      transformerRef.current.nodes(node ? [node] : []);
      updateToolbarPos();
    } else {
      transformerRef.current.nodes([]);
    }
    transformerRef.current.getLayer()?.batchDraw();
  }, [isImageSelected, selectedImageType]);

  const updateToolbarPos = () => {
    const attrs = getSelectedImageAttrs();
    if (!attrs) return;
    const { x, y, width } = attrs;
    setToolbarPos({ x, y, width });
  };

  useEffect(() => {
    if (isImageSelected) updateToolbarPos();
  }, [
    profileAttrs,
    rankAttrs,
    stickerAttrs,
    isImageSelected,
    selectedImageType,
  ]);

  const { socialText, availableSocials } = getEditorSocials(mlmProfile);

  const topuplineURLs = getTopuplineURLs(showTopupline, mlmForm, mlmProfile);

  const logoCompanyId = mlmProfile?.companyId || mlmProfile?.company_id || selectedCompany?.id;
  const headerLogos = showLogo === "no" ? [] : getHeaderLogoSlots({
    catalog: getLocalLogo(logoCompanyId),
    profile: mlmProfile?.logoURLs,
    company: logoCompanyId === selectedCompany?.id ? selectedCompany : null,
  }, getCompanyLogoUrl);

  const { profileName, profileMobile } = details.personal
    ? {profileName: data.contact.name || "Add Your Name", profileMobile: data.contact.mobile || ""}
    : getPromoterContact(mlmForm, mlmProfile);
  const designation = details.personal ? data.contact.role || "Add Your Designation"
    : getPromoterDesignation(false, null, mlmForm, mlmProfile);
  const contactNumber = profileMobile ? `+91${profileMobile}` : "Add Your Mobile";

  const AchiveName = achievementForm?.name || "Add Your Achievement";
  const AchivePrice = achievementForm?.price || "";
  const incomePrice = incomeFormData?.amount || "";
  const incomeDay = incomeFormData?.noOfDay || "Add Your Days";
  const incomeType = incomeFormData?.typeOfIncome || "";

  const [bgImage, bgStatus, retryBackground] = useTemplateCanvasImage(
    selected?.url || "",
  );
  if (bgStatus === "loaded" || bgImage) bgFirstLoadDoneRef.current = true;
  const selectedVideoUrl =
    selected?.backgroundVideoUrl || selected?.videoUrl || null;
  const isVideoUnavailable =
    !previewOnly && activeTabFromList === "video" && !selectedVideoUrl;

  useEffect(() => {
    setVideoPlaying(!!selectedVideoUrl);
  }, [selectedVideoUrl]);
  const badgeSources = getTemplateBadgeSources(selected, mlmForm, isAchievement);
  const awardTemplateId = selected?._template?.id || selll.id;
  const savedAward = mlmForm?.award;
  const sameAwardTemplate = awardTemplateId === mlmForm?.awardTemplateId;
  const award = template.isAchievementB && sameAwardTemplate && savedAward;
  const [awardTitle, titleStatus, retryTitle] = useTemplateCanvasImage(award?.nameDesignUrl || "");
  const [awardPrize, prizeStatus, retryPrize] = useTemplateCanvasImage(award?.achievementDesignUrl || "");
  const [awardSticker, stickerStatus, retrySticker] = useTemplateCanvasImage(template.isAchievementB ? selected?.nameImageUrl || "" : "");
  const premiumFooterUrl = premium ? (isRight ? selected?.footerPhoneRight : selected?.footerPhoneLeft) || "" : "";
  const premiumPlateUrl = premium ? selected?.bannerId || "" : "";
  const [premiumFooter, premiumFooterStatus, retryPremiumFooter] = useTemplateCanvasImage(premiumFooterUrl);
  const [premiumPlate, premiumPlateStatus, retryPremiumPlate] = useTemplateCanvasImage(premiumPlateUrl);
  const motivationBadgeUrl = template.isTrendingMotivation ? selected?.bannerId || "" : "";
  const [motivationBadge, motivationBadgeStatus, retryMotivationBadge] = useTemplateCanvasImage(motivationBadgeUrl);
  const [Sticker, incomeStatus] = useEditorImage(premium || template.isAchievementB || template.isTrendingMotivation ? "" : badgeSources.sticker);
  const [AchiveFrame] = useEditorImage(template.isAchievementB ? "" : badgeSources.frame);
  const [imgBonanza, daysStatus] = useEditorImage(badgeSources.bonanza);
  const [imgBonanzafamily, familyStatus] = useEditorImage(badgeSources.family);

  const [imgTraining] = useEditorImage(selll?.ShowCaseForm || "");
  const [imgMeeting] = useEditorImage(selected?.meeting_badge_image || "");
  // A complete profile can download without opening the designation picker.
  const thankYouBadgeUrl = isThankyouRank
    ? data.contact.rankImage || normalizeCompanyDesignations(matchingCompany)
        .find(row => row.name === data.contact.role)?.image || ""
    : "";
  const [tankyoubadge] = useEditorImage(thankYouBadgeUrl);
  const [rankbadge, rankStatus] = useEditorImage(selected?.rankNameImageUrl || "");
  const [tripbadge, tripStatus] = useEditorImage(selected?.trip_batch_image || "");
  const [trip_detail_image, tripTextStatus] = useEditorImage(!isRank_B || selected?.trip_batch_image ? selected?.trip_detail_image || "" : "");
  const [spdone] = useEditorImage(spdoneimg);
  const digitImageMap = useAmountImages(isClosing);

  const allowFooterFrame = !isRank_B && template.showImageFooter;
  const footerUrl = !allowFooterFrame ? "" : selectedFooterFrame?.value || (
    footerCatalog.find(group => group.Active && group.GraphicsType === "Footers")?.GraphicsLinks?.[0]?.value) || "";
  const [Imagefooter, footerStatus, retryFooter] = useTemplateCanvasImage(footerUrl);
  // Logos need the same fresh CORS fetch / same-origin fallback as other CDN canvas assets.
  const [Imagel2, primaryStatus] = useTemplateCanvasImage(headerLogos[0]?.url || "");
  const [Imagel3, secondaryStatus] = useTemplateCanvasImage(headerLogos[1]?.url || "");

  const [Imagef1] = useEditorImage(achievementForm?.features?.[0] || "");
  const [Imagef2] = useEditorImage(achievementForm?.features?.[1] || "");
  const [Imagef3] = useEditorImage(achievementForm?.features?.[2] || "");

  const [MainAchieveImage] = useEditorImage(achievementForm?.mainImage || "");
  const [MainIncomeProof] = useEditorImage(incomeFormData?.proofImage || "");
  // No image request for the default white circle. The existing frame picker
  // can override it only on designs that already offered frame selection.
  const [customFrame, frameStatus] = useTemplateCanvasImage(
    premium || !topuplineURLs.length ? "" : selectedTopFrame?.value || "",
  );
  const { images: topUplineImages, loading: uplinesLoading } = useTopUplineAssets(topuplineURLs);

  const [ImageChief] = useEditorImage(isMeeting ? meetingData?.chiefImage || samplePortrait : "");
  const profileImageSources = useMemo(
    () =>
      normalizeImageSources(
        [
          // Meeting host data always belongs to the logged-in MLM profile.
          // For other form types, prefer the selected promoter photo when valid.
          !isMeeting && !template.isTrendingMotivation && mlmForm?.promoter?.name
            ? mlmForm?.promoter?.image
            : null,
          details.personal ? data.contact.image : null,
          middaleImage,
          details.personal && !realPhoto && !data.contact.image ? samplePortrait : null,
          ...(Array.isArray(mlmProfile?.profileImageURLs)
            ? mlmProfile.profileImageURLs
            : []),
        ].flatMap((source) => getProfileReadCandidates(source)),
      ),
    [
      isMeeting,
      template.isTrendingMotivation,
      middaleImage, details.personal, data.contact.image, realPhoto,
      mlmForm?.promoter?.image,
      mlmForm?.promoter?.name,
      mlmProfile?.profileImageURLs,
    ],
  );
  const [ImageProfile, profileStatus] = useResilientCanvasImage(profileImageSources);
  const renderedProfileImage = useMemo(
    () => getBottomFeatheredProfilePhoto(ImageProfile, Template_Type),
    [ImageProfile, Template_Type],
  );

  useEffect(() => {
    if (!ImageProfile) return undefined;

    const frameId = window.requestAnimationFrame(() => {
      profileImageRef.current?.getLayer()?.batchDraw();
    });
    return () => window.cancelAnimationFrame(frameId);
  }, [ImageProfile, footerImgFlip, isMeeting, isRight, isSubGeneralType]);

  const [amountPatternId, setAmountPatternId] = useState(DEFAULT_AMOUNT_STYLE);
  const [isAmountModalOpen, setIsAmountModalOpen] = useState(false);
  const rankSrc = !details.personal && !isMeeting && !isAchievement
    ? mlmForm?.achiever?.image || samplePortrait : "";
  const [ImageRank, rankImageStatus] = useEditorImage(rankSrc);
  // Fit the guide photo to different aspect ratios without stretching it.
  const guideImage = isMeeting ? (!meeting?.chiefImage && ImageChief)
    : (!mlmForm?.achiever?.image && ImageRank);
  const guideCrop = useMemo(() => {
    if (!guideImage) return undefined;
    const width = Math.min(guideImage.width, guideImage.height * rankAttrs.width / rankAttrs.height);
    const height = width * rankAttrs.height / rankAttrs.width;
    const x = Math.min(guideImage.width - width, Math.max(0, (guideImage.width - width) / 2));
    return {x, y:0, width, height};
  },[guideImage,rankAttrs.width,rankAttrs.height]);

  // Flip each real portrait independently of the other required fields.
  const rankPhoto = isMeeting ? meeting?.chiefImage : mlmForm?.achiever?.image;
  const profilePhoto = (!isMeeting && mlmForm?.promoter?.image) || (details.personal && data.contact.image) || realPhoto;
  const hasRankPhoto = !!(rankPhoto && (isMeeting ? ImageChief : ImageRank));
  const hasProfilePhoto = !!(profilePhoto && ImageProfile);
  useEffect(() => {
    if (rankPhoto) setDismissedFlipHints(prev => prev.rank ? {...prev,rank:false} : prev);
  }, [rankPhoto]);
  useEffect(() => {
    if (profilePhoto) setDismissedFlipHints(prev => prev.profile ? {...prev,profile:false} : prev);
  }, [profilePhoto]);

  // Re-cache rank image node whenever the source image changes (required for Konva filters)
  useEffect(() => {
    if (premium || isRank_B) return;
    const node = rankImageRef.current;
    if (!node) return;
    const img = isMeeting ? ImageChief : ImageRank;
    if (!img) return;
    const t = setTimeout(() => {
      try {
        // iOS has a much tighter per-tab memory budget than desktop/Android;
        // caching at 4x resolution there can push Safari's WebProcess over
        // its limit and silently reload the page. Cap it lower on iOS.
        node.cache({ pixelRatio: isIOS() ? VIDEO_EXPORT.pixelRatio.ios : VIDEO_EXPORT.pixelRatio.other });
        node.getLayer()?.batchDraw();
      } catch (_) { }
    }, 50);
    return () => clearTimeout(t);
  }, [ImageRank, ImageChief, isMeeting, premium, isRank_B, guideCrop]);

  // Read the *rendered* Konva photo rectangles so the hints track both
  // image slots on every template type, orientation and responsive width.
  useLayoutEffect(() => {
    if (previewOnly || isVideoUnavailable || (!bgImage && !selectedVideoUrl)) {
      setFlipHintPositions((previous) =>
        previous.profile || previous.rank
          ? { profile: null, rank: null }
          : previous,
      );
      return;
    }
    const profile = ImageProfile
      ? getFlipHintPosition(profileImageRef.current, STAGE_WIDTH, STAGE_HEIGHT, "profile")
      : null;
    const rank = (isMeeting ? ImageChief : ImageRank)
      ? getFlipHintPosition(rankImageRef.current, STAGE_WIDTH, STAGE_HEIGHT)
      : null;
    setFlipHintPositions((previous) =>
      JSON.stringify(previous) === JSON.stringify({ profile, rank })
        ? previous
        : { profile, rank },
    );
  }, [
    previewOnly,
    isVideoUnavailable,
    selectedVideoUrl,
    meetingData?.hostMode,
    bgImage,
    selected?.url,
    premiumPlate,
    premiumFooter,
    isMeeting,
    isRight,
    isSubGeneralType,
    isSubGeneralType2,
    isAchievement,
    ImageProfile,
    ImageRank,
    ImageChief,
    footerImgFlip,
    profileAttrs,
    rankAttrs,
    stageScale,
  ]);

  const formname = mlmForm?.achiever?.name?.trim() ? getAchieverDisplayName(mlmForm.achiever) : "Add Your Name";
  const formcity = mlmForm?.achiever?.city || "Add Your City";
  const trainingDate = mlmForm?.selectedDate || "Add Your Date";
  const { amountBaseText, amountText } = getEditorAmount({
    isIncome, isAchievement, isClosing, incomeFormData, achievementForm, mlmForm,
  });

  // Do not include the slash in the existing positioning count.
  const charslen = amountBaseText.split("");

  const [insta] = useEditorImage(instagram);
  const [fb] = useEditorImage(facebook);
  const [yt] = useEditorImage(youtube);
  const [xlogo] = useEditorImage(x);
  const [zooml] = useEditorImage(zoom);
  const [meetl] = useEditorImage(meet);
  const [locl] = useEditorImage(Loc);

  const [videoFrame, setVideoFrame] = useState(null);
  const onFrame = useCallback(video => {
    setVideoFrame({key:footerKey,layout:readRankBFooter(video,isRight)});
  }, [footerKey,isRight]);
  const currentFrame = videoFrame?.key === footerKey && !!selectedVideoUrl;
  const layout = useMemo(() => !isRank_B ? null : currentFrame ? videoFrame.layout :
    readRankBFooter(bgImage,isRight), [isRank_B,bgImage,isRight,videoFrame,currentFrame]);
  const showRankGuides = isRank_B && !!(currentFrame || bgImage) && !editing && !previewOnly;
  useEffect(() => {
    if (!showRankGuides) return;
    setRankGuideDone(false);
    const timer = setTimeout(() => setRankGuideDone(true), 4800);
    return () => clearTimeout(timer);
  }, [showRankGuides, footerKey, !!rankPhoto, !!profilePhoto]);
  const boxes = isRank_B && rankBBoxes(isRight,isReel,isReel || layout.wishes,!!tripbadge);
  const stripLayout=useMemo(()=>strip ? readRankBFooter(strip,isRight) : null,[strip,isRight]);
  // Measure the optional strip once for the editor and every download preview.
  const stripRight = stripLayout?.wishes ? stripLayout.companyX < 540 : isRight;
  const stripBoxes = stripLayout ? rankBBoxes(stripRight, false, true, !!tripbadge) : null;
  const activeBoxes = stripBoxes && footerMode==="profile"
    ? {...boxes, promoter:stripBoxes.promoter, profileX:stripBoxes.profileX}
    : boxes;
  const rankAssets = isRank_B ? [
    [selected?.rankNameImageUrl,rankbadge,rankStatus,"rank"],
    [badgeSources.sticker,Sticker,incomeStatus,"income frame"],
    [selected?.trip_batch_image,tripbadge,tripStatus,"trip badge"],
    [selected?.trip_batch_image && selected?.trip_detail_image,trip_detail_image,tripTextStatus,"trip detail"],
    [!companyOnly && profilePhoto, ImageProfile,profileStatus,"profile photo"],
    [!stripBroken && stripUrl,strip,stripStatus,"profile footer"],
  ] : [];
  const waiting = rankAssets.find(([url,image]) => url && !image);
  const rankReady = !isRank_B || (!!posterFont && !waiting &&
    (selectedVideoUrl ? currentFrame : !!bgImage) && (!details.complete || !!rankPhoto));
  const headerLoading = uplinesLoading || [primaryStatus, secondaryStatus, frameStatus]
    .some(status => status === "loading" || status === "retrying");
  const premiumReady = !premium || Boolean(posterFont && !headerLoading && bgImage && premiumFooter && premiumPlate && ImageRank
    && (!profileImageSources.length || ImageProfile)
    && (!badgeSources.bonanza || imgBonanza) && (!badgeSources.family || imgBonanzafamily));
  const awardReady = !template.isAchievementB || Boolean((!footerUrl || Imagefooter) && awardTitle && awardPrize && ImageRank && (!selected?.nameImageUrl || awardSticker));
  const motivationReady = !template.isTrendingMotivation || Boolean(bgImage && motivationBadge && ImageProfile);
  const checkPosterAccess = async () => {
    if (editing || !details.complete) {
      if (details.hasSalesForm) details.open(true);
      else showToast("Complete your company profile.", "error");
      return false;
    }
    if (!rankReady || headerLoading || (rankSrc && (!ImageRank || rankImageStatus !== "loaded")) || (isMeeting && !ImageChief) ||
        (isAchievement && !MainAchieveImage) || ((details.personal || mlmForm?.tab === "self") && !ImageProfile) ||
        (!selectedVideoUrl && !bgImage)) {
      showToast("Wait for the poster and photos to finish loading.");
      return false;
    }
    if (!premiumReady || !awardReady || !motivationReady) return false;
    if (!selected) return false;
    try {
      const allowed = await canExportPoster(
        selected.templateAccess,
        import.meta.env.VITE_PREMIUM_POSTER_ENABLED === "true",
        payments.entitlement,
      );
      if (selectedForExport.current !== selected) return false;
      if (!allowed) {
        if (isAppWebView()) {
          setMembershipOpen(true);
        } else {
          navigate("/subscription", { state: { premiumPoster: true } });
        }
      }
      return allowed;
    } catch {
      showToast("Could not verify your Poster plan. Check your connection and try again.", "error");
      return false;
    }
  };

  const openDownload = async () => {
    if (isRank_B) slides.stop();
    setCheckingPoster(true);
    try {
      if (await checkPosterAccess()) {
        setCaptionModalOpen(true);
      }
    } finally {
      setCheckingPoster(false);
    }
  };

  const reserveDownloadSlot = async () => {
    if (!await checkPosterAccess()) return null;
    const storedUser = getUser() || {};
    const reservation = await reserveDailyDownload({
      userDocumentId: userData?._documentId || userData?.id,
      userIdentity:
        storedUser?.uid ||
        storedUser?.id ||
        storedUser?.mobileNo ||
        storedUser?.mobile ||
        "current-user",
    });

    if (!reservation.allowed) {
      showToast(`Daily download limit reached (${DAILY_DOWNLOAD_LIMIT}). Please try again tomorrow.`, "error", 5000);
      return null;
    }
    if (selectedForExport.current !== selected) {
      void releaseDailyDownload(reservation);
      return null;
    }
    return reservation;
  };

  const handleExport = async () => {
    if (exportInProgressRef.current) return;
    // if (!checkCredits(IMAGE_CREDIT_COST)) return; {change for free}

    // Never export a half-rendered design while the main template image is
    // still loading (or failed to load). This was previously possible because
    // the Download button was enabled independently of bgStatus.
    if (selected?.url && !bgImage) {
      showToast(
        bgStatus === "loading"
          ? "Design is still loading. Please try again in a moment."
          : "Design image could not load. Please try again.",
        "error",
      );
      return;
    }

    const stage = stageRef.current;
    if (!stage) {
      showToast("Design is not ready yet. Please try again.", "error");
      return;
    }

    exportInProgressRef.current = true;
    let dailyReservation;
    try {
      dailyReservation = await reserveDownloadSlot();
    } catch {
      exportInProgressRef.current = false;
      showToast("Could not check download access. Please try again.", "error");
      return false;
    }
    if (!dailyReservation) {
      exportInProgressRef.current = false;
      return;
    }
    let downloadCompleted = false;
    setExportLoading(true);
    setIsImageSelected(false);
    setSelectedImageType(null);
    await new Promise((res) => setTimeout(res, DOWNLOAD_TIMING.deselectWaitMs));
    try {
      // Force the latest React/Konva changes to paint before capture. Two RAFs
      // are cheap but avoid capturing the previous frame on slower WebViews.
      stage.batchDraw();
      if (typeof window.requestAnimationFrame === "function") {
        await new Promise((resolve) =>
          window.requestAnimationFrame(() =>
            window.requestAnimationFrame(resolve),
          ),
        );
      }

      const isNativeWebView = Boolean(window.ReactNativeWebView?.postMessage);
      const exportPixelRatio = getImageExportPixelRatio({
        stageWidth: STAGE_WIDTH,
        defaultPixelRatio: EXPORT_PIXEL_RATIO,
        isNativeWebView,
      });

      if (selectedForExport.current !== selected) throw new Error("Design changed during export.");
      const uri = stage.toDataURL({
        pixelRatio: isReel ? REEL_RATIO : exportPixelRatio,
        mimeType: IMAGE_EXPORT.mimeType,
        quality: IMAGE_EXPORT.quality,
      });
      if (isNativeWebView) {
        window.ReactNativeWebView.postMessage(
          JSON.stringify({
            type: "DOWNLOAD_IMAGE",
            base64: uri,
            fileName: IMAGE_EXPORT.fileName,
          }),
        );
      } else {
        const link = document.createElement("a");
        link.download = IMAGE_EXPORT.fileName;
        link.href = uri;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      }
      // Tracking is best-effort and never delays or blocks the user's file.
      // The existing user document id is already loaded by this Editor, so
      // this adds one write and no additional Firestore read/query.
      void recordImageDownload({
        userDocumentId: userData?._documentId || userData?.id,
      }).catch((activityError) => {
        console.warn(
          "Last Download timestamp could not be saved.",
          activityError,
        );
      });
      // await deductCredits(IMAGE_CREDIT_COST, "Downloaded!"); {change for free}
      setExportedUri(uri);
      downloadCompleted = true;
      celebrateDownload();
    } catch (err) {
      showToast("Export failed. Please try again.", "error");
    } finally {
      if (!downloadCompleted) void releaseDailyDownload(dailyReservation);
      setExportLoading(false);
      exportInProgressRef.current = false;
    }
    return downloadCompleted;
  };

  const handleExportVideo = async () => {
    if (exportInProgressRef.current) return;
    const stage = stageRef.current;
    const videoEl = videoElRef.current;
    if (!stage || !videoEl) {
      showToast("Select a video first.", "error");
      return;
    }
    if (
      typeof MediaRecorder === "undefined" ||
      typeof stage.toCanvas !== "function"
    ) {
      showToast("Video download isn't supported on this device.", "error");
      return;
    }
    // Ensure video is playing (muted so autoplay works)
    videoEl.muted = true;
    const startPlay = videoEl.play();
    if (startPlay && typeof startPlay.catch === "function")
      startPlay.catch(() => { });
    setVideoPlaying(true);
    // if (!checkCredits(VIDEO_CREDIT_COST)) return; {change for free}
    exportInProgressRef.current = true;
    const dailyReservation = await reserveDownloadSlot();
    if (!dailyReservation) {
      exportInProgressRef.current = false;
      return;
    }
    let downloadCompleted = false;
    setExportLoading(true);
    setVideoExporting(true);
    setProgressTarget(5);
    setProgressLabel("Preparing canvas...");
    setProgressLogs([]);
    setIsImageSelected(false);
    setSelectedImageType(null);
    // Wait for video to start rendering on canvas
    await new Promise((res) => setTimeout(res, VIDEO_EXPORT.warmupMs));
    let rafId = null;
    let recorder = null;
    let stream = null;
    let progressTicker = null;
    try {
      if (videoEl.paused) {
        try {
          await videoEl.play();
        } catch (_) { }
      }
      // Lower resolution on iOS to stay within its stricter per-tab memory
      // budget — recording continuously at 3x/4x was pushing Safari's
      // WebProcess into an OOM reload during "create design" video export.
      const ratio = isReel ? (isIOS() ? 720 / STAGE_WIDTH : REEL_RATIO) : VIDEO_PIXEL_RATIO;
      const rec = document.createElement("canvas");
      rec.width = STAGE_WIDTH * ratio;
      rec.height = STAGE_HEIGHT * ratio;
      const ctx = rec.getContext("2d");
      const overlay = isReel ? captureRankBOverlay(stage, ratio) : null;
      if (isReel) await rewindRankBVideo(videoEl);
      const drawFrame = () => {
        try {
          // Force Konva to redraw ALL layers (video frame + text + image animations)
          // before capturing — ensures every frame is current, not stale.
          if (overlay) {
            ctx.drawImage(videoEl, 0, 0, rec.width, rec.height);
            ctx.drawImage(overlay, 0, 0, rec.width, rec.height);
          } else {
            stage.getLayers().forEach((l) => l.batchDraw());
            const c = stage.toCanvas({ pixelRatio: ratio });
            ctx.drawImage(c, 0, 0, rec.width, rec.height);
          }
        } catch (_) { }
        rafId = requestAnimationFrame(drawFrame);
      };
      drawFrame();
      // Canvas captureStream has NO audio tracks — pure visual only, no audio attached.
      stream = rec.captureStream(VIDEO_EXPORT.framesPerSecond);
      const mime =
        VIDEO_EXPORT.mimeTypes.find((type) => MediaRecorder.isTypeSupported(type)) ||
        VIDEO_EXPORT.mimeType;
      recorder = new MediaRecorder(stream, {
        mimeType: mime,
        videoBitsPerSecond: VIDEO_EXPORT.bitsPerSecond,
      });
      const chunks = [];
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size) chunks.push(e.data);
      };
      const stopped = new Promise((resolve) => {
        recorder.onstop = resolve;
      });
      const clip =
        isFinite(videoEl.duration) && videoEl.duration > 0
          ? videoEl.duration
          : VIDEO_EXPORT.fallbackDurationSeconds;
      const recordMs = clip * 1000;

      // Tick progress from 10% → 90% over the recording duration
      setProgressTarget(10);
      setProgressLabel("Recording video...");
      const recordStart = Date.now();
      progressTicker = setInterval(() => {
        const elapsed = Date.now() - recordStart;
        const pct = Math.min(Math.round((elapsed / recordMs) * 80) + 10, 90);
        const remaining = Math.max(0, Math.ceil((recordMs - elapsed) / 1000));
        setProgressTarget(pct);
        setProgressLabel(
          remaining > 0 ? `Recording… ${remaining}s left` : "Finishing up...",
        );
      }, VIDEO_EXPORT.progressIntervalMs);

      recorder.start(VIDEO_EXPORT.chunkIntervalMs);
      if (isReel) await videoEl.play();
      await new Promise((res) => setTimeout(res, recordMs));

      clearInterval(progressTicker);
      progressTicker = null;
      setProgressTarget(93);
      setProgressLabel("Saving video...");

      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (recorder.state !== "inactive") recorder.stop();
      await stopped;
      const blob = new Blob(chunks, { type: VIDEO_EXPORT.mimeType });
      if (!blob.size) throw new Error("Empty recording");

      setProgressTarget(97);
      setProgressLabel("Sending to device...");

      if (selectedForExport.current !== selected) throw new Error("Design changed during export.");
      const fileName = `mlmbooster_${Date.now()}.webm`;
      if (window.ReactNativeWebView) {
        const base64 = await new Promise((res, rej) => {
          const reader = new FileReader();
          reader.onload = () => res(reader.result);
          reader.onerror = () => rej(new Error("Could not encode video"));
          reader.readAsDataURL(blob);
        });
        window.ReactNativeWebView.postMessage(
          JSON.stringify({
            type: "DOWNLOAD_VIDEO",
            base64,
            fileName,
            mimeType: VIDEO_EXPORT.mimeType,
          }),
        );
      } else {
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(url), DOWNLOAD_TIMING.revokeVideoUrlMs);
      }
      setProgressTarget(100);
      setProgressLabel("Done!");
      downloadCompleted = true;
      celebrateDownload();
      // await deductCredits(VIDEO_CREDIT_COST, "Video downloaded!"); {change for free}
    } catch (err) {
      showToast("Video download failed. Please try again.", "error");
    } finally {
      if (!downloadCompleted) void releaseDailyDownload(dailyReservation);
      if (progressTicker) clearInterval(progressTicker);
      if (rafId) cancelAnimationFrame(rafId);
      try {
        if (recorder && recorder.state !== "inactive") recorder.stop();
      } catch (_) { }
      try {
        if (stream) stream.getTracks().forEach((t) => t.stop());
      } catch (_) { }
      setExportLoading(false);
      exportInProgressRef.current = false;
      setTimeout(() => {
        setVideoExporting(false);
        setProgressTarget(0);
        setProgressLabel("");
      }, DOWNLOAD_TIMING.clearProgressMs);
    }
  };

  const handleDeviceMusic = async (file) => {
    if (!file) return;
    try {
      setDeviceLoading(true);
      setAudioUploadProgress(0);
      if (!file.type?.startsWith("audio/")) {
        showToast("Please choose an audio file.", "error");
        return;
      }
      await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onprogress = (e) => {
          if (e.lengthComputable) {
            setAudioUploadProgress(Math.round((e.loaded / e.total) * 80));
          }
        };
        reader.onload = () => resolve();
        reader.onerror = () => reject(new Error("File read failed"));
        reader.readAsArrayBuffer(file);
      });
      setAudioUploadProgress(85);
      let duration = null;
      try {
        duration = await getAudioDuration(file);
      } catch (_) { }
      setAudioUploadProgress(100);
      if (!duration || duration <= 0) {
        showToast("Could not read this audio file. Try another one.", "error");
        return;
      }
      setSelectedMusic({ file, name: file.name });
      setMusicModalOpen(false);
      showToast(`Music added: ${file.name}`, "success");
    } finally {
      setDeviceLoading(false);
      setAudioUploadProgress(0);
    }
  };

  const handlePresetMusic = async (preset) => {
    if (!preset?.url) return;
    try {
      setPresetLoadingUrl(preset.url);
      const resp = await fetch(preset.url);
      if (!resp.ok) throw new Error("Network error");
      const blob = await resp.blob();
      const ext = (
        preset.url.split("?")[0].split(".").pop() || MUSIC_LIBRARY.fallbackExtension
      ).toLowerCase();
      const file = new File([blob], `${preset.name}.${ext}`, {
        type: blob.type || MUSIC_LIBRARY.fallbackMimeType,
      });
      setSelectedMusic({ file, name: preset.name });
      setMusicModalOpen(false);
      showToast(`Music added: ${preset.name}`, "success");
    } catch (_) {
      showToast(
        "Could not load this track. Try another or upload from device.",
        "error",
      );
    } finally {
      setPresetLoadingUrl(null);
    }
  };

  const handleRemoveMusic = () => {
    setSelectedMusic(null);
    setMusicModalOpen(false);
    showToast("Music removed", "info");
  };

  const loadFirestoreAudios = useCallback(
    async (reset = false, searchTerm = "") => {
      if (audioLoading) return;
      setAudioLoading(true);
      try {
        let q;
        if (searchTerm.trim()) {
          const snap = await getDocs(
            query(collection(db, MUSIC_LIBRARY.collection), where("Active", "==", true)),
          );
          const lower = searchTerm.trim().toLowerCase();
          const results = snap.docs
            .map((d) => ({ id: d.id, ...d.data() }))
            .filter((d) => (d.Name_Music || "").toLowerCase().includes(lower));
          setFirestoreAudios(results);
          setAudioHasMore(false);
          setAudioLastDoc(null);
        } else {
          const constraints = [
            where("Active", "==", true),
            orderBy("Name_Music"),
            limit(MUSIC_LIBRARY.pageSize),
          ];
          if (!reset && audioLastDoc)
            constraints.push(startAfter(audioLastDoc));
          q = query(collection(db, MUSIC_LIBRARY.collection), ...constraints);
          const snap = await getDocs(q);
          const docs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
          setFirestoreAudios((prev) => (reset ? docs : [...prev, ...docs]));
          setAudioLastDoc(snap.docs[snap.docs.length - 1] || null);
          setAudioHasMore(snap.docs.length === MUSIC_LIBRARY.pageSize);
        }
      } catch (err) {
        const isMissingIndex =
          err?.message?.includes("requires an index") ||
          err?.code === "failed-precondition";
        if (isMissingIndex) {
          // console.warn(
          //   "Firestore music query requires a composite index. Loading fallback results without index ordering.",
          //   err,
          // );
          const snap = await getDocs(
            query(
              collection(db, MUSIC_LIBRARY.collection),
              where("Active", "==", true),
              limit(MUSIC_LIBRARY.pageSize),
            ),
          );
          const docs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
          setFirestoreAudios(
            reset
              ? sortMusicTracks(docs)
              : [...firestoreAudios, ...sortMusicTracks(docs)],
          );
          setAudioLastDoc(snap.docs[snap.docs.length - 1] || null);
          setAudioHasMore(snap.docs.length === MUSIC_LIBRARY.pageSize);
          showToast("Music is loading in compatibility mode.", "warning");
        } else {
        }
      } finally {
        setAudioLoading(false);
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    },
    [audioLoading, audioLastDoc],
  );

  useEffect(() => {
    if (musicModalOpen && firestoreAudios.length === 0) {
      loadFirestoreAudios(true, "");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [musicModalOpen]);

  useEffect(() => {
    if (!musicModalOpen) {
      if (audioPlayerRef.current) {
        audioPlayerRef.current.pause();
        audioPlayerRef.current.src = "";
      }
      setPlayingAudioId(null);
      setPlayingAudioUrl(null);
    }
  }, [musicModalOpen]);

  const handleAudioSearchChange = useCallback((val) => {
    setAudioSearch(val);
    setAudioLastDoc(null);
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      loadFirestoreAudios(true, audioSearch);
    }, MUSIC_LIBRARY.searchDelayMs);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [audioSearch]);

  const handleAudioListScroll = useCallback(() => {
    const el = audioListRef.current;
    if (!el || audioLoading || !audioHasMore || audioSearch.trim()) return;
    if (el.scrollHeight - el.scrollTop - el.clientHeight < MUSIC_LIBRARY.loadMoreDistancePx) {
      loadFirestoreAudios(false, "");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [audioLoading, audioHasMore, audioSearch]);

  const handlePlayAudio = useCallback(
    (track) => {
      const url = track.Url || "";
      if (!url) return;
      if (playingAudioId === track.id) {
        if (audioPlayerRef.current) {
          if (audioPlayerRef.current.paused) {
            audioPlayerRef.current.play();
          } else {
            audioPlayerRef.current.pause();
          }
        }
        return;
      }
      if (audioPlayerRef.current) {
        audioPlayerRef.current.pause();
        audioPlayerRef.current.src = url;
        audioPlayerRef.current.play().catch(() => { });
      }
      setPlayingAudioId(track.id);
      setPlayingAudioUrl(url);
    },
    [playingAudioId],
  );

  const handleSelectFirestoreTrack = useCallback(async (track) => {
    const url = track.Url || "";
    const name = track.Name_Music || "Track";
    if (!url) return;
    try {
      setPresetLoadingUrl(track.id);
      if (audioPlayerRef.current) {
        audioPlayerRef.current.pause();
        audioPlayerRef.current.src = "";
      }
      setPlayingAudioId(null);
      const resp = await fetch(url);
      if (!resp.ok) throw new Error("Network error");
      const blob = await resp.blob();
      const ext = (url.split("?")[0].split(".").pop() || MUSIC_LIBRARY.fallbackExtension).toLowerCase();
      const file = new File([blob], `${name}.${ext}`, {
        type: blob.type || MUSIC_LIBRARY.fallbackMimeType,
      });
      setSelectedMusic({ file, name });
      setMusicModalOpen(false);
      showToast(`Music added: ${name}`, "success");
    } catch (_) {
      showToast(
        "Could not load this track. Try another or upload from device.",
        "error",
      );
    } finally {
      setPresetLoadingUrl(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleExportWithMusic = async () => {
    if (!selectedMusic?.file) {
      handleExport();
      return;
    }
    if (exportInProgressRef.current) return;
    // if (!checkCredits(VIDEO_CREDIT_COST)) return; {change for free}
    exportInProgressRef.current = true;
    const dailyReservation = await reserveDownloadSlot();
    if (!dailyReservation) {
      exportInProgressRef.current = false;
      return;
    }
    let downloadCompleted = false;
    const withTimeout = (promise, ms, label) =>
      Promise.race([
        promise,
        new Promise((_, reject) =>
          setTimeout(
            () =>
              reject(
                new Error(
                  `${label} timed out (${ms / 1000}s). Check your internet and try again.`,
                ),
              ),
            ms,
          ),
        ),
      ]);
    setMusicExporting(true);
    setProgressTarget(0);
    setProgressLogs([]);
    setIsImageSelected(false);
    setSelectedImageType(null);
    await new Promise((res) => setTimeout(res, DOWNLOAD_TIMING.deselectWaitMs));
    let videoBlob = null;
    let videoDataUrl = null;
    try {
      setProgressTarget(5);
      setProgressLabel("Loading export engine...");
      const { FFmpeg } = await import("@ffmpeg/ffmpeg");
      const { fetchFile, toBlobURL } = await import("@ffmpeg/util");
      let ffmpeg = ffmpegRef.current;
      if (!ffmpeg) {
        ffmpeg = new FFmpeg();
        ffmpeg.on("log", ({ message }) => {
          setProgressLogs((prev) => [...prev.slice(-4), message]);
        });
        ffmpeg.on("progress", ({ progress: p }) => {
          const bump = Math.round(Math.min(Math.max(p, 0), 1) * 40) + 50;
          setProgressTarget((prev) => Math.max(prev, bump));
        });
        // The 32 MB codec is fetched only when the user exports a video with
        // music. Keeping it off the Vercel build prevents normal app traffic
        // and deployments from carrying the FFmpeg WASM binary.
        setProgressLabel("Loading codec...");
        setProgressTarget(8);
        let loaded = false;
        let lastErr = null;
        for (const src of MUSIC_EXPORT.codecSources) {
          try {
            const coreURL = await withTimeout(
              toBlobURL(src.core, "text/javascript"),
              MUSIC_EXPORT.timeoutsMs.core,
              "Codec load",
            );
            setProgressTarget(11);
            const wasmURL = await withTimeout(
              toBlobURL(src.wasm, "application/wasm"),
              MUSIC_EXPORT.timeoutsMs.wasm,
              "Engine load",
            );
            setProgressTarget(13);
            await withTimeout(
              ffmpeg.load({ coreURL, wasmURL }),
              MUSIC_EXPORT.timeoutsMs.start,
              "Engine start",
            );
            loaded = true;
            break;
          } catch (e) {
            // console.warn("FFmpeg core source failed:", src.label, e);
            lastErr = e;
          }
        }
        if (!loaded)
          throw new Error(
            "Could not load video engine. " +
            (lastErr?.message || "Network error"),
          );
        ffmpegRef.current = ffmpeg;
      }
      setProgressTarget(15);
      setProgressLabel("Reading audio duration...");
      let duration = null;
      try {
        duration = await getAudioDuration(selectedMusic.file);
      } catch (_) { }
      if (!duration || duration <= 0)
        throw new Error(
          "Could not read audio duration. Try a different audio file.",
        );
      duration = Math.min(duration, MUSIC_EXPORT.maxDurationSeconds);
      setProgressTarget(25);
      setProgressLabel("Capturing design...");
      // Same iOS memory-budget concern as the plain video recorder above —
      // cap the capture resolution used before feeding FFmpeg's WASM buffer.
      const uri = stageRef.current.toDataURL({
        pixelRatio: isReel ? (isIOS() ? 720 / STAGE_WIDTH : REEL_RATIO) : VIDEO_PIXEL_RATIO,
        mimeType: IMAGE_EXPORT.mimeType,
        quality: IMAGE_EXPORT.quality,
      });
      if (!uri || uri.length < MUSIC_EXPORT.minCaptureUrlLength)
        throw new Error("Could not capture design. Try again.");
      setProgressTarget(35);
      setProgressLabel("Preparing files...");
      await ffmpeg.writeFile(MUSIC_EXPORT.inputImage, await fetchFile(uri));
      setProgressTarget(45);
      const ext =
        (selectedMusic.file?.name || "track.mp3")
          .split(".")
          .pop()
          .toLowerCase() || MUSIC_LIBRARY.fallbackExtension;
      const audName = `input.${ext}`;
      await ffmpeg.writeFile(audName, await fetchFile(selectedMusic.file));
      setProgressTarget(50);
      setProgressLabel("Encoding video...");
      let progressTicker = setInterval(() => {
        setProgressTarget((prev) => (prev < 90 ? prev + 2 : prev));
      }, MUSIC_EXPORT.progressIntervalMs);
      try {
        const args = getMusicEncodingArgs(audName, duration);
        if (isReel) args[args.indexOf("-vf") + 1] = isIOS() ? "scale=720:1280" : "scale=1080:1920";
        await ffmpeg.exec(args);
      } finally {
        clearInterval(progressTicker);
      }
      setProgressTarget(95);
      setProgressLabel("Saving video...");
      const data = await ffmpeg.readFile(MUSIC_EXPORT.outputFile);
      videoBlob = new Blob([data.buffer], { type: MUSIC_EXPORT.mimeType });
      if (videoBlob.size < MUSIC_EXPORT.minOutputBytes)
        throw new Error(
          "Video encoding failed (file too small). Try a different audio file.",
        );
      try {
        await ffmpeg.deleteFile(MUSIC_EXPORT.inputImage);
      } catch (_) { }
      try {
        await ffmpeg.deleteFile(audName);
      } catch (_) { }
      try {
        await ffmpeg.deleteFile(MUSIC_EXPORT.outputFile);
      } catch (_) { }
      if (selectedForExport.current !== selected) throw new Error("Design changed during export.");
      const fileName = `mlmbooster_${Date.now()}.mp4`;
      if (window.ReactNativeWebView) {
        setProgressLabel("Sending to device...");
        videoDataUrl = await new Promise((res, rej) => {
          const reader = new FileReader();
          reader.onload = () => res(reader.result);
          reader.onerror = () =>
            rej(new Error("Could not encode video for download"));
          reader.readAsDataURL(videoBlob);
        });
        window.ReactNativeWebView.postMessage(
          JSON.stringify({
            type: "DOWNLOAD_VIDEO",
            base64: videoDataUrl,
            fileName,
            mimeType: MUSIC_EXPORT.mimeType,
          }),
        );
      } else {
        const dlUrl = URL.createObjectURL(videoBlob);
        const link = document.createElement("a");
        link.href = dlUrl;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(dlUrl), DOWNLOAD_TIMING.revokeVideoUrlMs);
      }
      setProgressTarget(100);
      setProgressLabel("Done!");
      downloadCompleted = true;
      celebrateDownload();
      // await deductCredits(VIDEO_CREDIT_COST, "Video downloaded!"); {change for free}
    } catch (err) {
      showToast("Video export failed. Please try again.", "error", 5000);
    } finally {
      if (!downloadCompleted) void releaseDailyDownload(dailyReservation);
      setMusicExporting(false);
      exportInProgressRef.current = false;
      setTimeout(() => {
        setProgressTarget(0);
        setProgressLabel("");
        setProgressLogs([]);
      }, DOWNLOAD_TIMING.clearProgressMs);
    }
  };

  const handleFlip = (e) => {
    e.stopPropagation();
    if (!selectedImageType) return;
    const getAttrs = () => {
      if (selectedImageType === "profile") return profileAttrs;
      if (selectedImageType === "rank") return rankAttrs;
      if (selectedImageType === "sticker") return stickerAttrs;
    };
    const setAttrs = (updater) => {
      if (selectedImageType === "profile") setProfileAttrs(updater);
      else if (selectedImageType === "rank") setRankAttrs(updater);
      else if (selectedImageType === "sticker") setStickerAttrs(updater);
    };
    const current = getAttrs();
    const isFlipped = current.offsetY === -1;
    setAttrs((prev) => ({
      ...prev,
      scaleY: isFlipped ? 1 : -1,
      offsetY: isFlipped ? 0 : prev.height,
    }));
    const nodeMap = {
      profile: profileImageRef.current,
      rank: rankImageRef.current,
      sticker: stickerImageRef.current,
    };
    const node = nodeMap[selectedImageType];
    if (node) {
      const isFlipped = node.scaleY() === -1;
      node.scaleY(isFlipped ? 1 : -1);
      node.offsetY(isFlipped ? 0 : current.height);
      node.getLayer()?.batchDraw();
    }
  };

  const handleStageMouseDown = (e) => {
    if (e.target === e.target.getStage()) {
      setIsImageSelected(false);
      setSelectedImageType(null);
    }
  };

  const ActualProfilename = profileName?.toUpperCase() || "PROFILENAME";
  const companyNameFrt =
    mlmProfile?.companyName === "ANVIK INTERNATIONAL"
      ? "ANVIK"
      : mlmProfile?.companyName || "";

  const ActualDesignation =
    [designation?.toUpperCase(), companyNameFrt?.toUpperCase()]
      .filter(Boolean)
      .join(", ") || "DESIGNATION";

  const targetFooter = template.isTrendingTarget ? getTargetRaftaarFooter(fs) : null;
  const footerLayout = targetFooter || template.isTrendingMotivation ? null : getFooterLayout({
    ...template,
    isRight,
    showSocial,
    profileNameLength: ActualProfilename.length,
    fs,
  });
  const openFooter = event => {
    // Until details are filled this is still part of the tappable preview.
    if (!details.complete) return;
    event.cancelBubble = true;
    if (!editing && performance.now() >= suppressFooterTap.current) setIsOpenFtr(true);
  };
  const footerTextProps = { ...FOOTER_TEXT.base, name: allowFooterFrame ? "footer" : "", onClick: allowFooterFrame ? openFooter : undefined, onTap: allowFooterFrame ? openFooter : undefined };
  const footerSocialImages = { youtube: yt, instagram: insta, facebook: fb, x: xlogo };
  const footerSocialTextX = availableSocials.length * FOOTER_SOCIAL.iconSpacing + FOOTER_SOCIAL.textGap;
  const footerSocialWidth = socialText
    ? footerSocialTextX + socialText.length * FOOTER_SOCIAL.characterWidth
    : 0;

  const canvasView = previewOnly ? CANVAS_VIEW.preview : CANVAS_VIEW.editor;
  const meetingLayout = isMeeting ? getMeetingLayout(isRight, meetingData, fs) : null;
  const meetingIcons = { location: locl, instagram: insta, youtube: yt, facebook: fb, zoom: zooml, meet: meetl };
  const [awardFlipped, setAwardFlipped] = useState(false);
  useLayoutEffect(() => {
    setAwardFlipped(false);
    setFooterImgFlip(false);
    setSwipeLearned(false);
    setDismissedFlipHints({ profile: false, rank: false });
  }, [Template_Type, selll?.Subtype, selected?.url, selected?.id, selected?.position, selectedVideoUrl]);
  const awardPortrait = achievementLayout(isRight).portrait;
  const rankHint = template.isAchievementB && ImageRank
    ? { x: awardPortrait.x + awardPortrait.width / 2, y: awardPortrait.y + awardPortrait.height * 0.55 }
    : flipHintPositions.rank;
  function flipAward(event) {
    if (previewOnly || !hasRankPhoto || (isRank_B && performance.now()<suppressFooterTap.current)) return;
    event.cancelBubble = true;
    setAwardFlipped(previous => !previous);
    setDismissedFlipHints(previous => ({ ...previous, rank: true }));
  }
  const footerFrameLayout = getFooterFrameLayout({
    ...template, isRight, showImageFooter: allowFooterFrame,
  });
  const footerIndex = footerFrames.findIndex(frame => frame.id === selectedFooterFrame?.id);
  const swipeEnabled = !isRank_B && footerFrameLayout && onSelectFooter && footerIndex >= 0
    && footerFrames.length > 1 && !previewOnly && !isVideoUnavailable && !!bgImage && !exportLoading && !musicExporting;
  const footerPortraitLayout = getFooterPortraitLayout({
    ...template, isRight, footerImgFlip, hostMode: meetingData?.hostMode,
  });
  const flipFooterPortrait = event => {
    if (previewOnly || !hasProfilePhoto) return;
    event.cancelBubble = true;
    if (performance.now() < suppressFooterTap.current) return;
    setFooterImgFlip((flipped) => !flipped);
    setDismissedFlipHints((previous) => ({ ...previous, profile: true }));
  };

  // Only explicit empty fields can open the form. Keep the Stage free of edit handlers.
  function addField(value) {
    if (!details.hasSalesForm || previewOnly || editing || isVideoUnavailable || String(value ?? "").trim()) return {};
    const edit = () => {
      if (!justDraggedRef.current && performance.now() >= suppressFooterTap.current) details.open();
    };
    return { onClick: edit, onTap: edit };
  }
  const canExport = rankReady && premiumReady && awardReady && motivationReady && !subLoading && !exportLoading && !isVideoUnavailable && Boolean(selected);

  // Resolved export function based on current tab/music selection
  const activeExportFn =
    (activeTabFromList === "video" || isRank_B) && selectedVideoUrl
      ? handleExportVideo
      : selectedMusic
        ? handleExportWithMusic
        : handleExport;

  const artwork = getArtworkLayout(template, isRight, charslen?.length, fs);
  const profileBox = fixedProfile
    ? { ...artwork.profile, x: homePos.profile.x, width: homePos.profile.width } : null;
  const usePremiumHeader = premium || isRank_B;
  function headerLogoBox(image, index) {
    const right = index === 1;
    if (isRank_B) {
      const w = Math.min(151, 102*(image?.width || 1)/(image?.height || 1));
      const h = Math.min(102,w*(image?.height || 1)/(image?.width || 1));
      return {x:(right ? 1055-w : 25)/REEL_RATIO, y:((isReel ? 92 : 69)-h/2)/REEL_RATIO,
        width:w/REEL_RATIO,height:h/REEL_RATIO};
    }
    if (usePremiumHeader) return premiumLogoBox(image, right);
    const size = headerLogos[index]?.size;
    return originalLogoBox(right, size);
  }
  const primaryLogo = headerLogoBox(Imagel2, 0);
  const secondaryLogo = headerLogoBox(Imagel3, 1);
  const uplineBorder = getUplineBorder(Template_Type);
  const uplineSlots = isRank_B ? rankBUplines(topUplineImages,isRight,isReel) : usePremiumHeader
    ? premiumUplineSlots(topUplineImages)
    : getUplineSlots(topUplineImages, topuplineURLs, template.isGurupornima, STAGE_WIDTH);

  const rankControls = !!(isRank_B && !previewOnly && modes.length>1 && selected && !isVideoUnavailable);
  const slides = useRankBSlides({
    stageRef, modes, deckKey:footerKey, index:choice, onChange:changeFooter, enabled:rankControls,
    suppressTap:suppressFooterTap, exporting:exportInProgressRef,
    locked:editing || checkingPoster || captionModalOpen || musicModalOpen || membershipOpen ||
      isAmountModalOpen || exportLoading || musicExporting || videoExporting ||
      !(selectedVideoUrl ? currentFrame : bgImage) || (!!stripUrl && !strip && !stripBroken)
  });
  const renderFooter = (frameImage, primary) => (
    <>
      {footerFrameLayout && (
        <Image
          {...footerFrameLayout}
          image={frameImage}
          onClick={openFooter}
          onTap={openFooter}
        />
      )}

      {footerPortraitLayout && Boolean(ImageProfile) && (
        <Image
          {...footerPortraitLayout}
          ref={primary ? profileImageRef : undefined}
          image={renderedProfileImage}
          onClick={flipFooterPortrait}
          onTap={flipFooterPortrait}
        />
      )}

      {targetFooter && (
        <Group name="target-raftaar-footer">
          {showMobile === "yes" && (
            <Text
              {...footerTextProps}
              text={contactNumber}
              {...targetFooter.mobile}
            />
          )}
          <Group {...targetFooter.profileGroup}>
            <Text
              {...footerTextProps}
              text={ActualProfilename}
              fontStyle="1000"
              {...targetFooter.profileName}
            />
            <Text
              {...footerTextProps}
              text={ActualDesignation}
              {...targetFooter.designation}
            />
          </Group>
        </Group>
      )}

      {footerLayout && (
        <>
          {showMobile === "yes" && (
            <>
              {footerLayout.showAssociation && (
                <Text
                  {...footerTextProps}
                  text="CALL FOR ASSOCIATION"
                  {...FOOTER_TEXT.association}
                  {...footerLayout.association}
                />
              )}
              <Text
                {...footerTextProps}
                text={contactNumber}
                {...FOOTER_TEXT.mobile}
                {...footerLayout.mobile}
              />
            </>
          )}
          <Group {...footerLayout.profileGroup}>
            <Text
              {...footerTextProps}
              text={ActualProfilename}
              {...FOOTER_TEXT.profileName}
              {...footerLayout.profileName}
            />
            <Text
              {...footerTextProps}
              text={ActualDesignation}
              {...FOOTER_TEXT.designation}
              {...footerLayout.designation}
            />
            {!isRight && showSocial === "never" && socialText && (
              <Group x={(FOOTER_SOCIAL.groupWidth - footerSocialWidth) / 2} y={FOOTER_SOCIAL.y}>
                {availableSocials.map((network, index) => (
                  <Image
                    key={network}
                    image={footerSocialImages[network]}
                    x={index * FOOTER_SOCIAL.iconSpacing}
                    y={0}
                    width={FOOTER_SOCIAL.iconSize}
                    height={FOOTER_SOCIAL.iconSize}
                  />
                ))}
                <Text
                  {...footerTextProps}
                  text={socialText}
                  x={footerSocialTextX}
                  width={FOOTER_SOCIAL.textWidth - footerSocialTextX}
                  {...FOOTER_SOCIAL.text}
                  fontSize={fs(FOOTER_SOCIAL.text.fontSize)}
                />
              </Group>
            )}
          </Group>
        </>
      )}
    </>
  );

  const rankArt = isRank_B ? (<RankBArtwork font={posterFont || "Arial"} boxes={boxes} reel={isReel} right={isRight} layout={layout} mode={footerMode}
                    color={selected?.rankBFooterColor} strip={strip} stripLayout={stripLayout}
                    stripRight={stripRight} stripBoxes={stripBoxes} company={company.toUpperCase()}
                    profileName={profileName?.toUpperCase()} detail={[designation,companyNameFrt].filter(Boolean).join(", ").toUpperCase()}
                    mobile={showMobile === "yes" && profileMobile ? "+91 " + String(profileMobile).replace(/^(?:\+?91)?(?=\d{10}$)/,"") : ""}
                    promoter={ImageProfile} promoterRef={profileImageRef} promoterFlipped={footerImgFlip}
                    flipPromoter={previewOnly ? undefined : flipFooterPortrait}
                    achiever={formname.toUpperCase()} city={mlmForm?.achiever?.city ? "FROM/ " + formcity.toUpperCase() : formcity}
                    portrait={ImageRank} portraitRef={rankImageRef} portraitFlipped={awardFlipped}
                    flipPortrait={previewOnly ? undefined : flipAward} frame={Sticker} rank={rankbadge}
                    trip={tripbadge} tripDetail={trip_detail_image} amount={amountText} digits={digitImageMap}/>) : null;
  const headerArtwork = <>
                <CompanyLogoCanvas image={Imagel2} {...primaryLogo} />
                <CompanyLogoCanvas image={Imagel3} {...secondaryLogo} />
                {uplineSlots.map(({ key, image, x, y, size, padding: rim }) => {
                  // Draw into the slot so even a touching row retains its original diameter.
                  const goldStops = customFrame ? undefined : uplineBorder.stops;
                  const inset = customFrame ? size * 0.08 : rim;
                  const innerSize = size - 2 * inset;
                  return (
                    <Group key={key} x={x} y={y} name="upline-slot">
                      <Circle
                        x={size / 2}
                        y={size / 2}
                        radius={(size - rim) / 2}
                        fill="#FFFFFF"
                        stroke={goldStops ? "#E5AD25" : "#000000"}
                        strokeWidth={rim}
                        strokeLinearGradientStartPoint={goldStops ? { x: -size * .25, y: -size * .433 } : undefined}
                        strokeLinearGradientEndPoint={goldStops ? { x: size * .25, y: size * .433 } : undefined}
                        strokeLinearGradientColorStops={goldStops}
                        listening={false}
                      />
                      {customFrame && (
                        <Image image={customFrame} width={size} height={size} listening={false} />
                      )}
                      <Group
                        clipFunc={(ctx) => {
                          ctx.arc(size / 2, size / 2, innerSize / 2, 0, Math.PI * 2, false);
                          ctx.closePath();
                        }}
                      >
                        <Image
                          image={image}
                          x={inset}
                          y={inset}
                          width={innerSize}
                          height={innerSize}
                          crop={getTopUplineHeadCrop(image)}
                          name="upline"
                          onTap={premium || previewOnly ? undefined : () => setIsOpen(true)}
                          onClick={premium || previewOnly ? undefined : () => setIsOpen(true)}
                        />
                      </Group>
                    </Group>
                  );
                })}

  </>;

  return (
    <div
      className={`${canvasView.page} ${previewOnly ? "" : "poster-editor"} ${editing ? "poster-editing" : ""}`}
      style={previewOnly ? undefined : { overflowY: "auto" }}
      data-target-raftaar={targetFooter ? "active" : undefined}
    >
      <MembershipPrompt open={membershipOpen} service="poster" onClose={() => setMembershipOpen(false)} />
      {toast && <Toast message={toast.message} type={toast.type} />}

      {/* The footer buttons already provide space on both sides of the dots. */}
      <div className={`poster-upper ${canvasView.column} ${swipeEnabled ? "pb-0":""}`}>
        <div
          ref={stageContainerRef}
          {...slides.handlers}
          data-rankb-swipe={rankControls ? "" : undefined}
          data-rankb-mode={isRank_B ? footerMode : undefined}
          data-guide="editor-canvas"
          data-no-ui-translate="true"
          className={canvasView.frame}
          style={{
            width:
              previewOnly && previewSize ? previewSize : isReel
              ? "min(320px, 90vw, max(152px, calc((100dvh - 412px) * 0.5625)))" : CANVAS.editorDisplayWidth,
            ...(isRank_B ? {borderWidth:0} : {}),
            height: `${STAGE_HEIGHT * stageScale}px`,
            overflow: "hidden",
            touchAction: "none",
          }}
        >
          {!(isRank_B && currentFrame) && (bgStatus === "loading" || bgStatus === "retrying") &&
            !isVideoUnavailable && (
              <div
                className="absolute inset-0 z-10 overflow-hidden pointer-events-none"
                style={{
                  background:
                    "linear-gradient(135deg,#2F80EA 0%,#236FDE 48%,#1454C5 100%)",
                }}
              >
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      gap: 10,
                    }}
                  >
                    <div
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: "50%",
                        border: "3px solid rgba(255,255,255,0.15)",
                        borderTop: "3px solid #ffffff",
                        animation: "spin 0.9s linear infinite",
                      }}
                    />
                    <span
                      style={{
                        color: "#fff",
                        fontSize: 13,
                        fontWeight: 700,
                        letterSpacing: 0.5,
                      }}
                    >
                      Preparing design
                      <LoadingDots />
                    </span>
                    <SlowLoadingHint
                      delay={3500}
                      message="Your design is loading. Large templates or slower connections may take a few extra seconds. Please wait a moment."
                    />
                  </div>
                </div>
              </div>
            )}
          {!(isRank_B && currentFrame) && bgStatus === "failed" && selected?.url && !isVideoUnavailable && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-background/95 px-5 text-center">
              <p className="text-sm font-semibold text-foreground">
                Design image could not load.
              </p>
              <p className="text-xs text-muted-foreground">
                Check your connection or CDN image access.
              </p>
              <button
                type="button"
                onClick={retryBackground}
                className="rounded-xl bg-[#2F80EA] px-5 py-2.5 text-sm font-semibold text-white"
              >
                Retry image
              </button>
            </div>
          )}
          {isVideoUnavailable && (
            <div className="absolute inset-0 z-20 flex items-center justify-center bg-background px-6 text-center">
              <p className="text-[15px] font-bold text-foreground">
                No Video Available Soon
              </p>
            </div>
          )}
          <div ref={slides.live} className={isRank_B ? "rb-slide" : "contents"}>
          <div
            aria-hidden={isVideoUnavailable}
            style={{
              width: STAGE_WIDTH,
              height: STAGE_HEIGHT,
              transform: `scale(${stageScale})`,
              transformOrigin: "top left",
              visibility: isVideoUnavailable ? "hidden" : "visible",
            }}
          >
            <Stage
              ref={stageRef}
              width={STAGE_WIDTH}
              height={STAGE_HEIGHT}
              className={isRank_B ? "bg-background" : "bg-background border border-border shadow-lg"}
              onMouseDown={handleStageMouseDown}
              onTouchStart={handleStageMouseDown}
            >
              <Layer>
                <Image
                  name={isRank_B ? "rank-b-media" : undefined}
                  image={bgImage}
                  x={0}
                  y={0}
                  width={STAGE_WIDTH}
                  height={STAGE_HEIGHT}
                />

                {isThankyouRank && <Image image={tankyoubadge} {...artwork.thankYouBadge} />}
                {isClosing && <Image image={spdone} {...artwork.closingBadge} />}

                {selectedVideoUrl ? (
                  <VideoCanvas
                    onFrame={isRank_B ? onFrame : undefined}
                    src={selectedVideoUrl}
                    playing={videoPlaying}
                    width={STAGE_WIDTH}
                    height={STAGE_HEIGHT}
                    onError={() => showToast("Video failed to load.", "error")}
                    videoElRef={videoElRef}
                  />
                ) : null}

                {isRank_B ? (
                  rankArt
                ) : premium ? (
                  <BonanzaPremiumArtwork right={isRight} portrait={ImageRank} promoter={ImageProfile}
                    font={posterFont || "Arial"} portraitRef={rankImageRef} promoterRef={profileImageRef}
                    portraitFlipped={awardFlipped} promoterFlipped={footerImgFlip}
                    onFlipPortrait={previewOnly ? undefined : flipAward}
                    onFlipPromoter={previewOnly ? undefined : flipFooterPortrait}
                    plate={premiumPlate} footer={premiumFooter} name={formname} city={formcity}
                    promoterName={profileName?.toUpperCase()} designation={[designation, companyNameFrt].filter(Boolean).join(", ").toUpperCase()}
                    mobile={showMobile === "yes" ? profileMobile : ""} days={imgBonanza} family={imgBonanzafamily} />
                ) : <>
                {template.isAchievementB && <AchievementBArtwork right={isRight} name={formname || ""} city={formcity}
                  flipped={awardFlipped} onFlip={flipAward} portrait={ImageRank} sample={!rankPhoto} sticker={awardSticker} title={awardTitle} prize={awardPrize} />}
                {artwork.showRecipient && (
                  <>
                    <Text {...artwork.recipientName} text={`${formname.toUpperCase() || ActualProfilename}`} />
                    <Text {...artwork.recipientCity} text={mlmForm?.achiever?.city ? "FROM/" + formcity.toUpperCase() : formcity} />
                  </>
                )}
                {isWelcome && <Image image={Imagel2} {...artwork.welcomeLogo} />}

                {template.isTrendingMotivation && (
                  <TrendingMotivationArtwork right={isRight} photo={ImageProfile} photoRef={profileImageRef}
                    flipped={footerImgFlip} onFlip={previewOnly ? undefined : flipFooterPortrait}
                    badge={motivationBadge} name={profileName.toUpperCase()}
                    designation={[designation, companyNameFrt].filter(Boolean).join(", ").toUpperCase()}
                    mobile={showMobile === "yes" ? profileMobile : ""} />
                )}
                {/* The photo's side changes its position only. Mirror on an
                    explicit tap, using the fitted width for the pivot. */}
                {profileBox && (
                  <Portrait name={isThankyouRank || Template_Type === "ThankYou_Birthday_Anniversary"
                      ? "thank-you-portrait" : "motivation-portrait"}
                    nodeRef={profileImageRef} image={renderedProfileImage}
                    box={profileBox} trimSides={false} flipped={footerImgFlip}
                    onFlip={previewOnly ? undefined : flipFooterPortrait} />
                )}
                {artwork.showProfile && !profileBox && !template.isTrendingMotivation && (
                  <Image
                    ref={profileImageRef}
                    image={renderedProfileImage}
                    {...artwork.profile}
                    scaleX={profileAttrs.scaleX}
                    offsetX={profileAttrs.scaleX < 0 ? artwork.profile.width : 0}
                    scaleY={profileAttrs.scaleY}
                    offsetY={profileAttrs.offsetY}
                    onClick={handleImageClick("profile")}
                    onTap={handleImageClick("profile")}
                  />
                )}
                {artwork.showRankImage && (
                  <Image
                    ref={rankImageRef}
                    image={isMeeting ? ImageChief : ImageRank}
                    {...rankAttrs}
                    crop={guideCrop}
                    filters={isWelcomeClosing ? [FadeBottomFilter] : [FadeEdgesFilter]}
                    onClick={handleImageClick("rank")}
                    onTap={handleImageClick("rank")}
                  />
                )}
                {artwork.showSticker && (
                  <Image ref={stickerImageRef} image={Sticker} {...stickerAttrs} />
                )}
                {isRank && <Image image={rankbadge} {...artwork.rankBadge} />}
                {isBonanza && <Image image={imgBonanza} {...artwork.bonanza} />}
                {isBonanza && <Image image={imgBonanzafamily} {...artwork.bonanzaFamily} />}
                {isTraining && <Image image={imgTraining} {...artwork.training} />}
                {isMeeting && <Image image={imgMeeting} {...artwork.meeting} />}
                {isTraining && <Text {...artwork.trainingDate} {...addField(mlmForm?.selectedDate)} text={String(trainingDate?.toUpperCase() || "")} />}
                {isAchievement && <Text {...artwork.achievementName} {...addField(achievementForm?.name)} fontSize={achievementForm?.name ? artwork.achievementName.fontSize : fs(9)} text={AchiveName.toUpperCase()} />}
                {isIncome && <Text {...artwork.incomePeriod} {...addField(incomeFormData?.noOfDay)} fontSize={incomeFormData?.noOfDay ? artwork.incomePeriod.fontSize : fs(10)} text={incomeFormData?.noOfDay ? `${incomeDay} ${incomeType.toUpperCase()}` : incomeDay} />}
                {isRank && <Image image={tripbadge} {...artwork.tripBadge} />}

                {artwork.showAmount && (
                  <GoldenAmountImages
                    stageWidth={STAGE_WIDTH}
                    amountText={amountText}
                    digitImageMap={digitImageMap}
                    {...artwork.amount}
                  />
                )}
                {isAchievement && (
                  <>
                    <Image image={Imagef1} {...artwork.achievementFeatures[0]} />
                    <Image image={Imagef2} {...artwork.achievementFeatures[1]} />
                    <Image image={Imagef3} {...artwork.achievementFeatures[2]} />
                    <Group {...artwork.achievementGroup}>
                      <Image image={MainAchieveImage} {...artwork.achievementImage} />
                      <Image image={AchiveFrame} {...artwork.achievementFrame} />
                    </Group>
                  </>
                )}

                {meetingLayout && (
                  <>
                    <Text {...meetingLayout.chiefName} text={meetingData?.chiefName.toUpperCase()} />
                    <Text {...meetingLayout.chiefDesignation} text={meetingData?.chiefDesignation.toUpperCase()} />
                    <Group {...meetingLayout.scheduleGroup}>
                      <Text {...meetingLayout.date} {...addField(meeting?.date)} text={meetingData?.date} />
                      <Text {...meetingLayout.time} {...addField(meeting?.time)} text={meetingData?.time} />
                    </Group>
                    {meetingLayout.showHost && (
                      <Group {...meetingLayout.hostGroup}>
                        <Text {...meetingLayout.hostName} text={meetingData?.hostName.toUpperCase()} />
                        <Text {...meetingLayout.hostDesignation} text={ActualDesignation} />
                        {showMobile === "yes" && (
                          <Text {...meetingLayout.hostMobile} text={contactNumber} />
                        )}
                      </Group>
                    )}
                  </>
                )}

                {swipeEnabled ? (
                  <FooterTrack key={selectedFooterFrame.id} container={stageContainerRef}
                    width={STAGE_WIDTH} height={STAGE_HEIGHT} startY={footerFrameLayout.y}
                    frames={footerFrames} index={footerIndex} select={onSelectFooter}
                    currentImage={Imagefooter} suppressTap={suppressFooterTap}
                    onSwipe={() => setSwipeLearned(true)}>
                    {renderFooter}
                  </FooterTrack>
                ) : renderFooter(Imagefooter, true)}
                </>}

                {meetingLayout && (
                  <>
                    <Text {...meetingLayout.team} {...addField(meeting?.teamName)} text={meetingData?.teamName.toUpperCase()} />
                    <Group {...meetingLayout.venue.group}>
                      <Image
                        {...meetingLayout.venue.icon}
                        image={meetingLayout.venue.iconName ? meetingIcons[meetingLayout.venue.iconName] : null}
                      />
                      {meetingLayout.venue.lines.map(({ field, props }) => (
                        <Text key={field} {...props} {...addField(meeting?.[field])} text={meetingData?.[field]} />
                      ))}
                    </Group>
                    {meetingLayout.showContact && showMobile === "yes" && (
                      <Group {...meetingLayout.contactGroup}>
                        <Text {...meetingLayout.contactLabel} text="For More Details Contact On :-" />
                        <Text {...meetingLayout.contactMobile} text={contactNumber} />
                      </Group>
                    )}
                  </>
                )}

                {/* Draw above the body so tall portraits cannot cover the header. */}
                {headerArtwork}

                <Transformer
                  ref={transformerRef}
                  keepRatio={false}
                  rotateEnabled={false}
                  resizeEnabled={false}
                  borderEnabled={false}
                  boundBoxFunc={boundBoxFunc}
                  enabledAnchors={[]}
                />
              </Layer>
            </Stage>
          </div>

          </div>
          {rankControls && <canvas aria-hidden="true" className="rb-bitmap" ref={slides.bitmap} hidden/>}
          {(swipeEnabled || (rankControls && !rankGuideDone)) && !editing && !swipeLearned && <GestureHand className="footer-swipe-hand" key={footerKey} />}
          {/* Editor-only DOM hints: not children of Konva Stage, so never exported. */}
          {!previewOnly && (!isRank_B || !rankGuideDone) && !isVideoUnavailable && !!(bgImage || selectedVideoUrl) && (
            <div
              className="absolute inset-0 z-[15] pointer-events-none"
              aria-hidden="true"
            >
              {hasRankPhoto && !dismissedFlipHints.rank && rankHint && (
                <FlipTapHint target="rank"
                  position={isRank_B ? {x:(boxes.portrait.x+boxes.portrait.width/2)/REEL_RATIO,
                    y:(boxes.portrait.y+boxes.portrait.height*.60)*320/boxes.h} : rankHint}
                  {...FLIP_HINTS.rank}
                />
              )}

              {!companyOnly && hasProfilePhoto && !dismissedFlipHints.profile && (isRank_B || flipHintPositions.profile) && (
                <FlipTapHint target="profile"
                  position={isRank_B ? {x:(activeBoxes.promoter.x+activeBoxes.promoter.width/2)/REEL_RATIO,
                    y:(boxes.h-activeBoxes.promoter.height*.60)*320/boxes.h} : flipHintPositions.profile}
                  {...FLIP_HINTS.profile}
                />
              )}
            </div>
          )}

          {isRank_B && !previewOnly && !editing && selected && !isVideoUnavailable && (
            <RankBHints boxes={activeBoxes} details={details} photo={rankPhoto} amount={amountText}
              addProfile={!companyOnly && !profilePhoto} />
          )}
          {!isRank_B && details.hasSalesForm && !previewOnly && !editing && !details.complete && selected && !isVideoUnavailable && (
            <PosterHints details={details} template={template} artwork={artwork} right={isRight}
              meetingLayout={meetingLayout} plate={premiumPlate} footer={premiumFooter} scale={stageScale}
              hasPhoto={isAchievement ? !!achievementForm?.mainImage : !!rankPhoto} amount={amountText} award={award}
              portrait={template.isAchievementB ? awardPortrait : rankAttrs} />
          )}
          {selectedVideoUrl && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <button
                onClick={() => {
                  setVideoPlaying((p) => !p);
                }}
                title={videoPlaying ? "Pause" : "Play"}
                className="pointer-events-auto w-14 h-14 rounded-full bg-black/45 backdrop-blur-sm text-white flex items-center justify-center shadow-lg transition-all active:scale-90 hover:bg-black/60"
              >
                {videoPlaying ? (
                  <svg
                    width="22"
                    height="22"
                    viewBox="0 0 24 24"
                    fill="currentColor"
                  >
                    <rect x="6" y="5" width="4" height="14" rx="1" />
                    <rect x="14" y="5" width="4" height="14" rx="1" />
                  </svg>
                ) : (
                  <svg
                    width="24"
                    height="24"
                    viewBox="0 0 24 24"
                    fill="currentColor"
                  >
                    <path d="M8 5v14l11-7z" />
                  </svg>
                )}
              </button>
            </div>
          )}
        </div>
        {!previewOnly && !editing && details.complete && premium && !premiumReady && (
          <div className="text-center text-sm" role="status">
            {!premiumFooterUrl || !premiumPlateUrl ? "This design is missing its footer or name badge. Choose another design." :
              premiumFooterStatus === "failed" || premiumPlateStatus === "failed" ?
                <button onClick={() => { if (premiumFooterStatus === "failed") retryPremiumFooter(); if (premiumPlateStatus === "failed") retryPremiumPlate(); }}>Retry artwork</button> :
              !mlmForm?.achiever?.image || rankImageStatus === "failed" ? <button onClick={() => details.open()}>Choose achiever photo</button> :
              [daysStatus, familyStatus].includes("failed") ? "Trip artwork could not load. Reopen the design to retry." :
              profileStatus === "failed" ? "Choose your profile photo again." : "Preparing poster…"}
          </div>
        )}
        {!previewOnly && !editing && details.complete && template.isTrendingMotivation && !motivationReady && (
          <div className="text-center text-sm" role="status">
            {!motivationBadgeUrl ? "This design is missing its badge. Choose another design." :
              motivationBadgeStatus === "failed" ? <button onClick={retryMotivationBadge}>Retry badge</button> :
              !profileImageSources.length || profileStatus === "failed" ? "Choose a profile photo to finish this design." :
              "Preparing poster…"}
          </div>
        )}
        {!previewOnly && !editing && details.complete && template.isAchievementB && !awardReady && (
          <div className="text-center text-sm" role="status">
            {[titleStatus, prizeStatus, stickerStatus, footerStatus].includes("failed") ?
              <button onClick={() => { if (titleStatus === "failed") retryTitle(); if (prizeStatus === "failed") retryPrize(); if (stickerStatus === "failed") retrySticker(); if (footerStatus === "failed") retryFooter(); }}>Retry achievement artwork</button> :
              rankImageStatus === "failed" ? <button onClick={() => details.open()}>Choose achiever photo again</button> :
              !award ? <button onClick={() => details.open()}>Choose achievement</button> :
              "Preparing achievement poster…"}
          </div>
        )}
        {rankControls && <div className="flex items-center justify-center pt-1">
          {slides.controls}
        </div>}
        {!previewOnly && stripBroken && <div role="status" className="text-center text-xs">
          Showing Original. <button type="button" className="underline" onClick={retryStrip}>Retry footer</button>
        </div>}
        {!previewOnly && waiting?.[2]==="failed" && <div role="status" className="text-center text-xs text-rose-600">
          Could not load {waiting[3]}.
        </div>}
        {swipeEnabled && <FooterDots frames={footerFrames} index={footerIndex} select={onSelectFooter} />}
      </div>

      {!previewOnly && (
        <>
          {isAmountModalOpen && (
            <AmountStylePicker
              amountPatternId={amountPatternId}
              onSelect={setAmountPatternId}
              onClose={() => setIsAmountModalOpen(false)}
            />
          )}

          {editing && (
            <DetailsForm tile={details.tile} initial={details.sheet.initial} profileImage={realPhoto}
              showMobile={showMobile === "yes"} requested={details.sheet.requested}
              onApply={details.save} onPreview={details.preview}/>
          )}
          <div className="poster-lower flex w-full lg:w-1/3 items-center justify-between gap-3 px-4 pb-1 flex-shrink-0">
            <div
              className="flex min-w-0 flex-1 items-center gap-3 overflow-x-auto hide-scrollbar"
              data-guide="editor-photos"
            >
              {(mlmProfile?.profileImageURLs || []).map((img, index) => {
                const isActive = middaleImage === img;
                return (
                  <button
                    key={`${img}-${index}`}
                    type="button"
                    onClick={() => {
                      setmiddaleImage(img);
                      if (details.personal && details.saved.contact.image) {
                        details.save({...details.saved, contact:{...details.saved.contact, image:null}});
                      }
                    }}
                    className={`h-[38px] w-[38px] flex-shrink-0 overflow-hidden rounded-[5px] border bg-transparent p-[2px] transition-all ${isActive
                      ? "border-[#2F80EA] ring-1 ring-[#2F80EA]/20"
                      : "border-[#D6DCE8] dark:border-[#40506A]"
                      }`}
                  >
                    <img
                      src={img}
                      alt="profile option"
                      className="h-full w-full object-contain"
                    />
                  </button>
                );
              })}
            </div>

            <div className="flex flex-shrink-0 items-center gap-2">
              <button
                data-guide="editor-music"
                title={
                  selectedMusic
                    ? `Music: ${selectedMusic.name}`
                    : "Add background music"
                }
                onClick={() => setMusicModalOpen(true)}
                className="relative flex h-11 w-11 items-center justify-center rounded-full bg-[#2F80EA] text-white shadow-[0_10px_22px_rgba(44,115,232,0.28)] transition-transform active:scale-95"
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M9 18V5l12-2v13" />
                  <circle cx="6" cy="18" r="3" />
                  <circle cx="18" cy="16" r="3" />
                </svg>
                {selectedMusic && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-white text-[#2F80EA] shadow-sm">
                    <svg
                      width="9"
                      height="9"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  </span>
                )}
              </button>

              <button
                data-guide="editor-download"
                type="button"
                title="Download"
                aria-label="Download"
                onClick={openDownload}
                aria-busy={checkingPoster}
                disabled={!selected || exportLoading || musicExporting || checkingPoster || isVideoUnavailable || (details.complete && !canExport)}
                className="flex h-11 w-11 items-center justify-center rounded-full bg-[#2F80EA] text-white shadow-[0_10px_22px_rgba(44,115,232,0.28)] transition-transform active:scale-95 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <svg
                  width="19"
                  height="19"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M12 3v11" />
                  <path d="m7.5 10.5 4.5 4.5 4.5-4.5" />
                  <path d="M5 20h14" />
                </svg>
              </button>
            </div>
          </div>

          <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>

          {musicModalOpen && (
            <MusicPicker
              selectedMusic={selectedMusic}
              onClose={() => setMusicModalOpen(false)}
              onRemove={handleRemoveMusic}
              library={{
                tracks: firestoreAudios,
                loading: audioLoading,
                loadingTrackId: presetLoadingUrl,
                search: audioSearch,
                category: audioCategory,
                listRef: audioListRef,
                onSearchChange: handleAudioSearchChange,
                onCategoryChange: setAudioCategory,
                onScroll: handleAudioListScroll,
                onSelect: handleSelectFirestoreTrack,
              }}
              playback={{
                playerRef: audioPlayerRef,
                trackId: playingAudioId,
                onPlay: handlePlayAudio,
                onEnded: () => setPlayingAudioId(null),
              }}
              upload={{
                busy: deviceLoading,
                progress: audioUploadProgress,
                onBrowse: () => musicInputRef.current?.click(),
              }}
            />
          )}

          {/* Hidden music file input — triggered by the compact music toggle near the download button */}
          <input
            ref={musicInputRef}
            type="file"
            accept="audio/*"
            style={{ display: "none" }}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                const result = validateUploadFile(file, "audio");
                if (!result.valid) {
                  showToast(result.error || "Invalid audio file.", "error");
                } else {
                  handleDeviceMusic(file);
                }
              }
              e.target.value = "";
            }}
          />

          {videoExporting && (
            <ExportProgress mode="recording" percent={displayProgress} label={progressLabel} />
          )}
          {musicExporting && (
            <ExportProgress mode="music" percent={displayProgress} label={progressLabel} logs={progressLogs} />
          )}

          <div inert={exportLoading || musicExporting} className="poster-lower w-full lg:w-1/3 flex-1 min-h-[148px] flex flex-col overflow-hidden">
            <ListOfTemplates
              selected={selected}
              setSelected={setSelected}
              onTabChange={setActiveTabFromList}
              hostMode={isMeeting ? details.applied?.meeting?.hostMode : undefined}
              closingUnit={isClosing ? details.applied?.closing : undefined}
            />
          </div>

          {/* Download action is available as the round icon beside Music. */}

          {/* ── Caption modal ───────────────────────────────────────────── */}
          <CaptionModal
            key={String(captionModalOpen)}
            isOpen={captionModalOpen}
            onClose={() => setCaptionModalOpen(false)}
            designOptions={captionModalOpen && isRank_B ? <RankBDownload
              art={rankArt} header={headerArtwork} background={currentFrame ? videoElRef.current : bgImage}
              reel={isReel} modes={modes} index={choice} height={STAGE_HEIGHT}
              select={i=>{if(!exportInProgressRef.current){choose(i);setSwipeLearned(true);}}}
            /> : null}
            designKey={isRank_B ? footerMode : ""}
            downloadBlocked={isRank_B && (!canExport || checkingPoster || headerLoading)}
            onDownload={activeExportFn}
            achieverInfo={
              isRank || isBonanza
                ? {
                  name: formname,
                  city: formcity,
                  amount: amountText,
                  rankname: selll?.Subtype,
                  selectType: selll?.type,
                  fromwish: companyOnly ? company : ActualProfilename,
                  formdesignation: companyOnly ? "" : ActualDesignation,
                  formmobile: isRank_B ? (!companyOnly && showMobile === "yes" ? profileMobile : "") : mlmProfile?.mobile,
                }
                : null
            }
            companyName={mlmProfile?.companyName || ""}
          />
        </>
      )}
    </div>
  );
}

export default GeneralEditPage;
