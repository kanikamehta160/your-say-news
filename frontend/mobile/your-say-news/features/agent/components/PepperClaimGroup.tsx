import React from "react";
import { View, Text, Pressable, StyleSheet, Linking } from "react-native";
import { EditorialFont, getEditorial } from "@/constants/theme";
import type { AgentClaim, AgentSource } from "../types";

type Editorial = ReturnType<typeof getEditorial>;

interface Props {
  label: string;
  claims: AgentClaim[];
  sources: AgentSource[];
  accentColor?: string;
  e: Editorial;
}

export function PepperClaimGroup({ label, claims, sources, accentColor, e }: Props) {
  const sourceMap = new Map(sources.map((s) => [s.url, s]));

  return (
    <View style={styles.group}>
      <Text style={[styles.groupLabel, { color: accentColor ?? e.muted }]}>{label}</Text>
      {claims.map((claim, i) => (
        <View
          key={i}
          style={[styles.claim, { borderLeftColor: accentColor ?? e.border, backgroundColor: e.surface }]}
        >
          <Text style={[styles.claimText, { color: e.ink }]}>{claim.text}</Text>
          {claim.sourceUrls.length > 0 && (
            <View style={styles.links}>
              {claim.sourceUrls.map((url, j) => {
                const source = sourceMap.get(url);
                // Degrade gracefully: title → publisher → bare URL
                const linkLabel = source?.title ?? source?.publisher ?? url;
                return <SourceLink key={j} url={url} label={linkLabel} e={e} />;
              })}
            </View>
          )}
        </View>
      ))}
    </View>
  );
}

function SourceLink({ url, label, e }: { url: string; label: string; e: Editorial }) {
  const handlePress = async () => {
    try {
      const canOpen = await Linking.canOpenURL(url);
      if (canOpen) Linking.openURL(url);
    } catch {
      // Degrade silently — the link text is still visible
    }
  };

  return (
    <Pressable
      onPress={handlePress}
      accessibilityRole="link"
      accessibilityLabel={`Source: ${label}`}
      style={styles.link}
    >
      <Text style={[styles.linkText, { color: e.teal }]} numberOfLines={1}>
        ↗ {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  group: {
    gap: 8,
  },
  groupLabel: {
    fontFamily: EditorialFont.mono,
    fontSize: 10,
    letterSpacing: 1.4,
  },
  claim: {
    borderLeftWidth: 2,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  claimText: {
    fontFamily: EditorialFont.sans,
    fontSize: 13.5,
    lineHeight: 20,
  },
  links: {
    gap: 4,
  },
  link: {
    alignSelf: "flex-start",
  },
  linkText: {
    fontFamily: EditorialFont.mono,
    fontSize: 11,
  },
});
