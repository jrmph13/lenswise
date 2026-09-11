import React, { useEffect, useState } from "react";
import {
  Box,
  Button,
  Flex,
  HStack,
  IconButton,
  Input,
  SimpleGrid,
  Slider,
  SliderFilledTrack,
  SliderThumb,
  SliderTrack,
  Text,
  Wrap,
  WrapItem,
} from "@chakra-ui/react";
import { FiTrash2 } from "react-icons/fi";
import { Panel, SectionTitle, Readout, FieldLabel, usePalette, tpl } from "./ui";
import {
  focusStack,
  npfSeconds,
  pixelPitchUm,
  rule500Seconds,
  starTrailPixels,
  ndStopsFor,
} from "../lib/optics";
import type { Extra } from "../i18n/extra";

function clamp(v: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, v));
}

// ── Saved setups ──────────────────────────────────────────

export type Snapshot = Record<string, string | number>;
type SavedItem = { name: string; at: number; data: Snapshot };
const STORE = "lenswise-setups";

function readSaved(): SavedItem[] {
  try {
    const v = JSON.parse(localStorage.getItem(STORE) ?? "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

export function SavedSetups({
  x,
  index,
  current,
  summary,
  onLoad,
}: {
  x: Extra;
  index: string;
  current: Snapshot;
  summary: (s: Snapshot) => string;
  onLoad: (s: Snapshot) => void;
}) {
  const c = usePalette();
  const [items, setItems] = useState<SavedItem[]>(readSaved);
  const [name, setName] = useState("");

  useEffect(() => {
    try {
      localStorage.setItem(STORE, JSON.stringify(items));
    } catch {
      /* storage unavailable */
    }
  }, [items]);

  const save = () => {
    const n = name.trim() || summary(current);
    setItems((prev) => [{ name: n, at: Date.now(), data: current }, ...prev.filter((p) => p.name !== n)].slice(0, 30));
    setName("");
  };

  return (
    <Panel>
      <SectionTitle index={index}>{x.saved}</SectionTitle>
      <Flex gap={2} as="form" onSubmit={(e: React.FormEvent) => { e.preventDefault(); save(); }}>
        <Input
          size="sm"
          rounded="4px"
          bg={c.cardBg}
          borderColor={c.border}
          fontFamily="body"
          placeholder={x.savePlaceholder}
          value={name}
          maxLength={40}
          onChange={(e) => setName(e.target.value)}
        />
        <Button size="sm" type="submit" colorScheme="brand" color="ink.900" fontWeight={500} flexShrink={0}>
          {x.save}
        </Button>
      </Flex>
      <Text fontSize="11px" color={c.muted} mt={1.5} mb={2}>
        {x.savedHint}
      </Text>
      {items.length === 0 ? (
        <Text fontSize="13px" color={c.muted} py={2}>
          {x.noneSaved}
        </Text>
      ) : (
        <Box>
          {items.map((it) => (
            <Flex
              key={it.name + it.at}
              align="center"
              justify="space-between"
              gap={2}
              py={2}
              borderTop="1px solid"
              borderColor={c.border}
            >
              <Box minW={0}>
                <Text fontSize="13px" color={c.strong} noOfLines={1}>
                  {it.name}
                </Text>
                <Text fontSize="11px" color={c.muted} fontFamily="mono" noOfLines={1}>
                  {summary(it.data)}
                </Text>
              </Box>
              <HStack spacing={1} flexShrink={0}>
                <Button size="xs" variant="outline" borderColor={c.border} fontWeight={500} onClick={() => onLoad(it.data)}>
                  {x.load}
                </Button>
                <IconButton
                  size="xs"
                  variant="ghost"
                  aria-label={x.remove}
                  icon={<FiTrash2 />}
                  onClick={() => setItems((prev) => prev.filter((p) => p !== it))}
                />
              </HStack>
            </Flex>
          ))}
        </Box>
      )}
    </Panel>
  );
}

// ── Focus stacking ────────────────────────────────────────

export function FocusStackCard({
  x,
  index,
  focal,
  aperture,
  coc,
  distanceMM,
  metric,
  fmt,
}: {
  x: Extra;
  index: string;
  focal: number;
  aperture: number;
  coc: number;
  distanceMM: number;
  metric: boolean;
  fmt: (inches: number) => string;
}) {
  const c = usePalette();
  const [depth, setDepth] = useState(metric ? 5 : 2); // cm or inches
  const [overlap, setOverlap] = useState(20);
  const depthMM = depth * (metric ? 10 : 25.4);
  const steps = focusStack(focal, aperture, coc, distanceMM, depthMM, overlap / 100);
  const shots = steps.length;
  const first = steps[0]?.focus ?? distanceMM;
  const last = steps[steps.length - 1]?.focus ?? distanceMM;
  const avg = shots > 1 ? (last - first) / (shots - 1) : 0;
  const inch = (mm: number) => mm / 25.4;
  const fine = (mm: number) => (metric ? `${(mm / 10).toFixed(mm < 100 ? 2 : 1)} cm` : `${inch(mm).toFixed(2)} in`);

  return (
    <Panel>
      <SectionTitle index={index}>{x.stacking}</SectionTitle>
      <Text fontSize="12px" color={c.muted} mb={3}>
        {x.stackingHint}
      </Text>
      <SimpleGrid columns={{ base: 1, xs: 2 }} spacing={3} mb={3}>
        <Box>
          <FieldLabel>
            {x.subjectDepth} ({metric ? "cm" : "in"})
          </FieldLabel>
          <Input
            size="sm"
            type="number"
            rounded="4px"
            bg={c.cardBg}
            borderColor={c.border}
            min={0.1}
            max={500}
            step={0.5}
            value={depth}
            onChange={(e) => setDepth(clamp(Number(e.target.value) || 0.1, 0.1, 500))}
          />
        </Box>
        <Box>
          <FieldLabel>
            {x.overlap} · {overlap}%
          </FieldLabel>
          <Slider aria-label={x.overlap} value={overlap} min={0} max={50} step={5} onChange={setOverlap} colorScheme="brand" mt={2}>
            <SliderTrack>
              <SliderFilledTrack />
            </SliderTrack>
            <SliderThumb />
          </Slider>
        </Box>
      </SimpleGrid>

      <Readout label={x.shots} value={String(shots)} accent />
      <Readout label={x.firstFocus} value={fmt(inch(first))} />
      <Readout label={x.lastFocus} value={fmt(inch(last))} />
      {shots > 1 && <Readout label={x.stepAvg} value={fine(avg)} />}

      {shots === 1 && (
        <Text fontSize="12px" color={c.muted} mt={2}>
          {x.stackSingle}
        </Text>
      )}
      {shots > 40 && (
        <Text fontSize="12px" color="orange.400" mt={2}>
          {x.stackMany}
        </Text>
      )}
      {shots > 1 && (
        <Wrap spacing={1.5} mt={3}>
          {steps.slice(0, 24).map((s, i) => (
            <WrapItem key={i}>
              <Box
                fontFamily="mono"
                fontSize="11px"
                px={1.5}
                py={0.5}
                border="1px solid"
                borderColor={c.border}
                rounded="3px"
                color={c.strong}
                className="num"
              >
                {i + 1}: {fine(s.focus)}
              </Box>
            </WrapItem>
          ))}
          {steps.length > 24 && (
            <WrapItem>
              <Text fontSize="11px" color={c.muted} px={1}>
                +{steps.length - 24}
              </Text>
            </WrapItem>
          )}
        </Wrap>
      )}
    </Panel>
  );
}

// ── Astro & long exposure ─────────────────────────────────

const TARGETS = [0.5, 2, 15, 60];

export function AstroCard({
  x,
  index,
  focal,
  aperture,
  crop,
  sensorWidth,
  sensorHeight,
  shutter,
  formatShutter,
}: {
  x: Extra;
  index: string;
  focal: number;
  aperture: number;
  crop: number;
  sensorWidth: number;
  sensorHeight: number;
  shutter: number;
  formatShutter: (s: number) => string;
}) {
  const c = usePalette();
  const [mp, setMp] = useState(24);
  const [target, setTarget] = useState(2);
  const pitch = pixelPitchUm(sensorWidth, sensorHeight, mp);
  const npf = npfSeconds(aperture, pitch, focal);
  const r500 = rule500Seconds(focal, crop);
  const trail = starTrailPixels(shutter, focal, pitch);
  const nd = ndStopsFor(shutter, target);
  const secs = (s: number) => (s >= 10 ? s.toFixed(0) : s.toFixed(1));
  const ndName = (stops: number) => {
    if (stops < 0.5) return x.ndNone;
    const r = Math.round(stops);
    return `${r} stops · ND${Math.round(Math.pow(2, r))}`;
  };

  return (
    <Panel>
      <SectionTitle index={index}>{x.astro}</SectionTitle>
      <SimpleGrid columns={{ base: 1, xl: 2 }} spacing={{ base: 2, xl: 6 }}>
        <Box>
          <Box mb={2} maxW="160px">
            <FieldLabel>{x.megapixels}</FieldLabel>
            <Input
              size="sm"
              type="number"
              rounded="4px"
              bg={c.cardBg}
              borderColor={c.border}
              min={1}
              max={200}
              value={mp}
              onChange={(e) => setMp(clamp(Number(e.target.value) || 1, 1, 200))}
            />
          </Box>
          <Readout label={x.pitch} value={pitch.toFixed(2)} unit="µm" />
          <Readout label={x.npf} value={secs(npf)} unit="s" hint={x.npfHint} accent />
          <Readout label={x.rule500} value={secs(r500)} unit="s" hint={x.rule500Hint} />
          <Readout
            label={tpl(x.trailAt, { x: formatShutter(shutter) })}
            value={tpl(x.px, { x: trail < 10 ? trail.toFixed(1) : trail.toFixed(0) })}
            hint={x.trailHint}
            warn={shutter > npf}
          />
        </Box>
        <Box>
          <FieldLabel>
            {x.longExp} · {x.target}
          </FieldLabel>
          <Wrap spacing={2} mb={2}>
            {TARGETS.map((s) => (
              <WrapItem key={s}>
                <Button
                  size="xs"
                  variant={target === s ? "solid" : "outline"}
                  colorScheme={target === s ? "brand" : "gray"}
                  color={target === s ? "ink.900" : c.strong}
                  borderColor={c.border}
                  fontFamily="mono"
                  fontWeight={500}
                  onClick={() => setTarget(s)}
                >
                  {formatShutter(s)}
                </Button>
              </WrapItem>
            ))}
          </Wrap>
          <Text fontSize="12px" color={c.muted} mb={1}>
            {x.waterTips[String(target)]}
          </Text>
          <Readout
            label={x.ndNeeded}
            value={ndName(nd)}
            hint={tpl(x.ndNeededHint, { x: formatShutter(shutter) })}
            accent={nd >= 0.5}
          />
        </Box>
      </SimpleGrid>
    </Panel>
  );
}
