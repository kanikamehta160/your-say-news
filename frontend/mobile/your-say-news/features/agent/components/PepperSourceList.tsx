import React from "react";
import { View, Text, Pressable, StyleSheet, Linking } from "react-native";
import { EditorialFont, getEditorial } from "@/constants/theme";
import type { AgentSource } from "../types";

type Editorial = ReturnType<typeof getEditorial>;

export function PepperSourceList({ sources, e }: { sources: AgentSource[]; e: Editorial }) {
  if (sources.length === 0) return null;

  return (
    <View style={styles.container}>
      <Text style={[styles.label, { color: e.muted }]}>SOURCES REVIEWED</Text>
      {sources.map((source, i) => (
        <SourceRow key={i} source={source} e={e} />
      ))}
    </View>
  );
}

function SourceRow({ source, e }: { source: AgentSource; e: Editorial }) {
  const handlePress = async () => {
    try {
      const canOpen = await Linking.canOpenURL(source.url);
      if (canOpen) Linking.openURL(source.url);
    } catch {
      // Degrade silently
    }
  };

  const accessLabel = [source.title, source.publisher]
    .filter(Boolean)
    .join(", ") || source.url;

  return (
    <Pressable
      onPress={handlePress}
      accessibilityRole="link"
      accessibilityLabel={`Source: ${accessLabel}, opens in browser`}
      style={[styles.row, { borderColor: e.border, backgroundColor: e.surface }]}
    >
      {!!source.title && (
        <Text style={[styles.title, { color: e.ink }]} numberOfLines={2}>
          {source.title}
        </Text>
      )}
      {!!source.publisher && (
        <Text style={[styles.publisher, { color: e.muted }]}>{source.publisher}</Text>
      )}
      <Text style={[styles.url, { color: e.teal }]} numberOfLines={1}>
        {source.url}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 8,
  },
  label: {
    fontFamily: EditorialFont.mono,
    fontSize: 10,
    letterSpacing: 1.4,
  },
  row: {
    borderWidth: 1,
    borderRadius: 11,
    paddingHorizontal: 13,
    paddingVertical: 11,
    gap: 3,
  },
  title: {
    fontFamily: EditorialFont.sansBold,
    fontWeight: "700",
    fontSize: 13,
    lineHeight: 18,
  },
  publisher: {
    fontFamily: EditorialFont.mono,
    fontSize: 10,
    letterSpacing: 0.4,
  },
  url: {
    fontFamily: EditorialFont.mono,
    fontSize: 10,
  },
});
