import React from "react";
import { Linking } from "react-native";
import { render, screen, fireEvent } from "@testing-library/react-native";
import { ThemeProvider } from "@/constants/theme";
import { PepperDraftReview } from "./PepperDraftReview";
import type { AgentDraft } from "../types";

jest.spyOn(Linking, "canOpenURL").mockResolvedValue(true);
jest.spyOn(Linking, "openURL").mockResolvedValue(undefined as unknown as void);

function renderWithTheme(ui: React.ReactElement) {
  return render(<ThemeProvider>{ui}</ThemeProvider>);
}

const baseDraft: AgentDraft = {
  supportQuestion: "Should the four-day work week become the norm?",
  summaryClaims: [
    {
      text: "Productivity stays largely the same in pilot studies.",
      sourceUrls: ["https://example.com/study"],
    },
  ],
  caseForClaims: [
    {
      text: "Workers report significantly higher wellbeing.",
      sourceUrls: ["https://example.com/wellbeing"],
    },
  ],
  caseAgainstClaims: [
    {
      text: "Client-facing roles face scheduling difficulties.",
      sourceUrls: ["https://example.com/study"],
    },
  ],
  sources: [
    {
      url: "https://example.com/study",
      title: "Four-Day Week Pilot Study",
      publisher: "Research Institute",
    },
    {
      url: "https://example.com/wellbeing",
      title: "Worker Wellbeing Report",
      publisher: "HR Today",
    },
  ],
  imageBrief: null,
  imageSearchQuery: null,
};

describe("PepperDraftReview — content rendering", () => {
  it("renders the suggested support question", () => {
    renderWithTheme(<PepperDraftReview draft={baseDraft} />);
    expect(screen.getByText("Should the four-day work week become the norm?")).toBeTruthy();
  });

  it("renders summary claims", () => {
    renderWithTheme(<PepperDraftReview draft={baseDraft} />);
    expect(screen.getByText("Productivity stays largely the same in pilot studies.")).toBeTruthy();
  });

  it("renders case-for claims", () => {
    renderWithTheme(<PepperDraftReview draft={baseDraft} />);
    expect(screen.getByText("Workers report significantly higher wellbeing.")).toBeTruthy();
  });

  it("renders case-against claims", () => {
    renderWithTheme(<PepperDraftReview draft={baseDraft} />);
    expect(screen.getByText("Client-facing roles face scheduling difficulties.")).toBeTruthy();
  });

  it("renders claim source links using the URL-to-source title join", () => {
    renderWithTheme(<PepperDraftReview draft={baseDraft} />);
    // The summary claim references example.com/study → title "Four-Day Week Pilot Study"
    const links = screen.getAllByLabelText("Source: Four-Day Week Pilot Study");
    expect(links.length).toBeGreaterThanOrEqual(1);
  });

  it("degrades gracefully when a source URL has no matching entry", () => {
    const draft: AgentDraft = {
      ...baseDraft,
      summaryClaims: [
        { text: "Orphan claim.", sourceUrls: ["https://missing.example.com"] },
      ],
    };
    renderWithTheme(<PepperDraftReview draft={draft} />);
    // Falls back to the bare URL as the link label
    expect(screen.getByLabelText("Source: https://missing.example.com")).toBeTruthy();
  });

  it("renders the complete sources list", () => {
    renderWithTheme(<PepperDraftReview draft={baseDraft} />);
    expect(screen.getByText("Four-Day Week Pilot Study")).toBeTruthy();
    expect(screen.getByText("Worker Wellbeing Report")).toBeTruthy();
  });

  it("does not render image guidance when both fields are null", () => {
    renderWithTheme(<PepperDraftReview draft={baseDraft} />);
    expect(screen.queryByText("IMAGE GUIDANCE")).toBeNull();
  });

  it("renders image brief when present", () => {
    const draft: AgentDraft = {
      ...baseDraft,
      imageBrief: "Show office workers on a long weekend.",
    };
    renderWithTheme(<PepperDraftReview draft={draft} />);
    expect(screen.getByText("Show office workers on a long weekend.")).toBeTruthy();
    expect(screen.getByText("IMAGE GUIDANCE")).toBeTruthy();
  });

  it("renders image search query when present", () => {
    const draft: AgentDraft = {
      ...baseDraft,
      imageSearchQuery: "four day work week office",
    };
    renderWithTheme(<PepperDraftReview draft={draft} />);
    expect(screen.getByText("Search: four day work week office")).toBeTruthy();
  });

  it("renders the AI disclosure with the approved text", () => {
    renderWithTheme(<PepperDraftReview draft={baseDraft} />);
    expect(screen.getByText("AI-assisted research by Pepper")).toBeTruthy();
    expect(
      screen.getByText(
        "Pepper researched current web sources and prepared this draft. " +
        "Generated wording and source associations may contain errors. " +
        "Review the draft and linked sources before publishing."
      )
    ).toBeTruthy();
  });
});

describe("PepperDraftReview — fixture warning", () => {
  it("shows the fixture warning for pepper-dev-fixture-v1", () => {
    renderWithTheme(<PepperDraftReview draft={baseDraft} model="pepper-dev-fixture-v1" />);
    expect(screen.getByText("Development fixture — not live research")).toBeTruthy();
  });

  it("renders the exact safety text", () => {
    renderWithTheme(<PepperDraftReview draft={baseDraft} model="pepper-dev-fixture-v1" />);
    expect(
      screen.getByText(
        "This draft uses deterministic test content. Its claims and sources are not real research and must not be published."
      )
    ).toBeTruthy();
  });

  it("suppresses the fixture warning when model is null", () => {
    renderWithTheme(<PepperDraftReview draft={baseDraft} model={null} />);
    expect(screen.queryByText("Development fixture — not live research")).toBeNull();
  });

  it("suppresses the fixture warning for a real model identifier", () => {
    renderWithTheme(<PepperDraftReview draft={baseDraft} model="grok-4.3" />);
    expect(screen.queryByText("Development fixture — not live research")).toBeNull();
  });
});

describe("PepperDraftReview — acknowledgement", () => {
  it("starts unchecked", () => {
    renderWithTheme(<PepperDraftReview draft={baseDraft} />);
    const checkbox = screen.getByLabelText(
      "I have reviewed Pepper's draft and its linked sources"
    );
    expect(checkbox.props.accessibilityState.checked).toBe(false);
    expect(screen.queryByText("Draft reviewed")).toBeNull();
  });

  it("shows 'Draft reviewed' after the checkbox is pressed", () => {
    renderWithTheme(<PepperDraftReview draft={baseDraft} />);
    const checkbox = screen.getByLabelText(
      "I have reviewed Pepper's draft and its linked sources"
    );
    fireEvent.press(checkbox);
    expect(checkbox.props.accessibilityState.checked).toBe(true);
    expect(screen.getByText("Draft reviewed")).toBeTruthy();
  });

  it("toggles back to unchecked on a second press", () => {
    renderWithTheme(<PepperDraftReview draft={baseDraft} />);
    const checkbox = screen.getByLabelText(
      "I have reviewed Pepper's draft and its linked sources"
    );
    fireEvent.press(checkbox);
    fireEvent.press(checkbox);
    expect(checkbox.props.accessibilityState.checked).toBe(false);
    expect(screen.queryByText("Draft reviewed")).toBeNull();
  });
});
