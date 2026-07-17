import React, { useState } from "react";
import { View, Text, Pressable, StyleSheet } from "react-native";
import { useTheme, getEditorial, EditorialFont } from "@/constants/theme";
import type { AgentDraft } from "../types";
import { PepperClaimGroup } from "./PepperClaimGroup";
import { PepperSourceList } from "./PepperSourceList";

const AI_DISCLOSURE_TITLE = "AI-assisted research by Pepper";
const AI_DISCLOSURE_BODY =
  "Pepper researched current web sources and prepared this draft. " +
  "Generated wording and source associations may contain errors. " +
  "Review the draft and linked sources before publishing.";

const FIXTURE_WARNING_TITLE = "Development fixture — not live research";
const FIXTURE_WARNING_BODY =
  "This draft uses deterministic test content. Its claims and sources are not real research and must not be published.";

export function PepperDraftReview({ draft, model }: { draft: AgentDraft; model?: string | null }) {
  const { isDark } = useTheme();
  const e = getEditorial(isDark);
  const [acknowledged, setAcknowledged] = useState(false);
  const isFixture = model?.startsWith("pepper-dev-fixture-") === true;

  return (
    <View style={styles.container}>
      {/* FIXTURE WARNING — shown only for dev fixture content */}
      {isFixture && (
        <View
          style={[styles.fixtureWarning, { backgroundColor: e.coral, borderColor: e.coral }]}
          accessibilityRole="text"
        >
          <Text style={[styles.fixtureWarningTitle, { color: e.onLime }]}>{FIXTURE_WARNING_TITLE}</Text>
          <Text style={[styles.fixtureWarningBody, { color: e.onLime }]}>{FIXTURE_WARNING_BODY}</Text>
        </View>
      )}

      {/* SUPPORT QUESTION */}
      <Text style={[styles.sectionLabel, { color: e.muted }]}>SUGGESTED SUPPORT QUESTION</Text>
      <View style={[styles.questionBlock, { borderColor: e.border }]}>
        <Text style={[styles.questionMark, { color: e.lime }]}>{"“"}</Text>
        <Text style={[styles.questionText, { color: e.ink }]}>{draft.supportQuestion}</Text>
      </View>

      {/* SUMMARY CLAIMS */}
      {draft.summaryClaims.length > 0 && (
        <PepperClaimGroup
          label="SUMMARY"
          claims={draft.summaryClaims}
          sources={draft.sources}
          e={e}
        />
      )}

      {/* CASE FOR */}
      {draft.caseForClaims.length > 0 && (
        <PepperClaimGroup
          label="WHAT SUPPORTERS ARGUE"
          claims={draft.caseForClaims}
          sources={draft.sources}
          accentColor={e.teal}
          e={e}
        />
      )}

      {/* CASE AGAINST */}
      {draft.caseAgainstClaims.length > 0 && (
        <PepperClaimGroup
          label="WHAT OPPONENTS ARGUE"
          claims={draft.caseAgainstClaims}
          sources={draft.sources}
          accentColor={e.coral}
          e={e}
        />
      )}

      {/* IMAGE GUIDANCE — optional */}
      {(draft.imageBrief || draft.imageSearchQuery) && (
        <View style={styles.imageSection}>
          <Text style={[styles.sectionLabel, { color: e.muted }]}>IMAGE GUIDANCE</Text>
          {!!draft.imageBrief && (
            <Text style={[styles.imageText, { color: e.ink }]}>{draft.imageBrief}</Text>
          )}
          {!!draft.imageSearchQuery && (
            <Text style={[styles.imageQuery, { color: e.muted }]}>
              Search: {draft.imageSearchQuery}
            </Text>
          )}
        </View>
      )}

      {/* SOURCES */}
      <PepperSourceList sources={draft.sources} e={e} />

      {/* AI DISCLOSURE */}
      <View
        style={[styles.disclosure, { backgroundColor: e.surfaceAlt, borderColor: e.border }]}
        accessibilityRole="text"
      >
        <Text style={[styles.disclosureTitle, { color: e.ink }]}>{AI_DISCLOSURE_TITLE}</Text>
        <Text style={[styles.disclosureBody, { color: e.secondary }]}>{AI_DISCLOSURE_BODY}</Text>
      </View>

      {/* HUMAN-REVIEW ACKNOWLEDGEMENT */}
      <Pressable
        onPress={() => setAcknowledged((v) => !v)}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: acknowledged }}
        accessibilityLabel="I have reviewed Pepper's draft and its linked sources"
        style={[styles.ackRow, { borderColor: acknowledged ? e.lime : e.border }]}
      >
        <View
          style={[
            styles.checkbox,
            {
              borderColor: acknowledged ? e.lime : e.border,
              backgroundColor: acknowledged ? e.lime : "transparent",
            },
          ]}
        >
          {acknowledged && (
            <Text style={[styles.checkmark, { color: e.onLime }]}>✓</Text>
          )}
        </View>
        <Text style={[styles.ackText, { color: e.ink }]}>
          I have reviewed Pepper{"'"}s draft and its linked sources.
        </Text>
      </Pressable>

      {/* LOCAL COMPLETION STATE */}
      {acknowledged && (
        <View
          style={[styles.draftReviewed, { backgroundColor: e.lime }]}
          accessibilityRole="text"
          accessibilityLabel="Draft reviewed"
        >
          <Text style={[styles.draftReviewedText, { color: e.onLime }]}>Draft reviewed</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 16,
  },
  sectionLabel: {
    fontFamily: EditorialFont.mono,
    fontSize: 10,
    letterSpacing: 1.4,
  },
  questionBlock: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 15,
    paddingVertical: 14,
  },
  questionMark: {
    fontFamily: EditorialFont.serif,
    fontSize: 30,
    lineHeight: 24,
    marginTop: 4,
  },
  questionText: {
    flex: 1,
    fontFamily: EditorialFont.serifItalic,
    fontStyle: "italic",
    fontSize: 18,
    lineHeight: 24,
  },
  imageSection: {
    gap: 4,
  },
  imageText: {
    fontFamily: EditorialFont.sans,
    fontSize: 13,
    lineHeight: 19,
  },
  imageQuery: {
    fontFamily: EditorialFont.mono,
    fontSize: 11,
  },
  disclosure: {
    borderWidth: 1.5,
    borderRadius: 13,
    padding: 15,
    gap: 6,
  },
  disclosureTitle: {
    fontFamily: EditorialFont.sansBold,
    fontWeight: "700",
    fontSize: 13,
  },
  disclosureBody: {
    fontFamily: EditorialFont.sans,
    fontSize: 12.5,
    lineHeight: 19,
  },
  ackRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    borderWidth: 1.5,
    borderRadius: 11,
    padding: 13,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
    flexShrink: 0,
  },
  checkmark: {
    fontFamily: EditorialFont.sansBold,
    fontWeight: "700",
    fontSize: 13,
    lineHeight: 14,
  },
  ackText: {
    flex: 1,
    fontFamily: EditorialFont.sans,
    fontSize: 13,
    lineHeight: 19,
  },
  draftReviewed: {
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    alignItems: "center",
  },
  draftReviewedText: {
    fontFamily: EditorialFont.sansBold,
    fontWeight: "700",
    fontSize: 13,
    letterSpacing: 0.4,
  },
  fixtureWarning: {
    borderRadius: 13,
    padding: 14,
    gap: 6,
  },
  fixtureWarningTitle: {
    fontFamily: EditorialFont.sansBold,
    fontWeight: "700",
    fontSize: 13,
  },
  fixtureWarningBody: {
    fontFamily: EditorialFont.sans,
    fontSize: 12.5,
    lineHeight: 19,
  },
});
