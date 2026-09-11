import React from "react";
import { Box, Flex, HStack, Text, useColorModeValue, type BoxProps } from "@chakra-ui/react";

export function usePalette() {
  return {
    cardBg: useColorModeValue("white", "ink.800"),
    subtleBg: useColorModeValue("ink.50", "ink.750"),
    border: useColorModeValue("ink.200", "whiteAlpha.100"),
    muted: useColorModeValue("ink.500", "ink.400"),
    strong: useColorModeValue("ink.900", "white"),
  };
}

export function Panel({ children, ...rest }: BoxProps) {
  const c = usePalette();
  return (
    <Box
      bg={c.cardBg}
      border="1px solid"
      borderColor={c.border}
      rounded="card"
      mx={{ base: 2, xs: 3, md: 5 }}
      mt={4}
      px={{ base: 3, sm: 5 }}
      py={4}
      minW={0}
      {...rest}
    >
      {children}
    </Box>
  );
}

export function SectionTitle({
  index,
  children,
  right,
}: {
  index: string;
  children: React.ReactNode;
  right?: React.ReactNode;
}) {
  const c = usePalette();
  return (
    <Flex
      align="baseline"
      justify="space-between"
      mb={4}
      pb={2}
      borderBottom="1px solid"
      borderColor={c.border}
      columnGap={3}
      rowGap={1}
      wrap="wrap"
    >
      <HStack spacing={3} align="baseline">
        <Text fontFamily="mono" fontSize="11px" color="brand.500">
          {index}
        </Text>
        <Text fontSize="11px" fontWeight={600} color={c.strong} textTransform="uppercase" letterSpacing="0.12em">
          {children}
        </Text>
      </HStack>
      {right}
    </Flex>
  );
}

export function Readout({
  label,
  value,
  unit,
  hint,
  warn,
  accent,
}: {
  label: string;
  value: string;
  unit?: string;
  hint?: string;
  warn?: boolean;
  accent?: boolean;
}) {
  const c = usePalette();
  return (
    <Flex
      justify="space-between"
      align="baseline"
      py={1.5}
      borderBottom="1px dashed"
      borderColor={c.border}
      columnGap={3}
      wrap="wrap"
    >
      <Box minW={0}>
        <Text fontSize="13px" color={c.strong}>
          {label}
        </Text>
        {hint && (
          <Text fontSize="11px" color={c.muted} lineHeight="1.3">
            {hint}
          </Text>
        )}
      </Box>
      <Text
        fontFamily="mono"
        fontSize="13px"
        color={warn ? "orange.400" : accent ? "brand.500" : c.strong}
        whiteSpace="nowrap"
        className="num"
        ml="auto"
      >
        {value}
        {unit && (
          <Text as="span" color={c.muted} ml={1}>
            {unit}
          </Text>
        )}
      </Text>
    </Flex>
  );
}

export function FieldLabel({ children }: { children: React.ReactNode }) {
  const c = usePalette();
  return (
    <Text fontSize="11px" color={c.muted} textTransform="uppercase" letterSpacing="0.08em" mb={1}>
      {children}
    </Text>
  );
}

/** Replace {x}/{a}/{b} placeholders. */
export function tpl(s: string, vars: Record<string, string | number>) {
  return s.replace(/\{(\w+)\}/g, (_m, k) => String(vars[k] ?? ""));
}
