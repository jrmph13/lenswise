// Sensor formats: circle of confusion (mm), sensor height (mm) and crop factor.
// Keys must match the `sensor` values used in data/cameras.ts.

export const CIRCLES_OF_CONFUSION: Record<
  string,
  {
    coc: number;
    sensorHeight: number;
    cropFactor: number;
  }
> = {
  Webcam: {
    coc: 0.002,
    sensorHeight: 3.6,
    cropFactor: 9.6 
  },
  Smartphone: {
    coc: 0.002,
    sensorHeight: 7.3,
    cropFactor: 6.1
  },
  "35mm (full frame)": {
    coc: 0.029,
    sensorHeight: 24,
    cropFactor: 1.0
  },
  "APS-C": {
    coc: 0.019,
    sensorHeight: 15.6,
    cropFactor: 1.52
  },
  "APS-C (Canon)": {
    coc: 0.018,
    sensorHeight: 14.9,
    cropFactor: 1.6
  },
  "1-inch": { coc: 0.011, sensorHeight: 8.8, cropFactor: 2.7 },
  "1/1.1-inch": { coc: 0.0097, sensorHeight: 10.2, cropFactor: 3.0 },
  "1/1.3-inch": { coc: 0.008, sensorHeight: 7.2, cropFactor: 3.6 },
  "1/1.5-inch": { coc: 0.0073, sensorHeight: 6.4, cropFactor: 4.0 },
  "1/2-inch": { coc: 0.0054, sensorHeight: 4.8, cropFactor: 5.4 },
  "Micro Four Thirds": {
    coc: 0.015,
    sensorHeight: 13,
    cropFactor: 2.0
  },
  "44x33 (Medium Format)": {
    coc: 0.035,
    sensorHeight: 32.9,
    cropFactor: 0.79,
  },
  "6x6 (Medium Format)": {
    coc: 0.02,
    sensorHeight: 60,
    cropFactor: 0.55
  },
  "6x7 (Medium Format)": {
    coc: 0.025,
    sensorHeight: 70,
    cropFactor: 0.47
  },
};

