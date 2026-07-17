import React, { useState } from "react";
import { View, Text, TextInput, Pressable, StyleSheet, ActivityIndicator } from "react-native";
import { useTheme, getEditorial, EditorialFont } from "@/constants/theme";
import { PepperDraftReview } from "@/features/agent";
import type { UseAgentJobReturn } from "@/features/agent";

export function PepperCompose({ agent }: { agent: UseAgentJobReturn }) {
  const { isDark } = useTheme();
  const e = getEditorial(isDark);
  const [prompt, setPrompt] = useState("");

  if (agent.status === "DRAFT_READY" && agent.draft) {
    return (
      <View style={styles.container}>
        <PepperDraftReview draft={agent.draft} model={agent.model} />
      </View>
    );
  }

  if (agent.status === "PENDING" || agent.status === "RESEARCHING") {
    return (
      <View style={styles.container}>
        <View style={[styles.progressBox, { backgroundColor: e.surfaceAlt, borderColor: e.border }]}>
          <View style={styles.progressRow}>
            <View style={[styles.avatar, { backgroundColor: e.lime }]}>
              <Text style={[styles.avatarGlyph, { color: e.onLime }]}>✦</Text>
            </View>
            <View style={styles.progressTextGroup}>
              <Text style={[styles.progressLabel, { color: e.ink }]}>
                {agent.status === "PENDING" ? "Pepper is preparing…" : "Pepper is researching…"}
              </Text>
              <Text style={[styles.progressSub, { color: e.muted }]}>
                {agent.status === "PENDING"
                  ? "Starting up the research engine."
                  : "Scanning sources and drafting your post."}
              </Text>
            </View>
          </View>
          <ActivityIndicator testID="pepper-progress-indicator" color={e.lime} style={styles.spinner} />
        </View>
      </View>
    );
  }

  if (agent.failureKind === "poll_network") {
    return (
      <View style={styles.container}>
        <View style={[styles.errorBox, { backgroundColor: e.surfaceAlt, borderColor: e.border }]}>
          <Text style={[styles.errorTitle, { color: e.ink }]}>Connection lost</Text>
          <Text style={[styles.errorBody, { color: e.secondary }]}>
            Pepper was mid-research but we lost the connection. Your job is still running.
          </Text>
          <Pressable
            onPress={agent.resumePolling}
            accessibilityRole="button"
            accessibilityLabel="Retry connection"
            style={[styles.errorCta, { backgroundColor: e.lime }]}
          >
            <Text style={[styles.errorCtaText, { color: e.onLime }]}>Retry connection</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  if (agent.failureKind === "job_failed" || agent.failureKind === "start_network") {
    return (
      <View style={styles.container}>
        <View style={[styles.errorBox, { backgroundColor: e.surfaceAlt, borderColor: e.border }]}>
          <Text style={[styles.errorTitle, { color: e.coral }]}>
            {agent.failureKind === "start_network"
              ? "Couldn't reach Pepper"
              : "Pepper couldn't complete the draft"}
          </Text>
          <Text style={[styles.errorBody, { color: e.secondary }]}>
            {agent.failureKind === "start_network"
              ? "Check your connection and try again."
              : agent.errorCode
                ? `Research failed (${agent.errorCode}). Try a different topic or try again.`
                : "An error occurred during research. Try again."}
          </Text>
          <Pressable
            onPress={agent.reset}
            accessibilityRole="button"
            accessibilityLabel="Try again"
            style={[styles.errorCta, { backgroundColor: e.lime }]}
          >
            <Text style={[styles.errorCtaText, { color: e.onLime }]}>Try again</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  // Idle or starting
  const isStarting = agent.starting;
  return (
    <View style={styles.container}>
      <Text style={[styles.label, { color: e.muted }]}>PROMPT</Text>
      <View style={[styles.promptBox, { backgroundColor: e.surfaceAlt, borderColor: e.border }]}>
        <View style={styles.promptIntro}>
          <View style={[styles.avatar, { backgroundColor: e.lime }]}>
            <Text style={[styles.avatarGlyph, { color: e.onLime }]}>✦</Text>
          </View>
          <Text style={[styles.introText, { color: e.ink }]}>
            Give Pepper a topic to research, collect from various sources, and write your post for
            you.
          </Text>
        </View>

        <TextInput
          value={prompt}
          onChangeText={setPrompt}
          placeholder="e.g. The impact of four-day work weeks on productivity and hiring…"
          placeholderTextColor={e.muted}
          multiline
          editable={!isStarting}
          style={[styles.promptInput, { backgroundColor: e.bg, borderColor: e.border, color: e.secondary }]}
        />

        <View style={styles.promptFooter}>
          <Text style={[styles.footerNote, { color: e.chipText }]}>SCANS UP TO 8 SOURCES</Text>
          <Pressable
            onPress={() => { void agent.start(prompt); }}
            accessibilityRole="button"
            accessibilityLabel="Research and write"
            disabled={isStarting || !prompt.trim()}
            style={[
              styles.cta,
              { backgroundColor: e.lime, opacity: isStarting || !prompt.trim() ? 0.6 : 1 },
            ]}
          >
            <Text style={[styles.ctaText, { color: e.onLime }]}>
              {isStarting ? "Researching…" : "Research & write  →"}
            </Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.labelRow}>
        <Text style={[styles.label, { color: e.muted }]}>SUPPORT QUESTION </Text>
        <Text style={[styles.label, { color: e.chipText }]}>· PEPPER SUGGESTS</Text>
      </View>
      <View style={[styles.suggestBlock, { backgroundColor: e.bg, borderColor: e.border }]}>
        <View style={styles.quoteRow}>
          <Text style={[styles.quoteMark, { color: e.lime }]}>{"“"}</Text>
          <Text style={[styles.suggestText, { color: e.ink }]}>
            {"Pepper’s suggested motion appears here after it drafts your post."}
          </Text>
        </View>
        <View style={styles.voteRow}>
          <View style={[styles.votePill, { borderColor: e.teal }]}>
            <Text style={[styles.votePillText, { color: e.teal }]}>AGREE</Text>
          </View>
          <View style={[styles.votePill, { borderColor: e.coral }]}>
            <Text style={[styles.votePillText, { color: e.coral }]}>DISAGREE</Text>
          </View>
        </View>
      </View>
    </View>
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
  labelRow: {
    flexDirection: "row",
    marginTop: 8,
  },
  promptBox: {
    borderRadius: 14,
    borderWidth: 1.5,
    padding: 15,
  },
  promptIntro: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 9,
    marginBottom: 12,
  },
  avatar: {
    width: 26,
    height: 26,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarGlyph: {
    fontSize: 13,
  },
  introText: {
    flex: 1,
    fontFamily: EditorialFont.serifRegular,
    fontSize: 16,
    lineHeight: 22,
  },
  promptInput: {
    minHeight: 66,
    borderRadius: 11,
    borderWidth: 1,
    padding: 12,
    fontFamily: EditorialFont.sans,
    fontSize: 13.5,
    lineHeight: 20,
    textAlignVertical: "top",
  },
  promptFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 11,
  },
  footerNote: {
    fontFamily: EditorialFont.mono,
    fontSize: 9,
    letterSpacing: 0.8,
  },
  cta: {
    height: 32,
    paddingHorizontal: 15,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  ctaText: {
    fontFamily: EditorialFont.sansBold,
    fontWeight: "700",
    fontSize: 12.5,
  },
  suggestBlock: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 15,
  },
  quoteRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  quoteMark: {
    fontFamily: EditorialFont.serif,
    fontSize: 30,
    lineHeight: 24,
  },
  suggestText: {
    flex: 1,
    fontFamily: EditorialFont.serifItalic,
    fontStyle: "italic",
    fontSize: 16.5,
    lineHeight: 21,
  },
  voteRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 13,
  },
  votePill: {
    flex: 1,
    height: 30,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  votePillText: {
    fontFamily: EditorialFont.mono,
    fontSize: 10,
    letterSpacing: 0.8,
  },
  progressBox: {
    borderRadius: 14,
    borderWidth: 1.5,
    padding: 15,
    gap: 16,
  },
  progressRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  progressTextGroup: {
    flex: 1,
    gap: 3,
  },
  progressLabel: {
    fontFamily: EditorialFont.sansBold,
    fontWeight: "700",
    fontSize: 14,
  },
  progressSub: {
    fontFamily: EditorialFont.sans,
    fontSize: 12.5,
    lineHeight: 18,
  },
  spinner: {
    alignSelf: "flex-start",
  },
  errorBox: {
    borderRadius: 14,
    borderWidth: 1.5,
    padding: 15,
    gap: 10,
  },
  errorTitle: {
    fontFamily: EditorialFont.sansBold,
    fontWeight: "700",
    fontSize: 14,
  },
  errorBody: {
    fontFamily: EditorialFont.sans,
    fontSize: 13,
    lineHeight: 19,
  },
  errorCta: {
    alignSelf: "flex-start",
    height: 34,
    paddingHorizontal: 16,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  errorCtaText: {
    fontFamily: EditorialFont.sansBold,
    fontWeight: "700",
    fontSize: 13,
  },
});
