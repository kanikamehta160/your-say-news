export type AgentJobStatus = "PENDING" | "RESEARCHING" | "DRAFT_READY" | "FAILED" | "PUBLISHED";

/**
 * start_network — POST /agent/jobs failed due to connectivity.
 * poll_network  — GET /agent/jobs/{id} failed repeatedly; backend job may still be running.
 * job_failed    — backend returned status FAILED (terminal, cannot resume).
 */
export type FailureKind = "start_network" | "poll_network" | "job_failed" | null;

export interface AgentSource {
  url: string;
  title: string;
  publisher: string;
}

export interface AgentClaim {
  text: string;
  sourceUrls: string[];
}

export interface AgentDraft {
  summaryClaims: AgentClaim[];
  caseForClaims: AgentClaim[];
  caseAgainstClaims: AgentClaim[];
  supportQuestion: string;
  sources: AgentSource[];
  imageBrief: string | null;
  imageSearchQuery: string | null;
}

export interface AgentJob {
  id: string;
  status: AgentJobStatus;
  attemptCount: number;
  model: string | null;
  draft: AgentDraft | null;
  errorCode: string | null;
  errorMessage: string | null;
  publishedPostId: number | null;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
}

export interface UseAgentJobReturn {
  jobId: string | null;
  status: AgentJobStatus | null;
  draft: AgentDraft | null;
  model: string | null;
  starting: boolean;
  failureKind: FailureKind;
  errorCode: string | null;
  start: (prompt: string) => Promise<void>;
  resumePolling: () => void;
  reset: () => void;
}
