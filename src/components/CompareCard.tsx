import { useState } from "react";
import { Box, Button, Checkbox, Flex, Input, Select, SimpleGrid, Text, useColorMode } from "@chakra-ui/react";
import { Panel, SectionTitle, FieldLabel, usePalette, tpl } from "./ui";
import { dof, blurDisc, frameHeightAt, matchFramingDistance } from "../lib/optics";
import { buildNativeSelectStyles } from "../lib/nativeSelect";
import { CIRCLES_OF_CONFUSION } from "../data/sensors";
import type { Extra } from "../i18n/extra";

export type Setup = {
  focal: number;
  aperture: number;
  sensor: string;
  coc: number;
  sensorHeight: number;
  crop: number;
  distanceMM: number;
};

type Props = {
  x: Extra;
  index: string;
  a: Setup;
  sensorName: (k: string) => string;
  fmt: (inches: number) => string;
  labels: { near: string; far: string; total: string };
  onUseB: (b: { focal: number; aperture: number; sensor: string; distanceInches: number }) => void;
};

function clamp(v: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, v));
}

function describe(s: Setup) {
  const d = dof(s.focal, s.aperture, s.coc, s.distanceMM);
  const bgPct = (blurDisc(s.focal, s.aperture, s.distanceMM, Infinity) / s.sensorHeight) * 100;
  return { ...d, bgPct };
}

export default function CompareCard({ x, index, a, sensorName, fmt, labels, onUseB }: Props) {
  const c = usePalette();
  const { colorMode } = useColorMode();
  const sel = buildNativeSelectStyles(colorMode);

  const [focalB, setFocalB] = useState(56);
  const [apertureB, setApertureB] = useState(1.2);
  const [sensorB, setSensorB] = useState("APS-C");
  const [match, setMatch] = useState(true);

  const sb = CIRCLES_OF_CONFUSION[sensorB];
  const frameA = frameHeightAt(a.focal, a.sensorHeight, a.distanceMM);
  const distB = match ? matchFramingDistance(frameA, focalB, sb.sensorHeight) : a.distanceMM;
  const b: Setup = {
    focal: focalB,
    aperture: apertureB,
    sensor: sensorB,
    coc: sb.coc,
    sensorHeight: sb.sensorHeight,
    crop: sb.cropFactor,
    distanceMM: distB,
  };
  const A = describe(a);
  const B = describe(b);

  const mmToIn = (mm: number) => mm / 25.4;
  const dofStr = (mm: number) => (Number.isFinite(mm) ? fmt(mmToIn(mm)) : "∞");
  const ratio = B.bgPct / A.bgPct;

  const rows: { label: string; hint?: string; a: string; b: string; better?: "a" | "b" }[] = [
    {
      label: x.eq35,
      a: `${Math.round(a.focal * a.crop)}mm f/${(a.aperture * a.crop).toFixed(1)}`,
      b: `${Math.round(b.focal * b.crop)}mm f/${(b.aperture * b.crop).toFixed(1)}`,
    },
    { label: x.distance, a: fmt(mmToIn(a.distanceMM)), b: fmt(mmToIn(b.distanceMM)) },
    { label: labels.near, a: dofStr(A.near), b: dofStr(B.near) },
    { label: labels.far, a: dofStr(A.far), b: dofStr(B.far) },
    {
      label: labels.total,
      a: dofStr(A.total),
      b: dofStr(B.total),
      better: !Number.isFinite(A.total) && !Number.isFinite(B.total) ? undefined : A.total < B.total ? "a" : "b",
    },
    {
      label: x.bgBlurFrame,
      hint: x.bgBlurFrameHint,
      a: `${A.bgPct.toFixed(2)}%`,
      b: `${B.bgPct.toFixed(2)}%`,
      better: Math.abs(ratio - 1) < 0.05 ? undefined : ratio > 1 ? "b" : "a",
    },
  ];

  const verdict =
    Math.abs(ratio - 1) < 0.08
      ? x.same
      : ratio > 1
      ? tpl(x.verdict, { a: "B", b: "A", x: ratio.toFixed(1) })
      : tpl(x.verdict, { a: "A", b: "B", x: (1 / ratio).toFixed(1) });

  const numInput = {
    size: "sm" as const,
    type: "number",
    bg: c.cardBg,
    borderColor: c.border,
    rounded: "4px",
  };

  return (
    <Panel>
      <SectionTitle index={index}>{x.compare}</SectionTitle>
      <Text fontSize="12px" color={c.muted} mb={3}>
        {x.compareHint}
      </Text>

      <SimpleGrid columns={{ base: 1, xs: 3 }} spacing={2} mb={2}>
        <Box>
          <FieldLabel>B · {x.focal}</FieldLabel>
          <Input
            {...numInput}
            min={3}
            max={800}
            value={focalB}
            onChange={(e) => setFocalB(clamp(Number(e.target.value) || 1, 1, 800))}
          />
        </Box>
        <Box>
          <FieldLabel>B · {x.aperture}</FieldLabel>
          <Input
            {...numInput}
            min={0.7}
            max={32}
            step={0.1}
            value={apertureB}
            onChange={(e) => setApertureB(clamp(Number(e.target.value) || 1, 0.7, 32))}
          />
        </Box>
        <Box>
          <FieldLabel>B · {x.sensor}</FieldLabel>
          <Select
            size="sm"
            value={sensorB}
            onChange={(e) => setSensorB(e.target.value)}
            bg={sel.bg}
            color={sel.color}
            borderColor={sel.borderColor}
            iconColor={sel.iconColor}
            sx={sel.sx}
          >
            {Object.keys(CIRCLES_OF_CONFUSION).map((k) => (
              <option key={k} value={k}>
                {sensorName(k)}
              </option>
            ))}
          </Select>
        </Box>
      </SimpleGrid>
      <Checkbox size="sm" isChecked={match} onChange={(e) => setMatch(e.target.checked)} mb={3} colorScheme="brand">
        <Text fontSize="12px">{x.matchFraming}</Text>
      </Checkbox>

      <Box overflowX="auto">
        <Box
          as="table"
          w="100%"
          fontSize={{ base: "12px", sm: "13px" }}
          sx={{ borderCollapse: "collapse", "td, th": { py: "7px", px: "6px" } }}
        >
          <Box as="thead">
            <Box as="tr" color={c.muted} fontSize="11px" textTransform="uppercase" letterSpacing="0.08em">
              <Box as="th" textAlign="left" fontWeight={500} />
              <Box as="th" textAlign="right" fontWeight={500}>
                {x.setupA}
              </Box>
              <Box as="th" textAlign="right" fontWeight={500}>
                {x.setupB}
              </Box>
            </Box>
          </Box>
          <Box as="tbody">
            {rows.map((r) => (
              <Box as="tr" key={r.label} borderTop="1px solid" borderColor={c.border}>
                <Box as="td" color={c.strong}>
                  {r.label}
                  {r.hint && (
                    <Text fontSize="10px" color={c.muted} lineHeight="1.25" maxW="220px">
                      {r.hint}
                    </Text>
                  )}
                </Box>
                <Box
                  as="td"
                  textAlign="right"
                  fontFamily="mono"
                  className="num"
                  whiteSpace="nowrap"
                  color={r.better === "a" ? "brand.500" : c.strong}
                  fontWeight={r.better === "a" ? 600 : 400}
                >
                  {r.a}
                </Box>
                <Box
                  as="td"
                  textAlign="right"
                  fontFamily="mono"
                  className="num"
                  whiteSpace="nowrap"
                  color={r.better === "b" ? "brand.500" : c.strong}
                  fontWeight={r.better === "b" ? 600 : 400}
                >
                  {r.b}
                </Box>
              </Box>
            ))}
          </Box>
        </Box>
      </Box>

      <Flex mt={3} justify="space-between" align="center" gap={3} wrap="wrap">
        <Text fontSize="13px" color={c.strong}>
          {verdict}
        </Text>
        <Button
          size="sm"
          variant="outline"
          borderColor={c.border}
          fontWeight={500}
          onClick={() =>
            onUseB({ focal: focalB, aperture: apertureB, sensor: sensorB, distanceInches: clamp(distB / 25.4, 10, 400) })
          }
        >
          {x.useB}
        </Button>
      </Flex>
    </Panel>
  );
}
