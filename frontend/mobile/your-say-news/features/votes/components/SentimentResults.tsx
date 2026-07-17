import React, { useMemo, useRef, useState } from "react";
import { View, Text, ScrollView, ActivityIndicator, Pressable, StyleSheet, Modal } from "react-native";
import { useTheme, getEditorial, EditorialFont } from "@/constants/theme";
import { Eyebrow } from "@/components/ui";
import { useSentiment } from "../hooks/use-sentiment";
import { SENTIMENT_AXES } from "../data/axes";
import { SENTIMENT_VIEWS, type SentimentViewKey } from "../data/views";
import type { BucketSentiment, SentimentBreakdown, SentimentErrorKind } from "../types";
import { SentimentBar } from "./SentimentBar";
import { AxisChip } from "./AxisChip";
import { ViewSelector } from "./ViewSelector";
import { ChartHead } from "./ChartHead";
import { SentimentCounts } from "./SentimentCounts";
import { SentimentBars } from "./SentimentBars";
import { SentimentTable } from "./SentimentTable";
import { SentimentColumns } from "./SentimentColumns";

const NEXT_POST_SWIPE_DISTANCE = 48;
const BOTTOM_TOLERANCE = 24;

/**
 * The results view for a post the caller has voted on: the overall agree/disagree split up top,
 * a characteristic-axis selector, and one animated bar per group in the chosen axis (largest group
 * first — the backend sorts). Explore "how do Left / 25–34 / UK voters feel about this?" — always
 * counts and percentages, never a named person.
 */
export function SentimentResults({ postId, onNextPost }: { postId: number; onNextPost?: () => void }) {
  const { isDark } = useTheme();
  const e = getEditorial(isDark);
  const [axis, setAxis] = useState(SENTIMENT_AXES[0].field);
  const [view, setView] = useState<SentimentViewKey>("counts");
  const [privacyVisible, setPrivacyVisible] = useState(false);
  const { overall, breakdown, loading, error, retry } = useSentiment(postId, axis);
  const scrollMetrics = useRef({ offsetY: 0, viewportHeight: 0, contentHeight: 0 });
  const touchStartY = useRef(0);
  const swipeStartedAtBottom = useRef(false);

  const axisLabel = SENTIMENT_AXES.find((a) => a.field === axis)?.label ?? "";
  const caption = SENTIMENT_VIEWS.find((v) => v.key === view)?.caption ?? "";

  const overallBar = useMemo(() => aggregateOverall(overall), [overall]);

  const isAtBottom = () => {
    const { offsetY, viewportHeight, contentHeight } = scrollMetrics.current;
    return contentHeight > 0 && offsetY + viewportHeight >= contentHeight - BOTTOM_TOLERANCE;
  };

  return (
    <ScrollView
      testID="sentiment-results-scroll"
      style={[styles.scroll, { backgroundColor: e.bg }]}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      nestedScrollEnabled
      scrollEventThrottle={16}
      onLayout={(event) => {
        scrollMetrics.current.viewportHeight = event.nativeEvent.layout.height;
      }}
      onContentSizeChange={(_width, height) => {
        scrollMetrics.current.contentHeight = height;
      }}
      onScroll={(event) => {
        scrollMetrics.current.offsetY = event.nativeEvent.contentOffset.y;
        scrollMetrics.current.viewportHeight = event.nativeEvent.layoutMeasurement.height;
        scrollMetrics.current.contentHeight = event.nativeEvent.contentSize.height;
      }}
      onTouchStart={(event) => {
        touchStartY.current = event.nativeEvent.pageY;
        swipeStartedAtBottom.current = isAtBottom();
      }}
      onTouchEnd={(event) => {
        const swipedUp = touchStartY.current - event.nativeEvent.pageY >= NEXT_POST_SWIPE_DISTANCE;
        if (onNextPost && swipeStartedAtBottom.current && swipedUp) {
          onNextPost();
        }
        swipeStartedAtBottom.current = false;
      }}
      onTouchCancel={() => {
        swipeStartedAtBottom.current = false;
      }}
    >
      <View style={styles.overallHeader}>
        <Eyebrow text="How everyone voted" />
        <Pressable
          onPress={() => setPrivacyVisible(true)}
          accessibilityRole="button"
          accessibilityLabel="About these results"
          style={({ pressed }) => [
            styles.infoButton,
            { borderColor: e.border, backgroundColor: pressed ? e.border : "transparent" },
          ]}
        >
          <Text style={[styles.infoButtonText, { color: e.muted }]}>?</Text>
        </Pressable>
      </View>

      <PrivacyModal visible={privacyVisible} onClose={() => setPrivacyVisible(false)} e={e} />

      {overallBar ? (
        <SentimentBar label="Overall" bucket={overallBar} overall />
      ) : error ? (
        <ErrorRow kind={error} onRetry={retry} e={e} />
      ) : (
        <ActivityIndicator testID="overall-loading" color={e.teal} style={styles.pad} />
      )}

      <View style={styles.divider} />

      <Eyebrow text="Break it down by" />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chips}
        keyboardShouldPersistTaps="handled"
      >
        {SENTIMENT_AXES.map((a) => (
          <AxisChip
            key={a.field}
            label={a.label}
            selected={a.field === axis}
            onPress={() => setAxis(a.field)}
          />
        ))}
      </ScrollView>

      <Eyebrow text="View as" />
      <ViewSelector view={view} onSelect={setView} />

      <View style={styles.chart}>
        {renderBreakdown({ breakdown, loading, error, retry, view, axisLabel, caption, e })}
      </View>

    </ScrollView>
  );
}

function renderBreakdown({
  breakdown,
  loading,
  error,
  retry,
  view,
  axisLabel,
  caption,
  e,
}: {
  breakdown: SentimentBreakdown | null;
  loading: boolean;
  error: SentimentErrorKind | null;
  retry: () => void;
  view: SentimentViewKey;
  axisLabel: string;
  caption: string;
  e: ReturnType<typeof getEditorial>;
}) {
  if (loading) {
    return <ActivityIndicator testID="breakdown-loading" color={e.teal} style={styles.pad} />;
  }
  if (error) {
    return <ErrorRow kind={error} onRetry={retry} e={e} />;
  }
  if (!breakdown || breakdown.buckets.length === 0) {
    return (
      <Text style={[styles.empty, { color: e.muted }]}>
        Not enough votes to break this down yet.
      </Text>
    );
  }
  return (
    <>
      <ChartHead title={axisLabel} caption={caption} />
      <BreakdownChart view={view} buckets={breakdown.buckets} />
      {breakdown.suppressedBuckets > 0 && (
        <Text style={[styles.empty, { color: e.muted }]}>
          {breakdown.suppressedBuckets} small group
          {breakdown.suppressedBuckets === 1 ? "" : "s"} hidden to protect privacy.
        </Text>
      )}
    </>
  );
}

/** Render the buckets as whichever chart the "View as" selector has picked. */
function BreakdownChart({ view, buckets }: { view: SentimentViewKey; buckets: BucketSentiment[] }) {
  switch (view) {
    case "counts":
      return <SentimentCounts buckets={buckets} />;
    case "bars":
      return <SentimentBars buckets={buckets} />;
    case "table":
      return <SentimentTable buckets={buckets} />;
    case "columns":
      return <SentimentColumns buckets={buckets} />;
  }
}

function PrivacyModal({
  visible,
  onClose,
  e,
}: {
  visible: boolean;
  onClose: () => void;
  e: ReturnType<typeof getEditorial>;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.modalBackdrop} onPress={onClose}>
        <Pressable
          style={[styles.modalCard, { backgroundColor: e.privacyBg, borderColor: e.privacyBorder }]}
          onPress={() => {}}
        >
          <Text style={[styles.modalTitle, { color: e.privacyText }]}>How results work</Text>
          <PrivacyPoint
            e={e}
            title="Vote first, then see."
            body="Results appear after you vote — so your view isn't shaped by the crowd before you've formed your own opinion."
          />
          <PrivacyPoint
            e={e}
            title="Groups, never individuals."
            body="You see how groups of people voted. Your vote is never shown alongside your name or identity."
          />
          <PrivacyPoint
            e={e}
            title="Small groups are hidden."
            body="If fewer than 5 people share a characteristic, their results aren't shown — to protect anonymity."
          />
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            style={[styles.modalClose, { borderColor: e.privacyBorder }]}
          >
            <Text style={[styles.modalCloseText, { color: e.privacyText }]}>Got it</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function PrivacyPoint({
  title,
  body,
  e,
}: {
  title: string;
  body: string;
  e: ReturnType<typeof getEditorial>;
}) {
  return (
    <View style={styles.modalPoint}>
      <Text style={[styles.modalPointTitle, { color: e.privacyText }]}>{title}</Text>
      <Text style={[styles.modalPointBody, { color: e.privacyText }]}>{body}</Text>
    </View>
  );
}

function ErrorRow({
  kind,
  onRetry,
  e,
}: {
  kind: SentimentErrorKind;
  onRetry: () => void;
  e: ReturnType<typeof getEditorial>;
}) {
  return (
    <View style={styles.errorRow}>
      <Text style={[styles.empty, { color: e.coral }]}>{messageFor(kind)}</Text>
      <Pressable accessibilityRole="button" onPress={onRetry} style={[styles.retry, { borderColor: e.border }]}>
        <Text style={[styles.retryText, { color: e.ink }]}>Try again</Text>
      </Pressable>
    </View>
  );
}

function messageFor(kind: SentimentErrorKind): string {
  if (kind === "notVoted") return "Vote first to see how others voted.";
  if (kind === "auth") return "Please sign in again to see results.";
  if (kind === "network") return "No connection. Tap to try again.";
  return "Couldn't load results.";
}

/**
 * Collapse the overall breakdown into a single agree/disagree bar. The OVERALL endpoint returns
 * one bucket, which we pass through so its percentages match the backend exactly; if it ever
 * returns several, we sum the counts and recompute.
 */
function aggregateOverall(overall: SentimentBreakdown | null): BucketSentiment | null {
  if (!overall || overall.buckets.length === 0) return null;
  if (overall.buckets.length === 1) return overall.buckets[0];
  const yesCount = overall.buckets.reduce((s, b) => s + b.yesCount, 0);
  const noCount = overall.buckets.reduce((s, b) => s + b.noCount, 0);
  const total = yesCount + noCount;
  return {
    bucket: "OVERALL",
    yesCount,
    noCount,
    total,
    yesPct: total ? Math.round((yesCount / total) * 1000) / 10 : 0,
    noPct: total ? Math.round((noCount / total) * 1000) / 10 : 0,
  };
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
  },
  content: {
    padding: 20,
    gap: 12,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: "transparent",
    marginVertical: 2,
  },
  chips: {
    paddingVertical: 2,
    paddingRight: 12,
  },
  chart: {
    marginTop: 8,
  },
  pad: {
    paddingVertical: 24,
  },
  empty: {
    fontFamily: EditorialFont.mono,
    fontSize: 12,
    paddingVertical: 8,
  },
  overallHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  infoButton: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  infoButtonText: {
    fontFamily: EditorialFont.sansBold,
    fontWeight: "700",
    fontSize: 12,
    lineHeight: 14,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.55)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  modalCard: {
    width: "100%",
    borderRadius: 16,
    borderWidth: 1.5,
    padding: 24,
    gap: 16,
  },
  modalTitle: {
    fontFamily: EditorialFont.sansBold,
    fontWeight: "700",
    fontSize: 16,
  },
  modalPoint: {
    gap: 3,
  },
  modalPointTitle: {
    fontFamily: EditorialFont.sansBold,
    fontWeight: "700",
    fontSize: 13,
  },
  modalPointBody: {
    fontFamily: EditorialFont.sans,
    fontSize: 13,
    lineHeight: 19,
  },
  modalClose: {
    alignSelf: "flex-end",
    borderWidth: 1.5,
    borderRadius: 999,
    paddingHorizontal: 20,
    paddingVertical: 9,
    marginTop: 4,
  },
  modalCloseText: {
    fontFamily: EditorialFont.sansBold,
    fontWeight: "700",
    fontSize: 13,
  },
  errorRow: {
    gap: 10,
    alignItems: "flex-start",
    paddingVertical: 8,
  },
  retry: {
    borderWidth: 1.5,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  retryText: {
    fontFamily: EditorialFont.sansBold,
    fontWeight: "700",
    fontSize: 13,
  },
});
