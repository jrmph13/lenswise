// Thin-lens optics shared by the main view, Compare mode and the tools.
// Distances are millimetres unless the name says otherwise.

export type Optics = {
  hyperfocal: number;
  near: number;
  far: number; // Infinity when beyond hyperfocal
  total: number; // Infinity when far is Infinity
};

export function dof(focalMM: number, aperture: number, cocMM: number, subjectMM: number): Optics {
  const H = focalMM + (focalMM * focalMM) / (aperture * cocMM);
  const near = (H * subjectMM) / (H + (subjectMM - focalMM));
  const farDen = H - (subjectMM - focalMM);
  const far = farDen <= 0 ? Infinity : (H * subjectMM) / farDen;
  return { hyperfocal: H, near, far, total: far - near };
}

/** Blur-disc diameter on the sensor for something at `objectMM` when focused at `subjectMM`. */
export function blurDisc(focalMM: number, aperture: number, subjectMM: number, objectMM: number) {
  const sMinusF = Math.max(1e-3, subjectMM - focalMM);
  if (!Number.isFinite(objectMM)) return (focalMM * focalMM) / (aperture * sMinusF);
  return (focalMM * focalMM * Math.abs(objectMM - subjectMM)) / (aperture * objectMM * sMinusF);
}

/** Height of the scene covered by the frame at a given distance. */
export function frameHeightAt(focalMM: number, sensorHeightMM: number, distanceMM: number) {
  return (sensorHeightMM * Math.max(1e-3, distanceMM - focalMM)) / focalMM;
}

/** Subject distance that gives the same frame height with a different lens/sensor. */
export function matchFramingDistance(
  targetFrameHeightMM: number,
  focalMM: number,
  sensorHeightMM: number
) {
  return (targetFrameHeightMM * focalMM) / sensorHeightMM + focalMM;
}

// ── Astro & long exposure

/** Pixel pitch in µm from sensor width and megapixels (assumes 3:2 unless ratio given). */
export function pixelPitchUm(sensorWidthMM: number, sensorHeightMM: number, megapixels: number) {
  const ratio = sensorWidthMM / sensorHeightMM;
  const pixelsWide = Math.sqrt(megapixels * 1e6 * ratio);
  return (sensorWidthMM * 1000) / pixelsWide;
}

/** NPF rule (simple form): longest exposure in seconds before stars visibly trail. */
export function npfSeconds(aperture: number, pitchUm: number, focalMM: number) {
  return (35 * aperture + 30 * pitchUm) / focalMM;
}

/** 500 rule using the 35mm-equivalent focal length. */
export function rule500Seconds(focalMM: number, cropFactor: number) {
  return 500 / (focalMM * cropFactor);
}

/** Star movement on the sensor in pixels for an exposure, at the celestial equator (worst case). */
export function starTrailPixels(seconds: number, focalMM: number, pitchUm: number) {
  const radPerSecond = (2 * Math.PI) / 86164; // sidereal day
  const trailMM = focalMM * Math.tan(radPerSecond * seconds);
  return (trailMM * 1000) / pitchUm;
}

/** ND strength (stops) needed to stretch the current shutter to a target time. */
export function ndStopsFor(currentSeconds: number, targetSeconds: number) {
  return Math.max(0, Math.log2(targetSeconds / currentSeconds));
}

// ── Focus stacking

export function focusStack(
  focalMM: number,
  aperture: number,
  cocMM: number,
  startMM: number,
  depthMM: number,
  overlap = 0.2
) {
  const end = startMM + depthMM;
  const steps: { focus: number; near: number; far: number }[] = [];
  // Place the first shot so its near limit sits on the front of the subject, then walk back.
  let focus = startMM;
  for (let guard = 0; guard < 400; guard++) {
    // nudge focus forward until near limit ≈ the required start
    const want = steps.length ? steps[steps.length - 1].far - (steps[steps.length - 1].far - steps[steps.length - 1].near) * overlap : startMM;
    let lo = want;
    let hi = want * 4 + 1000;
    for (let i = 0; i < 40; i++) {
      const mid = (lo + hi) / 2;
      const d = dof(focalMM, aperture, cocMM, mid);
      if (d.near < want) lo = mid;
      else hi = mid;
    }
    focus = (lo + hi) / 2;
    const d = dof(focalMM, aperture, cocMM, focus);
    steps.push({ focus, near: d.near, far: d.far });
    if (d.far >= end || !Number.isFinite(d.far)) break;
  }
  return steps;
}
