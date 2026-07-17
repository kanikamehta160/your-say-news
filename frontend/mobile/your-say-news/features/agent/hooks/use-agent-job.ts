import { useCallback, useEffect, useReducer, useRef } from "react";
import * as AgentService from "../services/AgentService";
import type { AgentDraft, AgentJob, AgentJobStatus, FailureKind, UseAgentJobReturn } from "../types";

const POLL_INTERVAL_MS = 3000;
const MAX_NETWORK_FAILURES = 5;

interface State {
  jobId: string | null;
  status: AgentJobStatus | null;
  draft: AgentDraft | null;
  model: string | null;
  starting: boolean;
  failureKind: FailureKind;
  errorCode: string | null;
}

const INITIAL: State = {
  jobId: null,
  status: null,
  draft: null,
  model: null,
  starting: false,
  failureKind: null,
  errorCode: null,
};

type Action =
  | { type: "STARTING" }
  | { type: "JOB_CREATED"; job: AgentJob }
  | { type: "JOB_UPDATED"; job: AgentJob }
  | { type: "START_NETWORK_ERROR" }
  | { type: "POLL_NETWORK_ERROR" }
  | { type: "RESUME_POLLING" }
  | { type: "RESET" };

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case "STARTING":
      return { ...INITIAL, starting: true };
    case "JOB_CREATED":
      return {
        ...state,
        starting: false,
        jobId: action.job.id,
        status: action.job.status,
        draft: action.job.draft,
        model: action.job.model,
        failureKind: null,
        errorCode: null,
      };
    case "JOB_UPDATED":
      return {
        ...state,
        status: action.job.status,
        draft: action.job.draft ?? state.draft,
        model: action.job.model ?? state.model,
        errorCode: action.job.status === "FAILED" ? (action.job.errorCode ?? null) : state.errorCode,
        failureKind: action.job.status === "FAILED" ? "job_failed" : state.failureKind,
      };
    case "START_NETWORK_ERROR":
      return { ...INITIAL, failureKind: "start_network" };
    case "POLL_NETWORK_ERROR":
      return { ...state, starting: false, failureKind: "poll_network" };
    case "RESUME_POLLING":
      return { ...state, failureKind: null };
    case "RESET":
      return { ...INITIAL };
    default:
      return state;
  }
}

function isTerminal(status: AgentJobStatus | null): boolean {
  return status === "DRAFT_READY" || status === "FAILED" || status === "PUBLISHED";
}

function isActive(status: AgentJobStatus | null): boolean {
  return status === "PENDING" || status === "RESEARCHING";
}

export function useAgentJob(): UseAgentJobReturn {
  const [state, dispatch] = useReducer(reducer, INITIAL);

  // Synchronous lock — set before the first await in start() so two rapid taps
  // cannot both enter the async path before React re-renders.
  const startInFlightRef = useRef(false);

  // Operation token — incremented on every new start() and reset(). Every async
  // POST and GET closure-captures its own token; responses are discarded when
  // opRef.current no longer matches.
  const opRef = useRef(0);

  // Mirrors state.status without relying on a stale closure — start() and
  // resumePolling() read from here instead of from state.
  const statusRef = useRef<AgentJobStatus | null>(null);

  // Current active job ID — kept in a ref so the poll scheduler does not need
  // to be recreated when the ID arrives.
  const jobIdRef = useRef<string | null>(null);

  // setTimeout handle for the next scheduled poll.
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Single-flight guard — prevents a new GET from starting if the prior one is
  // still awaited (belt-and-suspenders; the setTimeout pattern already prevents
  // most overlap).
  const pollInflightRef = useRef(false);

  // Consecutive network-error counter — distinguishes transient connectivity
  // loss from a genuine backend FAILED status.
  const networkFailRef = useRef(0);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  // The poll scheduler is stored in a ref so recursive calls always invoke the
  // latest version without creating circular useCallback dependencies. The
  // function is reassigned on every render; all captures are stable refs.
  const doPollRef = useRef<(jobId: string, opToken: number) => void>(() => {});
  // eslint-disable-next-line react-hooks/refs -- intentional: latest-closure pattern avoids circular useCallback deps
  doPollRef.current = (jobId: string, opToken: number): void => {
    clearTimer();
    timerRef.current = setTimeout(async () => {
      if (opRef.current !== opToken) return; // operation invalidated before timer fired
      if (pollInflightRef.current) {
        // A prior request is still in flight; reschedule rather than overlap.
        doPollRef.current(jobId, opToken);
        return;
      }
      pollInflightRef.current = true;
      try {
        const job = await AgentService.pollJob(jobId);
        if (opRef.current !== opToken) return; // stale GET response
        networkFailRef.current = 0;
        statusRef.current = job.status;
        dispatch({ type: "JOB_UPDATED", job });
        if (!isTerminal(job.status)) {
          doPollRef.current(jobId, opToken); // schedule next poll only after settling
        }
      } catch {
        if (opRef.current !== opToken) return;
        networkFailRef.current++;
        if (networkFailRef.current < MAX_NETWORK_FAILURES) {
          doPollRef.current(jobId, opToken); // transient failure — retry
        } else {
          // Persistent connectivity loss: tell the UI without marking the
          // backend job as FAILED (it may still be running).
          dispatch({ type: "POLL_NETWORK_ERROR" });
        }
      } finally {
        pollInflightRef.current = false;
      }
    }, POLL_INTERVAL_MS);
  };

  const start = useCallback(
    async (prompt: string): Promise<void> => {
      if (!prompt.trim()) return;
      if (startInFlightRef.current) return; // synchronous guard — safe against rapid taps
      if (isActive(statusRef.current)) return; // already running; read from ref not stale state

      // Set the synchronous lock before the first await so a second tap that
      // arrives in the same event-loop turn is rejected immediately.
      startInFlightRef.current = true;
      opRef.current++; // invalidate every prior in-flight POST and GET
      const myOp = opRef.current;
      clearTimer();
      jobIdRef.current = null;
      statusRef.current = null;
      networkFailRef.current = 0;
      pollInflightRef.current = false;

      dispatch({ type: "STARTING" });

      try {
        const job = await AgentService.startJob(prompt);
        if (opRef.current !== myOp) return; // stale: reset() or unmount occurred
        jobIdRef.current = job.id;
        statusRef.current = job.status;
        dispatch({ type: "JOB_CREATED", job });
        if (!isTerminal(job.status)) {
          doPollRef.current(job.id, myOp);
        }
      } catch {
        if (opRef.current !== myOp) return;
        dispatch({ type: "START_NETWORK_ERROR" });
      } finally {
        startInFlightRef.current = false;
      }
    },
    [clearTimer]
  );

  /**
   * Resume polling the same job after a poll-network interruption. Does NOT
   * increment the operation token — the existing job and its validity window
   * are preserved. Only valid when failureKind === "poll_network".
   */
  const resumePolling = useCallback((): void => {
    const jobId = jobIdRef.current;
    if (!jobId) return; // no job to resume
    networkFailRef.current = 0; // fresh failure count for the resumed session
    dispatch({ type: "RESUME_POLLING" });
    doPollRef.current(jobId, opRef.current); // same op token — same operation
  }, []);

  /**
   * Abandon the current job and return to idle. Increments the operation token
   * so every in-flight POST or GET response is silently discarded. Call after
   * a job_failed or start_network failure, or when the user wants to start over.
   */
  const reset = useCallback((): void => {
    opRef.current++; // invalidate ALL in-flight operations
    clearTimer();
    jobIdRef.current = null;
    statusRef.current = null;
    networkFailRef.current = 0;
    pollInflightRef.current = false;
    startInFlightRef.current = false; // release if somehow stuck
    dispatch({ type: "RESET" });
  }, [clearTimer]);

  useEffect(() => {
    return () => {
      // On unmount: invalidate all in-flight responses so nothing is dispatched
      // to an unmounted component.
      // eslint-disable-next-line react-hooks/exhaustive-deps -- opRef / jobIdRef are stable refs, not reactive values
      opRef.current++;
      clearTimer();
      jobIdRef.current = null;
    };
  }, [clearTimer]);

  return {
    jobId: state.jobId,
    status: state.status,
    draft: state.draft,
    model: state.model,
    starting: state.starting,
    failureKind: state.failureKind,
    errorCode: state.errorCode,
    start,
    resumePolling,
    reset,
  };
}
