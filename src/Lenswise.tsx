import React, { useState, useMemo, useEffect } from "react";
import {
  Slider,
  SliderTrack,
  SliderFilledTrack,
  SliderThumb,
  SliderMark,
  Box,
  Flex,
  Text,
  Select,
  Button,
  Radio,
  Stack,
  RadioGroup,
  Icon,
  Wrap,
  WrapItem,
  Divider,
  SimpleGrid,
  Badge,
  IconButton,
  useColorMode,
  useColorModeValue,
  useBreakpointValue,
  Tooltip,
  Checkbox,
  Input,
  Heading,
  HStack,
  useToast,
} from "@chakra-ui/react";
import {
  TbRuler,
  TbAperture,
  TbZoomIn,
  TbUser,
} from "react-icons/tb";
import { FiGithub, FiInstagram, FiGlobe, FiDownload, FiCamera, FiSun, FiMoon, FiShare2, FiRotateCcw } from "react-icons/fi";
import { toImperial, toMetric } from "./lib/units";
import { buildNativeSelectStyles } from "./lib/nativeSelect";
import { BRANDS, CAMERAS, lensesForCamera, maxApertureAt, logProfilesFor } from "./data/cameras";
import { DICT, LANGUAGES, fill, loadLang, saveLang, type Lang } from "./i18n/translations";

import SideView from "./components/SideView";
import Viewfinder from "./components/Viewfinder";
import { SUBJECTS, SUBJECT_GROUPS } from "./data/subjects";
import { CIRCLES_OF_CONFUSION } from "./data/sensors";
import { extraFor } from "./i18n/extra";
import { tpl } from "./components/ui";
import CompareCard from "./components/CompareCard";
import { SavedSetups, FocusStackCard, AstroCard, type Snapshot } from "./components/Tools";
import { blurDisc } from "./lib/optics";
import {
  SCENES,
  SCENE_LABELS,
  SHUTTER_SPEEDS,
  ISOS,
  WB_MODES,
  type WbMode,
  formatShutter,
  cameraEV,
  correctShutter,
  nearestShutter,
  whiteBalanceKelvin,
  colorCast,
  VIDEO_SYSTEMS,
  type VideoSystem,
  videoShutters,
  shutter180,
  isFlickerSafe,
  autoIso,
  ND_FILTERS,
  CPL_LOSS,
  pickNd,
  nearestIso,
} from "./lib/exposure";

import Telephoto from "./assets/lens-telephoto.png";
import Fisheye from "./assets/lens-fisheye.png";

const COMMON_SETUPS: {
  name: string;
  focalLength: number;
  aperture: number;
  idealDistance: number;
  sensor: string;
}[] = [
  {
    name: "Webcam",
    focalLength: 3.6,
    aperture: 2.8,
    idealDistance: 36,
    sensor: "Webcam",
  },
  {
    name: "Smartphone",
    focalLength: 4.3,
    aperture: 2.0,
    idealDistance: 36,
    sensor: "Smartphone",
  },
  {
    name: "APS-C - 35mm",
    focalLength: 35,
    aperture: 1.8,
    idealDistance: 72,
    sensor: "APS-C",
  },
  {
    name: "FF - 28mm",
    focalLength: 28,
    aperture: 1.4,
    idealDistance: 48,
    sensor: "35mm (full frame)",
  },
  {
    name: "FF - 35mm",
    focalLength: 35,
    aperture: 1.4,
    idealDistance: 60,
    sensor: "35mm (full frame)",
  },
  {
    name: "FF - 50mm",
    focalLength: 50,
    aperture: 1.8,
    idealDistance: 72,
    sensor: "35mm (full frame)",
  },
  {
    name: "FF - 70mm",
    focalLength: 70,
    aperture: 2.8,
    idealDistance: 96,
    sensor: "35mm (full frame)",
  },
  {
    name: "GFX - 80mm",
    focalLength: 80,
    aperture: 1.7,
    idealDistance: 96,
    sensor: "44x33 (Medium Format)",
  },
  {
    name: "FF - 85mm",
    focalLength: 85,
    aperture: 1.4,
    idealDistance: 84,
    sensor: "35mm (full frame)",
  },
  {
    name: "FF - 135mm",
    focalLength: 135,
    aperture: 2,
    idealDistance: 144,
    sensor: "35mm (full frame)",
  },
  {
    name: "MFT - 25mm",
    focalLength: 25,
    aperture: 1.4,
    idealDistance: 60,
    sensor: "Micro Four Thirds",
  },
  {
    name: "Macro - 100mm",
    focalLength: 100,
    aperture: 8,
    idealDistance: 12,
    sensor: "35mm (full frame)",
  },
  {
    name: "6x6 - 80mm",
    focalLength: 80,
    aperture: 2.8,
    idealDistance: 90,
    sensor: "6x6 (Medium Format)",
  },
  {
    name: "6x7 - 80mm",
    focalLength: 80,
    aperture: 2.8,
    idealDistance: 80,
    sensor: "6x7 (Medium Format)",
  },
];

const SYSTEMS = ["Metric", "Imperial"] as const;

// ── Shareable URL state (#d=72&f=50&a=1.8&s=...&sub=...&u=...)
function readHash(): URLSearchParams {
  try {
    return new URLSearchParams(window.location.hash.replace(/^#/, ""));
  } catch {
    return new URLSearchParams();
  }
}
const INITIAL = readHash();
function hashNum(key: string, fallback: number, min: number, max: number) {
  const v = Number(INITIAL.get(key));
  return Number.isFinite(v) && INITIAL.has(key) ? Math.min(Math.max(v, min), max) : fallback;
}
function hashStr<T extends string>(key: string, fallback: T, ok: (v: string) => boolean): T {
  const v = INITIAL.get(key);
  return v && ok(v) ? (v as T) : fallback;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function Lenswise() {
  const [distanceToSubjectInInches, setDistanceToSubjectInInches] =
    useState(() => hashNum("d", 72, 10, 400));
  const [focalLengthInMillimeters, setFocalLengthInMillimeters] = useState(() =>
    hashNum("f", 50, 3, 400)
  );
  const [aperture, setAperture] = useState(() => hashNum("a", 1.8, 0.8, 22));
  const [subject, setSubject] = useState(() =>
    hashStr<string>("sub", "Human", (v) => v in SUBJECTS)
  );
  const [system, setSystem] = useState<(typeof SYSTEMS)[number]>(() =>
    hashStr("u", "Metric", (v) => (SYSTEMS as readonly string[]).includes(v))
  );
  const [sensor, setSensor] = useState(() =>
    hashStr<string>("s", "35mm (full frame)", (v) => v === "Custom" || v in CIRCLES_OF_CONFUSION)
  );
  const [customSensorWidth, setCustomSensorWidth] = useState(() => hashNum("sw", 36, 1, 120));
  const [customSensorHeight, setCustomSensorHeight] = useState(() => hashNum("sh", 24, 1, 120));
  const toast = useToast();

  // Viewfinder background + bokeh
  const [bgOffset, setBgOffset] = useState(() => hashNum("bg", 180, 12, 2000)); // inches behind subject
  const [blades, setBlades] = useState(0);
  const [catsEye, setCatsEye] = useState(false);

  // PWA install prompt
  type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<unknown> };
  const [installEvt, setInstallEvt] = useState<InstallEvent | null>(null);
  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstallEvt(e as InstallEvent);
    };
    const onInstalled = () => setInstallEvt(null);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  // Page backdrop (remembered per browser)
  const BACKDROPS = ["plain", "grid", "dots", "lines", "paper"] as const;
  type Backdrop = (typeof BACKDROPS)[number];
  const [backdrop, setBackdrop] = useState<Backdrop>(() => {
    try {
      const v = localStorage.getItem("lenswise-backdrop");
      return (BACKDROPS as readonly string[]).includes(v ?? "") ? (v as Backdrop) : "grid";
    } catch {
      return "grid";
    }
  });
  useEffect(() => {
    document.body.dataset.backdrop = backdrop;
    try {
      localStorage.setItem("lenswise-backdrop", backdrop);
    } catch {
      /* private mode */
    }
  }, [backdrop]);

  const { colorMode, toggleColorMode } = useColorMode();
  const [lang, setLangState] = useState<Lang>(loadLang);
  const t = DICT[lang];
  const x = extraFor(lang);
  const setLang = (l: Lang) => {
    setLangState(l);
    saveLang(l);
    document.documentElement.lang = l;
  };
  const sensorName = (k: string) => t.sensors[k] ?? k;

  const [cameraId, setCameraId] = useState("");
  const [lensId, setLensId] = useState("");
  const camera = CAMERAS.find((c) => c.id === cameraId);
  const cameraLenses = lensesForCamera(camera);
  const lens = cameraLenses.find((l) => l.id === lensId);
  const isPrime = !!lens && lens.minFocal === lens.maxFocal;
  const focalMin = lens && !isPrime ? lens.minFocal : 3;
  const focalMax = lens && !isPrime ? lens.maxFocal : 400;
  const apertureMin = lens ? maxApertureAt(lens, focalLengthInMillimeters) : 0.8;

  const resetGear = () => {
    setCameraId("");
    setLensId("");
  };
  const selectCamera = (id: string) => {
    setCameraId(id);
    setLensId("");
    const cam = CAMERAS.find((c) => c.id === id);
    if (!cam) return;
    setSensor(cam.sensor);
    if (cam.fixedLens) {
      const first = lensesForCamera(cam)[0];
      if (first) applyLens(first);
    }
  };
  const applyLens = (l: (typeof cameraLenses)[number]) => {
    setLensId(l.id);
    if (l.sensor) setSensor(l.sensor);
    const f = clamp(focalLengthInMillimeters, l.minFocal, l.maxFocal);
    setFocalLengthInMillimeters(f);
    if (l.fixedAperture) setAperture(maxApertureAt(l, f));
    else setAperture((a) => Math.max(a, maxApertureAt(l, f)));
  };
  const selectLens = (id: string) => {
    const l = cameraLenses.find((x) => x.id === id);
    if (!l) {
      setLensId("");
      return;
    }
    applyLens(l);
  };
  const focalMarks = (() => {
    const std = [14, 28, 35, 50, 70, 85, 100, 135, 155, 200];
    if (!lens || isPrime) return std;
    const gap = (focalMax - focalMin) / 10;
    const inner = std.filter(
      (v) => v > focalMin + gap && v < focalMax - gap
    );
    return [focalMin, ...inner, focalMax];
  })();
  const changeFocal = (f: number) => {
    setFocalLengthInMillimeters(f);
    if (lens) setAperture((a) => Math.max(a, maxApertureAt(lens, f)));
  };
  const subjectName = (k: string) => t.subjects[k] ?? x.subjects[k] ?? k;

  const convertUnits = system === "Imperial" ? toImperial : toMetric;

  const distanceToSubjectInMM = distanceToSubjectInInches * 25.4;

  const isCustomSensor = sensor === "Custom";
const customCocCalculated = Math.sqrt(customSensorWidth ** 2 + customSensorHeight ** 2) / 1500;
const circleOfConfusionInMillimeters = isCustomSensor
  ? customCocCalculated
  : CIRCLES_OF_CONFUSION[sensor].coc;
const cropFactor = isCustomSensor
  ? 43.27 / Math.sqrt(customSensorWidth ** 2 + customSensorHeight ** 2)
  : CIRCLES_OF_CONFUSION[sensor].cropFactor;

  const hyperFocalDistanceInMM =
    focalLengthInMillimeters +
    (focalLengthInMillimeters * focalLengthInMillimeters) /
      (aperture * circleOfConfusionInMillimeters);
  const depthOfFieldFarLimitInMM =
    (hyperFocalDistanceInMM * distanceToSubjectInMM) /
    (hyperFocalDistanceInMM -
      (distanceToSubjectInMM - focalLengthInMillimeters));
  const depthOfFieldNearLimitInMM =
    (hyperFocalDistanceInMM * distanceToSubjectInMM) /
    (hyperFocalDistanceInMM +
      (distanceToSubjectInMM - focalLengthInMillimeters));

  const farDistanceInInches = 360;
  const nearFocalPointInInches = clamp(
    depthOfFieldNearLimitInMM / 25.4,
    0,
    farDistanceInInches
  );
  let farFocalPointInInches = clamp(
    depthOfFieldFarLimitInMM / 25.4,
    0,
    farDistanceInInches
  );
  if (farFocalPointInInches < nearFocalPointInInches) {
    farFocalPointInInches = farDistanceInInches;
  }

  const sensorHeight = isCustomSensor
  ? customSensorHeight
  : CIRCLES_OF_CONFUSION[sensor].sensorHeight;
  const verticalFieldOfView =
    (2 * Math.atan(sensorHeight / 2 / focalLengthInMillimeters) * 180) /
    Math.PI;

  // ── Derived photography values
  const hyperFocalDistanceInInches = hyperFocalDistanceInMM / 25.4;
  const isInfinityFar =
    depthOfFieldFarLimitInMM / 25.4 > farDistanceInInches ||
    depthOfFieldFarLimitInMM <= 0;
  const totalDofInches = farFocalPointInInches - nearFocalPointInInches;
  const canSetHyperfocal = hyperFocalDistanceInInches <= farDistanceInInches;

  // 35mm equivalent focal length (only relevant when not on full frame)
  const equivalentFocalLength = Math.round(
    focalLengthInMillimeters * cropFactor
  );

  // Diffraction: airy disk (0.001342 × N mm) should not exceed CoC
  const diffractionLimitFStop =
    circleOfConfusionInMillimeters / 0.001342;
  const hasDiffractionRisk = aperture > diffractionLimitFStop;

  // DoF use-case character based on total depth
  const totalDofFeet = totalDofInches / 12;
  const dofCharacter =
    totalDofFeet < 0.5
      ? { label: t.categories.macro, color: "purple" }
      : totalDofFeet < 3
      ? { label: t.categories.portrait, color: "blue" }
      : totalDofFeet < 10
      ? { label: t.categories.group, color: "teal" }
      : totalDofFeet < 30
      ? { label: t.categories.street, color: "green" }
      : { label: t.categories.landscape, color: "gray" };

  // ── Light & exposure
  const [sceneId, setSceneId] = useState("golden");
  const scene = SCENES.find((x) => x.id === sceneId) ?? SCENES[0];
  const [lightBoost, setLightBoost] = useState(0);
  const [lightK, setLightK] = useState(scene.kelvin);
  const [expMode, setExpMode] = useState<"M" | "A">("M");
  const [shutterM, setShutterM] = useState(1 / 500);
  const [iso, setIso] = useState(100);
  const [wbMode, setWbMode] = useState<WbMode>("auto");
  const [wbManualK, setWbManualK] = useState(5500);
  const [shootMode, setShootMode] = useState<"photo" | "video">("photo");
  const [vSystem, setVSystem] = useState<VideoSystem>("PAL");
  const [fps, setFps] = useState(25);
  const [vShutter, setVShutter] = useState(1 / 50);
  const [isoAuto, setIsoAuto] = useState(true);
  const isVideo = shootMode === "video";
  const [ndId, setNdId] = useState("none");
  const [vndStops, setVndStops] = useState(3);
  const [cplOn, setCplOn] = useState(false);
  const [cplRot, setCplRot] = useState(90);
  const [uvOn, setUvOn] = useState(false);
  const ndFilter = ND_FILTERS.find((n) => n.id === ndId) ?? ND_FILTERS[0];
  const ndStops = ndId === "vnd" ? vndStops : ndFilter.stops;
  const filterStops = ndStops + (cplOn ? CPL_LOSS : 0);
  const cplEffect = cplOn ? Math.pow(Math.sin((cplRot * Math.PI) / 180), 2) : 0;
  const filterTag = [
    ndId === "vnd" ? `VND ${vndStops}` : ndId !== "none" ? ndFilter.label : "",
    cplOn ? "CPL" : "",
    uvOn ? "UV" : "",
  ].filter(Boolean).join(" · ");
  const sceneEV = scene.ev + lightBoost - filterStops;
  const [profileId, setProfileId] = useState("standard");
  const [lutPreview, setLutPreview] = useState(false);
  const logProfiles = logProfilesFor(camera);
  const logProfile = logProfiles.find((p) => p.id === profileId);
  const isLog = !!logProfile;
  const minIso = logProfile ? logProfile.minIso : 100;
  const shutter = isVideo
    ? vShutter
    : expMode === "A"
    ? clamp(correctShutter(sceneEV, aperture, iso), 1 / 8000, 30)
    : shutterM;
  const autoIsoResult = autoIso(sceneEV, aperture, shutter, minIso);
  const useAutoIso = isVideo && isoAuto;
  const effIso = useAutoIso ? autoIsoResult.iso : Math.max(iso, minIso);
  const isoLabel = useAutoIso ? `AUTO ${autoIsoResult.display}` : String(iso);
  const exposureDelta = sceneEV - cameraEV(aperture, shutter, effIso);
  const mainsHz = VIDEO_SYSTEMS[vSystem].mainsHz;
  const flickerRisk =
    isVideo && scene.palette.indoor && !isFlickerSafe(shutter, mainsHz);
  const ideal180 = shutter180(vSystem, fps);
  const autoExposeNow = () => {
    // light available before any ND (CPL stays as chosen)
    const baseEV = scene.ev + lightBoost - (cplOn ? CPL_LOSS : 0);
    if (isVideo) {
      const over = baseEV - cameraEV(aperture, shutter, 100);
      const nd = pickNd(over);
      setNdId(nd.id);
      if (!isoAuto) setIso(nearestIso(100 * Math.pow(2, nd.stops - over), minIso));
      return;
    }
    let ev = baseEV - (ndId === "vnd" ? vndStops : ndFilter.stops);
    let t = correctShutter(ev, aperture, iso);
    if (t < 1 / 8000) {
      const nd = pickNd(Math.log2(1 / 8000 / t) + ndStops);
      setNdId(nd.id);
      ev = baseEV - nd.stops;
      t = correctShutter(ev, aperture, iso);
    }
    setShutterM(nearestShutter(t));
  };
  const changeVideo = (sys: VideoSystem, rate: number) => {
    setVSystem(sys);
    setFps(rate);
    setVShutter(shutter180(sys, rate));
  };
  const wbK = whiteBalanceKelvin(wbMode, lightK, wbManualK);
  const cast = colorCast(lightK, wbK);
  const grain = Math.min(
    0.45,
    Math.max(0, Math.log2(effIso / 100)) * 0.045 * Math.sqrt(cropFactor)
  );
  const shakeLimit = Math.round(focalLengthInMillimeters * cropFactor);
  const hasShakeRisk = !isVideo && shutter > 1 / shakeLimit;
  const selectScene = (id: string) => {
    setSceneId(id);
    const sc = SCENES.find((x) => x.id === id);
    if (sc) setLightK(sc.kelvin);
    setLightBoost(0);
  };

  // ── Theme-aware colors 
  const cardBg = useColorModeValue("white", "ink.800");
  const subtleBg = useColorModeValue("ink.50", "ink.750");
  const borderColor = useColorModeValue("ink.200", "whiteAlpha.100");
  const mutedText = useColorModeValue("ink.500", "ink.400");
  const strongText = useColorModeValue("ink.900", "white");
  const topBarBg = useColorModeValue("rgba(247,248,250,0.78)", "rgba(9,12,18,0.72)");
  const graphicTextColor = useColorModeValue("#1A202C", "#F7FAFC");
  const nativeSelectStyles = buildNativeSelectStyles(colorMode);

  // Reusable card + section header styles
  const cardProps = {
    bg: cardBg,
    border: "1px solid",
    borderColor,
    rounded: "card",
    boxShadow: "card",
    transition: "box-shadow 0.2s ease, border-color 0.2s ease, background-color 0.25s ease",
  } as const;
  const SectionTitle = ({ index, children, right }: { index: string; icon?: React.ElementType; children: React.ReactNode; right?: React.ReactNode }) => (
    <Flex align="baseline" justify="space-between" mb={4} pb={2} borderBottom="1px solid" borderColor={borderColor} columnGap={3} rowGap={1} wrap="wrap">
      <HStack spacing={3} align="baseline">
        <Text fontFamily="mono" fontSize="11px" color="brand.500">{index}</Text>
        <Text fontSize="11px" fontWeight={600} color={strongText} textTransform="uppercase" letterSpacing="0.12em">
          {children}
        </Text>
      </HStack>
      {right}
    </Flex>
  );
  const Readout = ({ label, value, unit, hint, warn, accent }: { label: string; value: string; unit?: string; hint?: string; warn?: boolean; accent?: boolean }) => (
    <Flex justify="space-between" align="baseline" py={1.5} borderBottom="1px dashed" borderColor={borderColor} columnGap={3} wrap="wrap">
      <Box minW={0}>
        <Text fontSize="13px" color={strongText}>{label}</Text>
        {hint && <Text fontSize="11px" color={mutedText} lineHeight="1.3">{hint}</Text>}
      </Box>
      <Text fontFamily="mono" fontSize="13px" color={warn ? "orange.400" : accent ? "brand.500" : strongText} whiteSpace="nowrap" className="num" ml="auto">
        {value}
        {unit && <Text as="span" color={mutedText} ml={1}>{unit}</Text>}
      </Text>
    </Flex>
  );

  // ── Extra optics details
  const frontDofInches = Math.max(0, distanceToSubjectInInches - nearFocalPointInInches);
  const behindDofInches = Math.max(0, farFocalPointInInches - distanceToSubjectInInches);
  const frontShare = isInfinityFar || totalDofInches <= 0 ? 0 : (frontDofInches / totalDofInches) * 100;
  const magnification = focalLengthInMillimeters / Math.max(1, distanceToSubjectInMM - focalLengthInMillimeters);
  const exposureClamped = clamp(exposureDelta, -3, 3);
  const exposureState =
    Math.abs(exposureDelta) < 0.34 ? "ok" : exposureDelta > 0 ? "over" : "under";

  // Depth of field at each full stop for the current focal length + distance
  const apertureTable = [1.4, 2, 2.8, 4, 5.6, 8, 11, 16, 22]
    .filter((n) => n >= apertureMin - 0.05)
    .map((n) => {
      const H = focalLengthInMillimeters + focalLengthInMillimeters ** 2 / (n * circleOfConfusionInMillimeters);
      const sMM = distanceToSubjectInMM;
      const near = (H * sMM) / (H + (sMM - focalLengthInMillimeters)) / 25.4;
      const farDen = H - (sMM - focalLengthInMillimeters);
      const far = farDen <= 0 ? Infinity : (H * sMM) / farDen / 25.4;
      return { n, near, far, total: far - near, current: Math.abs(n - aperture) < 0.15 };
    });
  const maxFiniteTotal = Math.max(1, ...apertureTable.filter((r) => Number.isFinite(r.total)).map((r) => r.total));

  // Background blur: diameter of a point at infinity on the sensor
  const sMinusF = Math.max(1, distanceToSubjectInMM - focalLengthInMillimeters);
  const bgBlurMM = focalLengthInMillimeters ** 2 / (aperture * sMinusF);
  const bgBlurXCoc = bgBlurMM / circleOfConfusionInMillimeters;
  const bgBlurPct = (bgBlurMM / sensorHeight) * 100;
  const blurLabel =
    x.blurWords[bgBlurXCoc < 1.5 ? "sharp" : bgBlurXCoc < 6 ? "soft" : bgBlurXCoc < 25 ? "blurred" : "creamy"];

  // What the frame covers at the subject plane
  const frameHeightInches = (sensorHeight * sMinusF) / focalLengthInMillimeters / 25.4;
  const sensorWidth = isCustomSensor ? customSensorWidth : sensorHeight * 1.5;
  const frameWidthInches = (sensorWidth * sMinusF) / focalLengthInMillimeters / 25.4;
  const horizontalFov = (2 * Math.atan(sensorWidth / 2 / focalLengthInMillimeters) * 180) / Math.PI;

  // Handheld & astro limits
  const rule500 = 500 / (focalLengthInMillimeters * cropFactor);
  const subjectHeightIn = SUBJECTS[subject as keyof typeof SUBJECTS].height;
  const subjectFill = Math.min(999, (subjectHeightIn / frameHeightInches) * 100);
  const equivalentAperture = aperture * cropFactor;
  const entrancePupil = focalLengthInMillimeters / aperture;
  const bg2xMM = bgBlurMM * 0.5; // background at twice the subject distance
  const wideOpen = lens ? apertureMin : 1;
  const stopsFromWideOpen = Math.max(0, 2 * Math.log2(aperture / wideOpen));
  const bgAtXCoc =
    blurDisc(focalLengthInMillimeters, aperture, distanceToSubjectInMM, distanceToSubjectInMM + bgOffset * 25.4) /
    circleOfConfusionInMillimeters;
  const exposureValue100 = Math.log2((aperture * aperture) / shutter) - Math.log2(effIso / 100);

  const snapshot: Snapshot = {
    d: Math.round(distanceToSubjectInInches),
    f: Math.round(focalLengthInMillimeters),
    a: Math.round(aperture * 10) / 10,
    s: sensor,
    sub: subject,
    u: system,
    sw: customSensorWidth,
    sh: customSensorHeight,
    cam: cameraId,
    lens: lensId,
    scene: sceneId,
    bg: bgOffset,
  };
  const loadSnapshot = (d: Snapshot) => {
    const num = (k: string, fb: number) => (Number.isFinite(Number(d[k])) ? Number(d[k]) : fb);
    const str = (k: string, fb: string) => (typeof d[k] === "string" ? String(d[k]) : fb);
    const sens = str("s", sensor);
    if (sens === "Custom" || sens in CIRCLES_OF_CONFUSION) setSensor(sens);
    setCustomSensorWidth(num("sw", customSensorWidth));
    setCustomSensorHeight(num("sh", customSensorHeight));
    const cam = CAMERAS.find((c) => c.id === d.cam);
    setCameraId(cam ? cam.id : "");
    setLensId(cam ? str("lens", "") : "");
    setFocalLengthInMillimeters(clamp(num("f", 50), 3, 800));
    setAperture(clamp(num("a", 1.8), 0.7, 32));
    setDistanceToSubjectInInches(clamp(num("d", 72), 10, 400));
    const sub = str("sub", subject);
    if (sub in SUBJECTS) setSubject(sub);
    const u = str("u", system);
    if (u === "Metric" || u === "Imperial") setSystem(u);
    const sc = SCENES.find((v) => v.id === d.scene);
    if (sc) selectScene(sc.id);
    setBgOffset(clamp(num("bg", 180), 12, 2000));
  };

  const isPresetActive = (p: (typeof COMMON_SETUPS)[number]) =>
    p.sensor === sensor &&
    Math.round(p.focalLength) === Math.round(focalLengthInMillimeters) &&
    Math.abs(p.aperture - aperture) < 0.05 &&
    Math.round(p.idealDistance) === Math.round(distanceToSubjectInInches);

  const shareSettings = async () => {
    const params = new URLSearchParams({
      d: String(Math.round(distanceToSubjectInInches)),
      f: String(Math.round(focalLengthInMillimeters)),
      a: aperture.toFixed(1),
      s: sensor,
      sub: subject,
      u: system,
      bg: String(Math.round(bgOffset)),
    });
    if (isCustomSensor) {
      params.set("sw", String(customSensorWidth));
      params.set("sh", String(customSensorHeight));
    }
    const url = `${window.location.origin}${window.location.pathname}#${params.toString()}`;
    try {
      window.history.replaceState(null, "", url);
      await navigator.clipboard.writeText(url);
      toast({ title: x.linkCopied, description: x.linkCopiedDesc, status: "success", duration: 2200, position: "bottom" });
    } catch {
      toast({ title: x.linkUpdated, description: x.linkUpdatedDesc, status: "info", duration: 2600, position: "bottom" });
    }
  };
  const resetAll = () => {
    setDistanceToSubjectInInches(72);
    setFocalLengthInMillimeters(50);
    setAperture(1.8);
    setSensor("35mm (full frame)");
    setSubject("Human");
    resetGear();
    try {
      window.history.replaceState(null, "", window.location.pathname);
    } catch {
      /* ignore */
    }
  };

  const labelStyles = {
    mt: "2",
    ml: "-2.5",
    fontSize: { base: "10px", sm: "xs", md: "sm" },
    fontFamily: "mono",
    color: mutedText,
  };
  // Tiny screens can't fit every tick label; keep every Nth one
  const markStep = useBreakpointValue({ base: 3, xs: 2, md: 1 }) ?? 1;
  const thin = <T,>(arr: T[]) => arr.filter((_v, i) => i % markStep === 0 || i === arr.length - 1);

  const distanceMarks = useMemo(() => {
    if (system === "Imperial") {
      return new Array(Math.floor(farDistanceInInches / 24) + 1)
        .fill(0)
        .map((_v, i) => (i + 1) * 24)
        .map((val) => ({
          value: val,
          label: `${val / 12}'`,
        }));
    } else {
      const farDistanceInMeters = farDistanceInInches * 0.0254;
      const convertMetersToInches = (meters: number) => meters * 39.3701;
      return new Array(Math.floor(farDistanceInMeters) + 1)
        .fill(0)
        .map((_val, val) => ({
          value: convertMetersToInches(val + 1),
          label: `${val + 1}m`,
        }));
    }
  }, [system, farDistanceInInches]);

  const fmtDist = (inches: number) => (Number.isFinite(inches) ? convertUnits(inches, 0) : "∞");

  return (
    <Box minH="100vh">
      <Flex
        as="header"
        position="sticky"
        top={0}
        zIndex={20}
        bg={topBarBg}
        backdropFilter="blur(10px)"
        justify="space-between"
        align="center"
        gap={3}
        px={{ base: 2, xs: 3, md: 6 }}
        h="var(--header-h)"
        className="app-header"
        borderBottom="1px solid"
        borderColor={borderColor}
      >
        <HStack spacing={3} minW={0} align="baseline">
          <HStack spacing={2} align="center">
            <Box as="svg" viewBox="0 0 24 24" w="20px" h="20px" flexShrink={0} aria-hidden="true" color={strongText}>
              <circle cx="12" cy="12" r="10.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
              <circle cx="12" cy="12" r="4" fill="var(--chakra-colors-brand-400)" />
              <path d="M12 1.5 L15 8.5 M22.5 12 L15.5 15 M12 22.5 L9 15.5 M1.5 12 L8.5 9" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
            </Box>
            <Heading as="h1" fontSize={{ base: "16px", xs: "17px" }} fontWeight={700} letterSpacing="-0.02em" color={strongText} whiteSpace="nowrap">
              Lenswise
            </Heading>
          </HStack>
          <Text fontFamily="mono" fontSize="11px" color={mutedText} display={{ base: "none", md: "block" }} whiteSpace="nowrap">
            {Math.round(focalLengthInMillimeters)}mm · f/{aperture.toFixed(1)} · {convertUnits(distanceToSubjectInInches, 1)} · {sensorName(sensor)}
          </Text>
        </HStack>
        <HStack spacing={{ base: 0, xs: 1 }} flexShrink={0}>
          <Tooltip label={x.shareTip}>
            <Button size="sm" variant="ghost" leftIcon={<FiShare2 />} onClick={shareSettings} fontWeight={500}>
              <Text as="span" display={{ base: "none", sm: "inline" }}>{x.share}</Text>
            </Button>
          </Tooltip>
          {installEvt && (
            <Tooltip label={x.installTip}>
              <Button
                size="sm"
                variant="outline"
                leftIcon={<FiDownload />}
                fontWeight={500}
                onClick={async () => {
                  await installEvt.prompt();
                  setInstallEvt(null);
                }}
              >
                <Text as="span" display={{ base: "none", md: "inline" }}>{x.install}</Text>
              </Button>
            </Tooltip>
          )}
          <Tooltip label={x.reset}>
            <IconButton aria-label={x.reset} icon={<FiRotateCcw />} size="sm" variant="ghost" onClick={resetAll} display={{ base: "none", xs: "inline-flex" }} />
          </Tooltip>
          <Select
            aria-label={t.language}
            size="sm"
            width="auto"
            maxW={{ base: "88px", xs: "120px", sm: "none" }}
            value={lang}
            onChange={(e) => setLang(e.target.value as Lang)}
            bg={nativeSelectStyles.bg}
            color={nativeSelectStyles.color}
            borderColor={nativeSelectStyles.borderColor}
            iconColor={nativeSelectStyles.iconColor}
            sx={nativeSelectStyles.sx}
          >
            {LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.label}
              </option>
            ))}
          </Select>
          <Tooltip label={colorMode === "dark" ? t.lightMode : t.darkMode}>
            <IconButton
              aria-label="Toggle color mode"
              icon={colorMode === "dark" ? <FiSun /> : <FiMoon />}
              size="sm"
              variant="ghost"
              onClick={toggleColorMode}
            />
          </Tooltip>
        </HStack>
      </Flex>

      <Flex
        direction={{ base: "column", lg: "row" }}
        align="flex-start"
        maxW="1440px"
        mx="auto"
        className="app-layout"
        gap={{ base: 0, lg: 0 }}
        px={{ base: 0, lg: 3 }}
        pb={8}
      >
      <Box flex="1" minW={0} w="100%" className="app-main">

      {/* ── Viewer: diagram + primary readouts ── */}
      <Box {...cardProps} mx={{ base: 2, xs: 3, md: 5 }} mt={{ base: 3, lg: 5 }} overflow="hidden">
        <Flex justify="space-between" align="center" px={{ base: 3, sm: 4 }} py={2} borderBottom="1px solid" borderColor={borderColor} gap={2}>
          <Text fontSize="11px" fontWeight={600} textTransform="uppercase" letterSpacing="0.12em" color={strongText}>
            {x.sideView}
          </Text>
          <Text fontSize="11px" color={mutedText} textAlign="right" display={{ base: "none", xs: "block" }}>{x.dragHint}</Text>
        </Flex>
        <Box p={{ base: 1, md: 3 }} className="viewer-graphic">
        <SideView
          distanceToSubjectInInches={distanceToSubjectInInches}
          nearFocalPointInInches={nearFocalPointInInches}
          farFocalPointInInches={farFocalPointInInches}
          farDistanceInInches={farDistanceInInches}
          subject={subject as keyof typeof SUBJECTS}
          focalLength={focalLengthInMillimeters}
          aperture={aperture}
          system={system}
          verticalFieldOfView={verticalFieldOfView}
          textColor={graphicTextColor}
          onChangeDistance={(val) => setDistanceToSubjectInInches(val)}
        />
        </Box>

        {/* Readout strip */}
        <SimpleGrid columns={{ base: 1, xs: 2, md: 4 }} borderTop="1px solid" borderColor={borderColor}>
          {[
            { label: t.near, value: convertUnits(nearFocalPointInInches, 0) },
            { label: t.far, value: isInfinityFar ? "∞" : convertUnits(farFocalPointInInches, 0) },
            { label: t.total, value: isInfinityFar ? "∞" : convertUnits(totalDofInches, 0), accent: true },
            { label: t.hyperfocal, value: convertUnits(hyperFocalDistanceInInches, 0) },
          ].map(({ label, value, accent }, i) => (
            <Box
              key={label}
              px={{ base: 3, sm: 4 }}
              py={{ base: 2, sm: 3 }}
              display={{ base: "flex", xs: "block" }}
              justifyContent="space-between"
              alignItems="baseline"
              gap={2}
              borderLeft={{ base: "none", xs: i % 2 ? "1px solid" : "none", md: i ? "1px solid" : "none" }}
              borderTop={{ base: i ? "1px solid" : "none", xs: i > 1 ? "1px solid" : "none", md: "none" }}
              borderColor={borderColor}
            >
              <Text fontSize="11px" color={mutedText} textTransform="uppercase" letterSpacing="0.1em" noOfLines={1}>
                {label}
              </Text>
              <Text fontFamily="mono" className="num" fontSize={{ base: "17px", xs: "20px", md: "24px" }} fontWeight={500} mt={0.5} color={accent ? "brand.500" : strongText} noOfLines={1}>
                {value}
              </Text>
            </Box>
          ))}
        </SimpleGrid>

        {/* Sharp zone split */}
        <Box px={{ base: 3, sm: 4 }} py={3} borderTop="1px solid" borderColor={borderColor}>
          <Flex justify="space-between" align="center" mb={2} gap={2} wrap="wrap">
            <HStack spacing={3}>
              <Badge variant="outline" colorScheme={dofCharacter.color} px={2}>
                {dofCharacter.label}
              </Badge>
              <Text fontSize="12px" color={mutedText} display={{ base: "none", sm: "block" }}>
                {x.sharpZone}
              </Text>
            </HStack>
            <Tooltip
              label={
                canSetHyperfocal
                  ? t.hyperTipOk
                  : fill(t.hyperTipFar, convertUnits(hyperFocalDistanceInInches, 0))
              }
            >
              <Button
                size="xs"
                variant="outline"
                borderColor={borderColor}
                isDisabled={!canSetHyperfocal}
                onClick={() => setDistanceToSubjectInInches(Math.round(hyperFocalDistanceInInches))}
              >
                {t.setHyperfocal}
              </Button>
            </Tooltip>
          </Flex>
          <Flex h="6px" overflow="hidden" bg={subtleBg}>
            <Box bg={mutedText} opacity={0.55} w={isInfinityFar ? "12%" : `${frontShare}%`} style={{ transition: "width 0.2s ease" }} />
            <Box w="2px" bg="brand.400" />
            <Box flex={1} bg={mutedText} opacity={isInfinityFar ? 0.2 : 0.35} />
          </Flex>
          <Flex justify="space-between" mt={1.5} fontFamily="mono" fontSize={{ base: "11px", sm: "12px" }} gap={2} color={mutedText} className="num">
            <Text>
              ← {convertUnits(frontDofInches, 0)}
              {!isInfinityFar && totalDofInches > 0 ? `  ${Math.round(frontShare)}%` : ""}
            </Text>
            <Text>
              {!isInfinityFar && totalDofInches > 0 ? `${Math.round(100 - frontShare)}%  ` : ""}
              {isInfinityFar ? "∞" : convertUnits(behindDofInches, 0)} →
            </Text>
          </Flex>
        </Box>
      </Box>

      {/* ── Details ── */}
      <SimpleGrid columns={{ base: 1, xl: 2 }} spacing={4} mx={{ base: 2, xs: 3, md: 5 }} mt={4}>
        <Box {...cardProps} px={{ base: 3, sm: 5 }} py={4} minW={0}>
          <SectionTitle index="01">{x.optics}</SectionTitle>
          <Readout label={x.coc} value={(circleOfConfusionInMillimeters * 1000).toFixed(1)} unit="µm" hint={x.cocHint} />
          <Readout label={x.crop} value={`${cropFactor.toFixed(2)}×`} hint={sensor !== "35mm (full frame)" ? tpl(x.cropHint, { x: equivalentFocalLength }) : x.cropHintFF} />
          <Readout
            label={x.ffEq}
            value={`${equivalentFocalLength} mm f/${equivalentAperture.toFixed(1)}`}
            hint={x.ffEqHint}
          />
          <Readout label={x.aov} value={`${horizontalFov.toFixed(1)}° × ${verticalFieldOfView.toFixed(1)}°`} hint={isCustomSensor ? x.aovHintCustom : x.aovHint} />
          <Readout label={x.frameAt} value={`${convertUnits(frameWidthInches, 0)} × ${convertUnits(frameHeightInches, 0)}`} hint={x.frameAtHint} />
          <Readout
            label={x.fill}
            value={`${subjectFill > 300 ? "> 300" : subjectFill.toFixed(0)}%`}
            hint={subjectFill > 100 ? x.fillHintCrop : x.fillHint}
          />
          <Readout label={x.magnification} value={`1 : ${(1 / magnification).toFixed(magnification > 0.1 ? 1 : 0)}`} hint={magnification >= 0.5 ? x.macroHint : undefined} />
          <Readout label={x.pupil} value={entrancePupil.toFixed(1)} unit="mm" hint={x.pupilHint} />
          <Readout
            label={x.bgBlurAt}
            value={`${bgAtXCoc.toFixed(1)}× CoC`}
            hint={tpl(x.bgBlurAtHint, { x: convertUnits(bgOffset, 0) })}
            accent
          />
          <Readout
            label={x.bgBlurInf}
            value={`${bgBlurXCoc.toFixed(1)}× CoC`}
            hint={`${blurLabel} · ${tpl(x.frameHeightPct, { x: bgBlurPct.toFixed(2) })}`}
          />
          <Readout label={x.bg2x} value={`${(bg2xMM / circleOfConfusionInMillimeters).toFixed(1)}× CoC`} hint={x.bg2xHint} />
          <Readout label={x.nearAtH} value={convertUnits(hyperFocalDistanceInInches / 2, 0)} hint={x.nearAtHHint} />
          <Readout
            label={x.diffraction}
            value={`f/${diffractionLimitFStop.toFixed(1)}`}
            hint={hasDiffractionRisk ? fill(t.diffraction, diffractionLimitFStop.toFixed(1)) : x.diffractionHint}
            warn={hasDiffractionRisk}
          />
          <Readout
            label={x.stopped}
            value={stopsFromWideOpen < 0.05 ? x.wideOpen : tpl(x.stops, { x: stopsFromWideOpen.toFixed(1) })}
            hint={lens ? tpl(x.stoppedHintLens, { x: apertureMin }) : x.stoppedHint}
          />
          <Readout label={x.handheld} value={`1/${shakeLimit}`} unit="s" hint={x.handheldHint} />
          <Readout label={x.starTrails} value={rule500 >= 1 ? rule500.toFixed(0) : rule500.toFixed(1)} unit="s" hint={x.starTrailsHint} />
          <Readout label={x.ev} value={`EV ${exposureValue100.toFixed(1)}`} hint={x.evHint} />
        </Box>

        <Box {...cardProps} px={{ base: 3, sm: 5 }} py={4} minW={0}>
          <SectionTitle index="02" right={<Text fontSize="11px" color={mutedText} fontFamily="mono">{Math.round(focalLengthInMillimeters)}mm @ {convertUnits(distanceToSubjectInInches, 1)}</Text>}>
            {x.dofByAperture}
          </SectionTitle>
          <Box overflowX="auto" mx={{ base: -1, sm: 0 }}>
          <Box as="table" w="100%" fontSize={{ base: "12px", sm: "13px" }} sx={{ borderCollapse: "collapse", "td, th": { py: "7px", px: "6px" } }}>
            <Box as="thead">
              <Box as="tr" color={mutedText} fontSize="11px" textTransform="uppercase" letterSpacing="0.08em">
                <Box as="th" textAlign="left" fontWeight={500}>{x.stop}</Box>
                <Box as="th" textAlign="right" fontWeight={500}>{t.near}</Box>
                <Box as="th" textAlign="right" fontWeight={500}>{t.far}</Box>
                <Box as="th" textAlign="right" fontWeight={500}>{t.total}</Box>
                <Box as="th" w="28%" display={{ base: "none", sm: "table-cell" }} />
              </Box>
            </Box>
            <Box as="tbody" fontFamily="mono" className="num">
              {apertureTable.map((r) => (
                <Box
                  as="tr"
                  key={r.n}
                  cursor={lens?.fixedAperture ? "default" : "pointer"}
                  onClick={() => !lens?.fixedAperture && setAperture(r.n)}
                  bg={r.current ? subtleBg : undefined}
                  color={r.current ? strongText : undefined}
                  borderTop="1px solid"
                  borderColor={borderColor}
                  _hover={{ bg: subtleBg }}
                  title={`Set f/${r.n}`}
                >
                  <Box as="td" color={r.current ? "brand.500" : strongText}>f/{r.n}</Box>
                  <Box as="td" textAlign="right">{fmtDist(r.near)}</Box>
                  <Box as="td" textAlign="right">{fmtDist(r.far)}</Box>
                  <Box as="td" textAlign="right">{fmtDist(r.total)}</Box>
                  <Box as="td" display={{ base: "none", sm: "table-cell" }}>
                    <Box h="4px" bg={borderColor}>
                      <Box
                        h="100%"
                        bg={r.current ? "brand.400" : mutedText}
                        opacity={r.current ? 1 : 0.5}
                        w={Number.isFinite(r.total) ? `${Math.max(2, (r.total / maxFiniteTotal) * 100)}%` : "100%"}
                      />
                    </Box>
                  </Box>
                </Box>
              ))}
            </Box>
          </Box>
          </Box>
          <Text fontSize="11px" color={mutedText} mt={3}>
            {x.tapRow}
          </Text>
        </Box>
      </SimpleGrid>

      {/* ── Controls ── */}
      <Box {...cardProps} mx={{ base: 2, xs: 3, md: 5 }} mt={4} px={{ base: 3, sm: 5 }} py={4}>
        <SectionTitle index="03">{x.lensSubject}</SectionTitle>
        <Box>
          <Flex gap={{ base: 1, sm: 2 }} align={{ base: "stretch", sm: "center" }} direction={{ base: "column", sm: "row" }}>
            <Flex w={{ base: "100%", sm: "20%" }} justify={{ base: "space-between", sm: "flex-end" }} align="center" gap={1.5}>
              <Icon as={TbRuler} boxSize={4} color={mutedText} />
              <Text fontSize="sm">{t.units}</Text>
            </Flex>
            <Box flexGrow={1}>
              <RadioGroup
                onChange={(v) => setSystem(v as "Imperial" | "Metric")}
                value={system}
              >
                <Stack direction="row">
                  {SYSTEMS.map((s) => (
                    <Radio value={s} key={s} colorScheme="blue">
                      {t[s]}
                    </Radio>
                  ))}
                </Stack>
              </RadioGroup>
            </Box>
          </Flex>
        </Box>

        {/* Camera + Lens */}
        <Box pt={6}>
          <Flex gap={3} direction={{ base: "column", md: "row" }}>
            <Flex gap={{ base: 1, sm: 2 }} width={{ base: "100%", md: "50%" }} direction={{ base: "column", sm: "row" }}>
              <Flex w={{ base: "100%", sm: "72px", md: "20%" }} mt={{ base: 0, sm: 2 }} justify={{ base: "flex-start", sm: "flex-end" }} align="center" gap={1.5} flexShrink={0}>
                <Icon as={FiCamera} boxSize={4} color={mutedText} />
                <Text fontSize="sm" textAlign="right">{t.camera}</Text>
              </Flex>
              <Box flexGrow={1}>
                <Select
                  bg={nativeSelectStyles.bg}
                  color={nativeSelectStyles.color}
                  borderColor={nativeSelectStyles.borderColor}
                  iconColor={nativeSelectStyles.iconColor}
                  _hover={nativeSelectStyles._hover}
                  _focus={nativeSelectStyles._focus}
                  _active={nativeSelectStyles._active}
                  sx={nativeSelectStyles.sx}
                  aria-label={t.camera}
                  value={cameraId}
                  onChange={(e) => selectCamera(e.target.value)}
                >
                  <option value="">— {t.manual} —</option>
                  {BRANDS.map((b) => (
                    <optgroup key={b} label={b}>
                      {CAMERAS.filter((c) => c.brand === b).map((c) => (
                        <option key={c.id} value={c.id}>
                          {b} {c.model}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </Select>
              </Box>
            </Flex>
            <Flex gap={{ base: 1, sm: 2 }} width={{ base: "100%", md: "50%" }} direction={{ base: "column", sm: "row" }}>
              <Flex w={{ base: "100%", sm: "72px", md: "20%" }} mt={{ base: 0, sm: 2 }} justify={{ base: "flex-start", sm: "flex-end" }} align="center" gap={1.5} flexShrink={0}>
                <Icon as={TbAperture} boxSize={4} color={mutedText} />
                <Text fontSize="sm" textAlign="right">{t.lens}</Text>
              </Flex>
              <Box flexGrow={1}>
                <Select
                  bg={nativeSelectStyles.bg}
                  color={nativeSelectStyles.color}
                  borderColor={nativeSelectStyles.borderColor}
                  iconColor={nativeSelectStyles.iconColor}
                  _hover={nativeSelectStyles._hover}
                  _focus={nativeSelectStyles._focus}
                  _active={nativeSelectStyles._active}
                  sx={nativeSelectStyles.sx}
                  aria-label={t.lens}
                  value={lensId}
                  isDisabled={!camera}
                  onChange={(e) => selectLens(e.target.value)}
                >
                  {!camera?.fixedLens && <option value="">— {t.manual} —</option>}
                  {Array.from(new Set(cameraLenses.map((l) => l.maker))).map((maker) => (
                    <optgroup key={maker} label={maker}>
                      {cameraLenses.filter((l) => l.maker === maker).map((l) => (
                        <option key={l.id} value={l.id}>
                          {maker} {l.name}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </Select>
              </Box>
            </Flex>
          </Flex>
          {lens && (
            <Flex mt={2} justify="flex-start" pl={{ base: 0, sm: "80px", md: "calc(10% + 8px)" }}>
              <Badge colorScheme="blue" variant="subtle" px={2} py={0.5} fontSize="xs" rounded="md" textTransform="none" whiteSpace="normal">
                {lens.maker} · {isPrime ? `${lens.minFocal} mm` : `${lens.minFocal}–${lens.maxFocal} mm`} ·{" "}
                {lens.apertureWide === lens.apertureTele ? `f/${lens.apertureWide}` : `f/${lens.apertureWide}–${lens.apertureTele}`}
                {camera ? ` · ${camera.brand} ${camera.model}` : ""}
              </Badge>
            </Flex>
          )}
        </Box>

        {/* Subject Distance */}
        <Box pt={6}>
          <Flex gap={{ base: 1, sm: 2 }} align={{ base: "stretch", sm: "center" }} direction={{ base: "column", sm: "row" }}>
            <Flex w={{ base: "100%", sm: "20%" }} justify={{ base: "space-between", sm: "flex-end" }} align="center" gap={1.5} direction={{ base: "row", sm: "column" }}>
              <Flex align="center" gap={1.5}>
                <Icon as={TbRuler} boxSize={4} color={mutedText} />
                <Text fontSize="sm" textAlign="right">
                  {t.distance} ({system === "Imperial" ? "ft" : "m"})
                </Text>
              </Flex>
              <Text display={{ base: "block", xl: "none" }} fontSize="xs" color={mutedText} fontFamily="mono" className="num">
                {convertUnits(distanceToSubjectInInches, 1)}
              </Text>
            </Flex>
            <Box flexGrow={1} px={{ base: 2, sm: 0 }} pb={{ base: 5, sm: 0 }}>
              <Slider
                aria-label="distance to subject"
                colorScheme="brand"
                value={distanceToSubjectInInches}
                onChange={(val: number) => setDistanceToSubjectInInches(val)}
                min={10}
                max={400}
                step={1}
              >
                {thin(distanceMarks).map(({ label, value }) => (
                  <SliderMark key={value} value={value} {...labelStyles}>
                    {label}
                  </SliderMark>
                ))}
                <SliderTrack>
                  <SliderFilledTrack />
                </SliderTrack>
                <SliderThumb />
              </Slider>
            </Box>
          </Flex>
        </Box>

        {/* Focal Length */}
        <Box pt={6}>
          <Flex gap={{ base: 1, sm: 2 }} align={{ base: "stretch", sm: "center" }} direction={{ base: "column", sm: "row" }}>
            <Flex w={{ base: "100%", sm: "20%" }} justify={{ base: "space-between", sm: "flex-end" }} align="center" gap={1.5} direction={{ base: "row", sm: "column" }}>
              <Flex align="center" gap={1.5}>
                <Icon as={TbZoomIn} boxSize={4} color={mutedText} />
                <Text fontSize="sm" textAlign="right">
                  {t.focalLength} (mm)
                </Text>
              </Flex>
              <Text display={{ base: "block", xl: "none" }} fontSize="xs" color={mutedText} fontFamily="mono" className="num">
                {Math.round(focalLengthInMillimeters)} mm
              </Text>
            </Flex>
            <Box flexGrow={1} px={{ base: 2, sm: 0 }} pb={{ base: 5, sm: 0 }}>
              <Slider
                aria-label="focal length"
                colorScheme="brand"
                value={focalLengthInMillimeters}
                onChange={(val: number) => changeFocal(val)}
                min={focalMin}
                max={focalMax}
                isDisabled={isPrime}
                step={1}
              >
                {thin(focalMarks)
                  .map((val) => (
                  <SliderMark key={val} value={val} {...labelStyles}>
                    {val}
                  </SliderMark>
                ))}
                <SliderTrack>
                  <SliderFilledTrack />
                </SliderTrack>
                <SliderThumb />
              </Slider>
            </Box>
          </Flex>
          <Flex gap={2} mt={2}>
            <Box w="20%" display={{ base: "none", sm: "block" }}></Box>
            <Box flexGrow={1}>
              <Flex justify="space-between" align="center">
                <Box as="img" src={Fisheye} alt="Fisheye lens" h={{ base: "32px", sm: "50px" }} />
                {sensor !== "35mm (full frame)" && (
                  <Text fontSize="xs" color={mutedText} textAlign="center" px={1}>
                    {fill(t.fullFrameEq, equivalentFocalLength)}
                  </Text>
                )}
                <Box as="img" src={Telephoto} alt="100-400 lens" h={{ base: "32px", sm: "50px" }} />
              </Flex>
            </Box>
          </Flex>
        </Box>

        {/* Aperture */}
        <Box pt={6}>
          <Flex gap={{ base: 1, sm: 2 }} align={{ base: "stretch", sm: "center" }} direction={{ base: "column", sm: "row" }}>
            <Flex w={{ base: "100%", sm: "20%" }} justify={{ base: "space-between", sm: "flex-end" }} align="center" gap={1.5} direction={{ base: "row", sm: "column" }}>
              <Flex align="center" gap={1.5}>
                <Icon as={TbAperture} boxSize={4} color={mutedText} />
                <Text fontSize="sm">{t.aperture}</Text>
              </Flex>
              <Text display={{ base: "block", xl: "none" }} fontSize="xs" color={mutedText} fontFamily="mono" className="num">
                f/{aperture.toFixed(1)}
              </Text>
            </Flex>
            <Box flexGrow={1} px={{ base: 2, sm: 0 }} pb={{ base: 5, sm: 0 }}>
              <Slider
                aria-label="aperture"
                colorScheme="brand"
                value={aperture}
                onChange={(val: number) => setAperture(val)}
                isDisabled={!!lens?.fixedAperture}
                min={apertureMin}
                max={22}
                step={0.1}
              >
                {thin([0.8, 1.4, 1.8, 2.8, 4, 5.6, 8, 11, 16, 22].filter((v) => v >= apertureMin)).map((val) => (
                  <SliderMark key={val} value={val} {...labelStyles}>
                    {val}
                  </SliderMark>
                ))}
                <SliderTrack>
                  <SliderFilledTrack />
                </SliderTrack>
                <SliderThumb />
              </Slider>
            </Box>
          </Flex>
          {hasDiffractionRisk && (
            <Flex mt={2} justify="flex-start" pl={{ base: 0, sm: "calc(20% + 8px)" }}>
              <Badge
                colorScheme="orange"
                variant="subtle"
                px={2}
                py={0.5}
                fontSize="xs"
                rounded="md"
              >
                {fill(t.diffraction, diffractionLimitFStop.toFixed(1))}
              </Badge>
            </Flex>
          )}
        </Box>

        {/* Sensor + Subject */}
        <Box pt={6}>
          {isCustomSensor && (
            <Flex mb={3} gap={3} align="center" wrap="wrap" bg={subtleBg} rounded="10px" px={3} py={2}>
              <Text fontSize="xs" fontWeight={600} color={mutedText}>
                {sensorName("Custom")} (mm)
              </Text>
              <HStack spacing={1.5}>
                <Text fontSize="xs" color={mutedText}>{t.width}</Text>
                <Input
                  size="sm"
                  type="number"
                  w="76px"
                  rounded="8px"
                  bg={cardBg}
                  min={1}
                  max={120}
                  step={0.1}
                  value={customSensorWidth}
                  onChange={(e) => setCustomSensorWidth(clamp(Number(e.target.value) || 1, 1, 120))}
                />
              </HStack>
              <HStack spacing={1.5}>
                <Text fontSize="xs" color={mutedText}>{t.height}</Text>
                <Input
                  size="sm"
                  type="number"
                  w="76px"
                  rounded="8px"
                  bg={cardBg}
                  min={1}
                  max={120}
                  step={0.1}
                  value={customSensorHeight}
                  onChange={(e) => setCustomSensorHeight(clamp(Number(e.target.value) || 1, 1, 120))}
                />
              </HStack>
            </Flex>
          )}<Flex gap={3} direction={{ base: "column", md: "row" }}>
            <Flex gap={{ base: 1, sm: 2 }} width={{ base: "100%", md: "50%" }} direction={{ base: "column", sm: "row" }}>
              <Flex
                w={{ base: "100%", sm: "72px", md: "20%" }}
                mt={{ base: 0, sm: 2 }}
                justify={{ base: "flex-start", sm: "flex-end" }}
                align="center"
                gap={1.5}
                flexShrink={0}
              >
                <Icon as={FiCamera} boxSize={4} color={mutedText} />
                <Text fontSize="sm" textAlign="right">
                  {t.sensor}
                </Text>
              </Flex>
              <Box flexGrow={1}>
                <Select
                  bg={nativeSelectStyles.bg}
                  color={nativeSelectStyles.color}
                  borderColor={nativeSelectStyles.borderColor}
                  iconColor={nativeSelectStyles.iconColor}
                  _hover={nativeSelectStyles._hover}
                  _focus={nativeSelectStyles._focus}
                  _active={nativeSelectStyles._active}
                  sx={nativeSelectStyles.sx}
                  value={sensor}
                  placeholder={t.sensor}
                  onChange={(evt) => {
                    if (!evt?.target?.value) {
                      return;
                    }
                    setSensor(evt?.target?.value);
                    resetGear();
                  }}
                >
                  {Object.entries(CIRCLES_OF_CONFUSION).map(([key]) => (
                    <option key={key} value={key}>
                      {sensorName(key)}
                    </option>
                  ))}
                  <option value="Custom">{sensorName("Custom")}</option>
                </Select>
              </Box>
            </Flex>

            <Flex gap={{ base: 1, sm: 2 }} width={{ base: "100%", md: "50%" }} direction={{ base: "column", sm: "row" }}>
              <Flex
                w={{ base: "100%", sm: "72px", md: "20%" }}
                mt={{ base: 0, sm: 2 }}
                justify={{ base: "flex-start", sm: "flex-end" }}
                align="center"
                gap={1.5}
                flexShrink={0}
              >
                <Icon as={TbUser} boxSize={4} color={mutedText} />
                <Text fontSize="sm" textAlign="right">
                  {t.subject}
                </Text>
              </Flex>
              <Box flexGrow={1}>
                <Select
                  bg={nativeSelectStyles.bg}
                  color={nativeSelectStyles.color}
                  borderColor={nativeSelectStyles.borderColor}
                  iconColor={nativeSelectStyles.iconColor}
                  _hover={nativeSelectStyles._hover}
                  _focus={nativeSelectStyles._focus}
                  _active={nativeSelectStyles._active}
                  sx={nativeSelectStyles.sx}
                  value={subject}
                  placeholder={t.subject}
                  onChange={(evt) => {
                    if (
                      SUBJECTS[evt?.target?.value as keyof typeof SUBJECTS]
                    ) {
                      setSubject(evt?.target?.value);
                    }
                  }}
                >
                  {SUBJECT_GROUPS.map((g) => (
                    <optgroup key={g.label} label={x.groups[g.label] ?? g.label}>
                      {g.keys.map((key) => (
                        <option key={key} value={key}>
                          {subjectName(key)}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </Select>
              </Box>
            </Flex>
          </Flex>
        </Box>

      </Box>

      {/* ── Quick Presets ── */}
      <Box {...cardProps} mx={{ base: 2, xs: 3, md: 5 }} mt={4} px={{ base: 3, sm: 5 }} py={4}>
        <SectionTitle index="04">{t.presets}</SectionTitle>
        <Wrap spacing={2}>
          {COMMON_SETUPS.map((setup) => {
            const active = isPresetActive(setup);
            return (
              <WrapItem key={setup.name}>
                <Button
                  size="sm"
                  variant={active ? "solid" : "outline"}
                  colorScheme={active ? "brand" : "gray"}
                  borderColor={active ? undefined : borderColor}
                  color={active ? "ink.900" : strongText}
                  fontWeight={500}
                  onClick={() => {
                    setFocalLengthInMillimeters(setup.focalLength);
                    setAperture(setup.aperture);
                    setSensor(setup.sensor);
                    setDistanceToSubjectInInches(setup.idealDistance);
                    resetGear();
                  }}
                >
                  {setup.name}
                  <Text as="span" ml={2} fontSize="xs" opacity={0.7} className="num">
                    f/{setup.aperture}
                  </Text>
                </Button>
              </WrapItem>
            );
          })}
        </Wrap>
      </Box>

      <SavedSetups
        x={x}
        index="05"
        current={snapshot}
        summary={(d) => `${d.f}mm f/${Number(d.a).toFixed(1)} · ${sensorName(String(d.s))} · ${convertUnits(Number(d.d), 1)}`}
        onLoad={loadSnapshot}
      />

      <CompareCard
        x={x}
        index="06"
        a={{
          focal: focalLengthInMillimeters,
          aperture,
          sensor,
          coc: circleOfConfusionInMillimeters,
          sensorHeight,
          crop: cropFactor,
          distanceMM: distanceToSubjectInMM,
        }}
        sensorName={sensorName}
        fmt={(inches) => convertUnits(inches, 0)}
        labels={{ near: t.near, far: t.far, total: t.total }}
        onUseB={(b) => {
          resetGear();
          setSensor(b.sensor);
          setFocalLengthInMillimeters(b.focal);
          setAperture(b.aperture);
          setDistanceToSubjectInInches(Math.round(b.distanceInches));
        }}
      />

      <FocusStackCard
        x={x}
        index="07"
        focal={focalLengthInMillimeters}
        aperture={aperture}
        coc={circleOfConfusionInMillimeters}
        distanceMM={distanceToSubjectInMM}
        metric={system === "Metric"}
        fmt={(inches) => convertUnits(inches, 1)}
      />

      <AstroCard
        x={x}
        index="08"
        focal={focalLengthInMillimeters}
        aperture={aperture}
        crop={cropFactor}
        sensorWidth={sensorWidth}
        sensorHeight={sensorHeight}
        shutter={shutter}
        formatShutter={formatShutter}
      />

      {/* Appearance + footer */}
      <Box {...cardProps} mx={{ base: 2, xs: 3, md: 5 }} mt={4} px={{ base: 3, sm: 5 }} py={4}>
        <SectionTitle index="09">{x.background}</SectionTitle>
        <Wrap spacing={2}>
          {BACKDROPS.map((b) => (
            <WrapItem key={b}>
              <Button
                size="sm"
                variant={backdrop === b ? "solid" : "outline"}
                colorScheme={backdrop === b ? "brand" : "gray"}
                borderColor={borderColor}
                color={backdrop === b ? "ink.900" : strongText}
                fontWeight={500}
                onClick={() => setBackdrop(b)}
                leftIcon={<Box w="14px" h="14px" border="1px solid" borderColor={borderColor} rounded="2px" className={`swatch swatch-${b}`} />}
              >
                {x.backdrops[b] ?? b}
              </Button>
            </WrapItem>
          ))}
        </Wrap>
        <Text fontSize="11px" color={mutedText} mt={3}>
          {x.backgroundHint}
        </Text>
      </Box>

      <Flex
        as="footer"
        mt={8}
        mx={{ base: 2, xs: 3, md: 5 }}
        pt={5}
        pb={4}
        borderTop="1px solid"
        borderColor={borderColor}
        justify="space-between"
        align={{ base: "flex-start", md: "center" }}
        direction={{ base: "column", md: "row" }}
        gap={3}
        color={mutedText}
      >
        <Box>
          <Text fontSize="13px" color={strongText} fontWeight={600}>Lenswise</Text>
          <Text fontSize="12px">
            {x.madeBy} ·{" "}
            {x.basedOn.split("{x}")[0]}
            <Box as="a" href="https://github.com/jherr/depth-of-field" target="_blank" rel="noreferrer" textDecoration="underline" textUnderlineOffset="2px">
              depth-of-field
            </Box>
            {x.basedOn.split("{x}")[1] ?? ""}
          </Text>
          <Text fontSize="11px" fontFamily="mono" mt={1}>{x.estimates}</Text>
        </Box>
        <Flex gap={1} wrap="wrap" ml={{ base: -2, md: 0 }}>
          <Button
            as="a"
            href="https://jhamesmartin.vercel.app/"
            target="_blank"
            rel="noreferrer"
            size="sm"
            variant="ghost"
            leftIcon={<Icon as={FiGlobe} />}
            color={mutedText}
            _hover={{ color: strongText }}
            fontWeight={500}
          >
            jhamesmartin.vercel.app
          </Button>
          <Button
            as="a"
            href="https://github.com/jrmph13"
            target="_blank"
            rel="noreferrer"
            size="sm"
            variant="ghost"
            leftIcon={<Icon as={FiGithub} />}
            color={mutedText}
            _hover={{ color: strongText }}
            fontWeight={500}
          >
            jrmph13
          </Button>
          <Button
            as="a"
            href="https://www.instagram.com/its.jhamesmartin/"
            target="_blank"
            rel="noreferrer"
            size="sm"
            variant="ghost"
            leftIcon={<Icon as={FiInstagram} />}
            color={mutedText}
            _hover={{ color: strongText }}
            fontWeight={500}
          >
            its.jhamesmartin
          </Button>
        </Flex>
      </Flex>
      </Box>
      <Box
        w={{ base: "100%", lg: "360px", xl: "420px" }}
        flexShrink={0}
        px={{ base: 2, xs: 3, md: 5, lg: 2 }}
        pt={{ base: 3, lg: 6 }}
        pb={4}
        position={{ base: "static", lg: "sticky" }}
        top={{ lg: "var(--header-h)" }}
        maxH={{ lg: "calc(100dvh - var(--header-h))" }}
        overflowY={{ lg: "auto" }}
        order={{ base: -1, lg: 0 }}
        className="app-side"
       
      >
        <Box {...cardProps} p={3} overflow="hidden">
        <Viewfinder
          focalLength={focalLengthInMillimeters}
          aperture={aperture}
          distanceInInches={distanceToSubjectInInches}
          sensorHeightMM={sensorHeight}
          cocMM={circleOfConfusionInMillimeters}
          subject={subject as keyof typeof SUBJECTS}
          hudLabel={convertUnits(distanceToSubjectInInches, 0)}
          title={t.monitor}
          caption={tpl(x.monitorBg, { a: convertUnits(Math.max(8, bgOffset * 0.45), 0), b: convertUnits(bgOffset, 0) })}
          palette={scene.palette}
          exposureDelta={exposureDelta}
          cast={cast}
          noise={grain}
          shutterLabel={isVideo ? `${fps}p ${formatShutter(shutter)}` : formatShutter(shutter)}
          isoLabel={isoLabel}
          recording={isVideo}
          cpl={cplEffect}
          uv={uvOn}
          filterTag={filterTag}
          logView={isLog && !lutPreview}
          profileTag={isLog ? `${logProfile!.name}${lutPreview ? " + LUT" : ""}` : ""}
          backgroundOffsetInches={bgOffset}
          blades={blades}
          catsEye={catsEye}
        />

          {/* Exposure meter */}
          <Box mt={3} px={1}>
            <Flex justify="space-between" align="center" mb={1}>
              <Text fontSize="2xs" fontWeight={700} textTransform="uppercase" letterSpacing="0.08em" color={mutedText}>
                {x.exposure}
              </Text>
              <Badge
                colorScheme={exposureState === "ok" ? "green" : exposureState === "over" ? "orange" : "blue"}
                fontSize="2xs"
                className="num"
              >
                {exposureDelta > 0 ? "+" : ""}
                {exposureDelta.toFixed(1)} EV
              </Badge>
            </Flex>
            <Box position="relative" h="22px">
              <Flex position="absolute" inset={0} justify="space-between" align="flex-end">
                {[-3, -2, -1, 0, 1, 2, 3].map((v) => (
                  <Flex key={v} direction="column" align="center" w="14px">
                    <Box w="1px" h={v === 0 ? "10px" : "6px"} bg={v === 0 ? strongText : mutedText} opacity={v === 0 ? 0.9 : 0.5} />
                    <Text fontSize="9px" color={mutedText} lineHeight="12px" className="num">
                      {v > 0 ? `+${v}` : v}
                    </Text>
                  </Flex>
                ))}
              </Flex>
              <Box
                position="absolute"
                top="-2px"
                w="10px"
                h="10px"
                ml="-5px"
                rounded="full"
                bg={exposureState === "ok" ? "green.400" : exposureState === "over" ? "orange.400" : "blue.400"}
                boxShadow="0 0 0 2px var(--chakra-colors-chakra-body-bg)"
                left={`calc(7px + (100% - 14px) * ${(exposureClamped + 3) / 6})`}
                style={{ transition: "left 0.25s cubic-bezier(.2,.8,.2,1)" }}
              />
            </Box>
          </Box>
        </Box>

        {/* Light & exposure controls */}
        <Box mt={4} {...cardProps} p={4}>
          <SectionTitle index="10">{t.light}</SectionTitle>
          <Text fontSize="sm" mb={1}>{t.lightScene}</Text>
          <Select size="sm" value={sceneId} onChange={(e) => selectScene(e.target.value)}
            bg={nativeSelectStyles.bg} color={nativeSelectStyles.color} borderColor={nativeSelectStyles.borderColor} iconColor={nativeSelectStyles.iconColor} sx={nativeSelectStyles.sx}>
            {SCENES.map((sc) => (
              <option key={sc.id} value={sc.id}>{t.scenes[sc.id] ?? x.scenes[sc.id] ?? SCENE_LABELS[sc.id] ?? sc.id}</option>
            ))}
          </Select>

          <Flex justify="space-between" mt={3}>
            <Text fontSize="sm">{x.bgDistance}</Text>
            <Text fontSize="sm" color={mutedText} fontFamily="mono">{convertUnits(bgOffset, 0)}</Text>
          </Flex>
          <Slider
            aria-label={x.bgDistance}
            value={Math.log(bgOffset)}
            min={Math.log(12)}
            max={Math.log(2000)}
            step={0.01}
            onChange={(v) => setBgOffset(Math.round(Math.exp(v)))}
            colorScheme="brand"
          >
            <SliderTrack><SliderFilledTrack /></SliderTrack>
            <SliderThumb />
          </Slider>
          <Text fontSize="xs" color={mutedText}>{x.bgDistanceHint}</Text>

          <Text fontSize="sm" mt={3} mb={1}>{x.bokehShape}</Text>
          <Wrap spacing={1.5}>
            {[0, 5, 6, 7, 9].map((n) => (
              <WrapItem key={n}>
                <Button
                  size="xs"
                  variant={blades === n ? "solid" : "outline"}
                  colorScheme={blades === n ? "brand" : "gray"}
                  color={blades === n ? "ink.900" : strongText}
                  borderColor={borderColor}
                  fontWeight={500}
                  onClick={() => setBlades(n)}
                >
                  {n === 0 ? x.round : tpl(x.blades, { x: n })}
                </Button>
              </WrapItem>
            ))}
          </Wrap>
          <Checkbox size="sm" mt={2} isChecked={catsEye} onChange={(e) => setCatsEye(e.target.checked)} colorScheme="brand">
            {x.catsEye}
          </Checkbox>

          <Flex justify="space-between" mt={3}>
            <Text fontSize="sm">{t.lightIntensity}</Text>
            <Text fontSize="sm" color={mutedText}>{lightBoost > 0 ? "+" : ""}{lightBoost.toFixed(1)} EV</Text>
          </Flex>
          <Slider aria-label={t.lightIntensity} value={lightBoost} min={-4} max={4} step={0.1} onChange={setLightBoost} colorScheme="yellow">
            <SliderTrack><SliderFilledTrack /></SliderTrack>
            <SliderThumb />
          </Slider>

          <Flex justify="space-between" mt={2}>
            <Text fontSize="sm">{t.lightColor}</Text>
            <Text fontSize="sm" color={mutedText}>{lightK} K</Text>
          </Flex>
          <Slider aria-label={t.lightColor} value={lightK} min={2000} max={10000} step={100} onChange={setLightK}>
            <SliderTrack bgGradient="linear(to-r, #ff8a2a, #ffd9a0, #ffffff, #cfe0ff, #8fb4ff)" h="6px">
              <SliderFilledTrack bg="transparent" />
            </SliderTrack>
            <SliderThumb />
          </Slider>

          <Divider my={3} borderColor={borderColor} />
          <Text fontSize="xs" fontWeight="semibold" color={mutedText} textTransform="uppercase" letterSpacing="wider" mb={2}>
            {t.cameraSettings}
          </Text>
          <Flex gap={2} mb={3}>
            {(["photo", "video"] as const).map((m) => (
              <Button key={m} size="sm" flex={1} colorScheme={m === "video" ? "red" : "blue"}
                variant={shootMode === m ? "solid" : "outline"} onClick={() => setShootMode(m)}>
                {m === "photo" ? `📷 ${t.photo}` : `🎬 ${t.video}`}
              </Button>
            ))}
          </Flex>
          {isVideo ? (
            <>
              <SimpleGrid columns={{ base: 1, xs: 2 }} spacing={2}>
                <Box>
                  <Text fontSize="xs" color={mutedText}>{t.videoSystem}</Text>
                  <Select size="sm" value={vSystem} onChange={(e) => {
                      const sys = e.target.value as VideoSystem;
                      changeVideo(sys, VIDEO_SYSTEMS[sys].fps[0]);
                    }}
                    bg={nativeSelectStyles.bg} color={nativeSelectStyles.color} borderColor={nativeSelectStyles.borderColor} iconColor={nativeSelectStyles.iconColor} sx={nativeSelectStyles.sx}>
                    <option value="PAL">PAL (50 Hz)</option>
                    <option value="NTSC">NTSC (60 Hz)</option>
                  </Select>
                </Box>
                <Box>
                  <Text fontSize="xs" color={mutedText}>{t.frameRate}</Text>
                  <Select size="sm" value={String(fps)} onChange={(e) => changeVideo(vSystem, Number(e.target.value))}
                    bg={nativeSelectStyles.bg} color={nativeSelectStyles.color} borderColor={nativeSelectStyles.borderColor} iconColor={nativeSelectStyles.iconColor} sx={nativeSelectStyles.sx}>
                    {VIDEO_SYSTEMS[vSystem].fps.map((f) => (
                      <option key={f} value={String(f)}>{f === 24 ? "24p (23.98)" : `${f}p`}</option>
                    ))}
                  </Select>
                </Box>
                <Box>
                  <Text fontSize="xs" color={mutedText}>{t.shutter}</Text>
                  <Select size="sm" value={String(vShutter)} onChange={(e) => setVShutter(Number(e.target.value))}
                    bg={nativeSelectStyles.bg} color={nativeSelectStyles.color} borderColor={nativeSelectStyles.borderColor} iconColor={nativeSelectStyles.iconColor} sx={nativeSelectStyles.sx}>
                    {videoShutters(vSystem, fps).map((v) => (
                      <option key={v} value={String(v)}>{formatShutter(v)}</option>
                    ))}
                  </Select>
                </Box>
                <Box>
                  <Text fontSize="xs" color={mutedText}>ISO</Text>
                  <Select size="sm" value={isoAuto ? "auto" : String(Math.max(iso, minIso))}
                    onChange={(e) => {
                      if (e.target.value === "auto") setIsoAuto(true);
                      else { setIsoAuto(false); setIso(Number(e.target.value)); }
                    }}
                    bg={nativeSelectStyles.bg} color={nativeSelectStyles.color} borderColor={nativeSelectStyles.borderColor} iconColor={nativeSelectStyles.iconColor} sx={nativeSelectStyles.sx}>
                    <option value="auto">{t.isoAuto}</option>
                    {[...new Set([minIso, ...ISOS.filter((v) => v >= minIso)])].map((v) => (
                      <option key={v} value={String(v)}>{v}</option>
                    ))}
                  </Select>
                </Box>
              </SimpleGrid>
              <Text fontSize="xs" color={Math.abs(Math.log2(shutter / ideal180)) < 0.2 ? "green.500" : mutedText} mt={2}>
                {Math.abs(Math.log2(shutter / ideal180)) < 0.2 ? "✓ " : ""}{fill(t.rule180, Math.round(1 / ideal180))}
              </Text>
            </>
          ) : (
          <>
          <RadioGroup value={expMode} onChange={(v) => setExpMode(v as "M" | "A")}>
            <Stack direction="row" spacing={4}>
              <Radio value="M" size="sm">{t.modeM}</Radio>
              <Radio value="A" size="sm">{t.modeA}</Radio>
            </Stack>
          </RadioGroup>
          <SimpleGrid columns={{ base: 1, xs: 2 }} spacing={2} mt={2}>
            <Box>
              <Text fontSize="xs" color={mutedText}>{t.shutter}</Text>
              {expMode === "M" ? (
                <Select size="sm" value={String(shutterM)} onChange={(e) => setShutterM(Number(e.target.value))}
                  bg={nativeSelectStyles.bg} color={nativeSelectStyles.color} borderColor={nativeSelectStyles.borderColor} iconColor={nativeSelectStyles.iconColor} sx={nativeSelectStyles.sx}>
                  {SHUTTER_SPEEDS.map((v) => (
                    <option key={v} value={String(v)}>{formatShutter(v)}</option>
                  ))}
                </Select>
              ) : (
                <Text fontSize="md" fontWeight="bold" pt={1}>{formatShutter(shutter)}</Text>
              )}
            </Box>
            <Box>
              <Text fontSize="xs" color={mutedText}>ISO</Text>
              <Select size="sm" value={String(Math.max(iso, minIso))} onChange={(e) => setIso(Number(e.target.value))}
                bg={nativeSelectStyles.bg} color={nativeSelectStyles.color} borderColor={nativeSelectStyles.borderColor} iconColor={nativeSelectStyles.iconColor} sx={nativeSelectStyles.sx}>
                {[...new Set([minIso, ...ISOS.filter((v) => v >= minIso)])].map((v) => (
                  <option key={v} value={String(v)}>{v}</option>
                ))}
              </Select>
            </Box>
          </SimpleGrid>
          </>
          )}
          <Text fontSize="xs" color={mutedText} mt={2}>{t.profile}</Text>
          <Select size="sm" value={isLog ? profileId : "standard"} onChange={(e) => setProfileId(e.target.value)}
            bg={nativeSelectStyles.bg} color={nativeSelectStyles.color} borderColor={nativeSelectStyles.borderColor} iconColor={nativeSelectStyles.iconColor} sx={nativeSelectStyles.sx}>
            <option value="standard">{t.standard}</option>
            {logProfiles.map((p) => (
              <option key={p.id} value={p.id}>{p.name === "Log" && !camera ? t.logGeneric : p.name}</option>
            ))}
          </Select>
          {isLog && (
            <>
              <Checkbox size="sm" mt={2} isChecked={lutPreview} onChange={(e) => setLutPreview(e.target.checked)}>{t.lutPreview}</Checkbox>
              <Text fontSize="xs" color={mutedText} mt={1}>{fill(t.logTip, minIso)}</Text>
            </>
          )}
          <Text fontSize="xs" color={mutedText} mt={2}>{t.wb}</Text>
          <Select size="sm" value={wbMode} onChange={(e) => setWbMode(e.target.value as WbMode)}
            bg={nativeSelectStyles.bg} color={nativeSelectStyles.color} borderColor={nativeSelectStyles.borderColor} iconColor={nativeSelectStyles.iconColor} sx={nativeSelectStyles.sx}>
            {WB_MODES.map((m) => (
              <option key={m} value={m}>{t.wbModes[m]}</option>
            ))}
          </Select>
          {wbMode === "kelvin" && (
            <Box mt={2}>
              <Flex justify="flex-end"><Text fontSize="xs" color={mutedText}>{wbManualK} K</Text></Flex>
              <Slider aria-label={t.wb} value={wbManualK} min={2500} max={10000} step={100} onChange={setWbManualK}>
                <SliderTrack bgGradient="linear(to-r, #8fb4ff, #cfe0ff, #ffffff, #ffd9a0, #ff8a2a)" h="6px">
                  <SliderFilledTrack bg="transparent" />
                </SliderTrack>
                <SliderThumb />
              </Slider>
            </Box>
          )}
          {/* Filters */}
          <Divider my={3} borderColor={borderColor} />
          <Text fontSize="xs" fontWeight="semibold" color={mutedText} textTransform="uppercase" letterSpacing="wider" mb={2}>
            {t.filters}
          </Text>
          <Text fontSize="xs" color={mutedText}>{t.nd}</Text>
          <Select size="sm" value={ndId} onChange={(e) => setNdId(e.target.value)}
            bg={nativeSelectStyles.bg} color={nativeSelectStyles.color} borderColor={nativeSelectStyles.borderColor} iconColor={nativeSelectStyles.iconColor} sx={nativeSelectStyles.sx}>
            {ND_FILTERS.map((n) => (
              <option key={n.id} value={n.id}>
                {n.id === "none" ? t.none : n.id === "vnd" ? t.ndVariable : `${n.label} (${fill(t.stops, n.stops)})`}
              </option>
            ))}
          </Select>
          {ndId === "vnd" && (
            <Box mt={2}>
              <Flex justify="flex-end"><Text fontSize="xs" color={mutedText}>{fill(t.stops, vndStops)}</Text></Flex>
              <Slider aria-label={t.ndVariable} value={vndStops} min={1} max={9} step={0.5} onChange={setVndStops} colorScheme="gray">
                <SliderTrack><SliderFilledTrack /></SliderTrack>
                <SliderThumb />
              </Slider>
            </Box>
          )}
          <Flex gap={4} mt={3} wrap="wrap">
            <Checkbox size="sm" isChecked={cplOn} onChange={(e) => setCplOn(e.target.checked)}>{t.cpl}</Checkbox>
            <Checkbox size="sm" isChecked={uvOn} onChange={(e) => setUvOn(e.target.checked)}>{t.uv}</Checkbox>
          </Flex>
          {cplOn && (
            <Box mt={2}>
              <Flex justify="space-between"><Text fontSize="xs" color={mutedText}>{t.cplRotation}</Text><Text fontSize="xs" color={mutedText}>{cplRot}°</Text></Flex>
              <Slider aria-label={t.cplRotation} value={cplRot} min={0} max={90} step={1} onChange={setCplRot} colorScheme="cyan">
                <SliderTrack><SliderFilledTrack /></SliderTrack>
                <SliderThumb />
              </Slider>
            </Box>
          )}
          {filterStops > 0 && (
            <Text fontSize="xs" color={mutedText} mt={2}>{fill(t.filterLoss, Math.round(filterStops * 10) / 10)}</Text>
          )}

          {(isVideo || expMode === "M") && (
            <Button size="xs" mt={3} variant="outline" colorScheme="teal" w="100%"
              onClick={autoExposeNow}>
              {t.autoExpose}
            </Button>
          )}
          {flickerRisk && (
            <Badge mt={2} colorScheme="orange" variant="subtle" fontSize="xs" whiteSpace="normal" textTransform="none" display="block" px={2} py={1} rounded="md">
              {fill(t.flicker, vSystem === "PAL" ? "1/50, 1/100" : "1/60, 1/120", mainsHz)}
            </Badge>
          )}
          {useAutoIso && autoIsoResult.atLimit && (
            <Badge mt={2} colorScheme="red" variant="subtle" fontSize="xs" whiteSpace="normal" textTransform="none" display="block" px={2} py={1} rounded="md">
              {fill(t.isoLimit, autoIsoResult.display)}
            </Badge>
          )}
          {hasShakeRisk && (
            <Badge mt={2} colorScheme="orange" variant="subtle" fontSize="xs" whiteSpace="normal" textTransform="none" display="block" px={2} py={1} rounded="md">
              {fill(t.shake, shakeLimit)}
            </Badge>
          )}
        </Box>
      </Box>
      </Flex>
    </Box>
  );
}

export default Lenswise;
