import { renderHook, act } from "@testing-library/react-native";
import { useAgentJob } from "./use-agent-job";
import * as AgentService from "../services/AgentService";
import type { AgentJob } from "../types";

jest.mock("../services/AgentService");

const mockStart = AgentService.startJob as jest.Mock;
const mockPoll = AgentService.pollJob as jest.Mock;

const POLL_MS = 3000;

const pending: AgentJob = {
  id: "job-1",
  status: "PENDING",
  attemptCount: 0,
  model: null,
  draft: null,
  errorCode: null,
  errorMessage: null,
  publishedPostId: null,
  createdAt: "2026-07-17T10:00:00Z",
  updatedAt: "2026-07-17T10:00:00Z",
  completedAt: null,
};

const researching: AgentJob = { ...pending, status: "RESEARCHING" };

const draftReady: AgentJob = {
  ...pending,
  status: "DRAFT_READY",
  model: "grok-4.3",
  draft: {
    supportQuestion: "Should the four-day week become the norm?",
    summaryClaims: [{ text: "Productivity is maintained.", sourceUrls: ["https://example.com/1"] }],
    caseForClaims: [],
    caseAgainstClaims: [],
    sources: [{ url: "https://example.com/1", title: "Study", publisher: "Inst" }],
    imageBrief: null,
    imageSearchQuery: null,
  },
};

const failedJob: AgentJob = {
  ...pending,
  status: "FAILED",
  errorCode: "GENERATION_FAILED",
};

describe("useAgentJob — start guards", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
  });
  afterEach(() => jest.useRealTimers());

  it("does nothing when the prompt is empty or whitespace", async () => {
    const { result } = renderHook(() => useAgentJob());
    await act(async () => {
      await result.current.start("   ");
    });
    expect(mockStart).not.toHaveBeenCalled();
    expect(result.current.status).toBeNull();
  });

  it("valid prompt starts exactly one POST", async () => {
    mockStart.mockResolvedValue(pending);
    const { result } = renderHook(() => useAgentJob());
    await act(async () => {
      await result.current.start("four-day work week");
    });
    expect(mockStart).toHaveBeenCalledTimes(1);
    expect(mockStart).toHaveBeenCalledWith("four-day work week");
    expect(result.current.status).toBe("PENDING");
  });

  it("two immediate calls to start() create only one POST", async () => {
    let resolveFirst!: (job: AgentJob) => void;
    mockStart.mockImplementation(() => new Promise((r) => { resolveFirst = r; }));

    const { result } = renderHook(() => useAgentJob());

    // Fire both calls synchronously — startInFlightRef blocks the second.
    // Wrap in synchronous act so the STARTING dispatch (which fires before start()'s
    // first await) is captured inside React's batching boundary.
    let p1!: Promise<void>;
    let p2!: Promise<void>;
    act(() => {
      p1 = result.current.start("topic one");
      p2 = result.current.start("topic two");
    });

    await act(async () => {
      resolveFirst(pending);
      await Promise.all([p1, p2]);
    });

    expect(mockStart).toHaveBeenCalledTimes(1);
    expect(mockStart).toHaveBeenCalledWith("topic one");
  });
});

describe("useAgentJob — job state rendering", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
  });
  afterEach(() => jest.useRealTimers());

  it("shows PENDING after job is created", async () => {
    mockStart.mockResolvedValue(pending);
    const { result } = renderHook(() => useAgentJob());
    await act(async () => { await result.current.start("topic"); });
    expect(result.current.status).toBe("PENDING");
    expect(result.current.jobId).toBe("job-1");
    expect(result.current.starting).toBe(false);
  });

  it("shows RESEARCHING after the first successful poll", async () => {
    mockStart.mockResolvedValue(pending);
    mockPoll.mockResolvedValue(researching);
    const { result } = renderHook(() => useAgentJob());
    await act(async () => { await result.current.start("topic"); });
    await act(async () => { await jest.advanceTimersByTimeAsync(POLL_MS); });
    expect(result.current.status).toBe("RESEARCHING");
  });

  it("shows DRAFT_READY with a draft and stops polling", async () => {
    mockStart.mockResolvedValue(pending);
    mockPoll
      .mockResolvedValueOnce(researching)
      .mockResolvedValueOnce(draftReady);

    const { result } = renderHook(() => useAgentJob());
    await act(async () => { await result.current.start("topic"); });
    await act(async () => { await jest.advanceTimersByTimeAsync(POLL_MS); });
    await act(async () => { await jest.advanceTimersByTimeAsync(POLL_MS); });

    expect(result.current.status).toBe("DRAFT_READY");
    expect(result.current.draft).toEqual(draftReady.draft);

    const callCount = mockPoll.mock.calls.length;
    await act(async () => { await jest.advanceTimersByTimeAsync(POLL_MS * 3); });
    expect(mockPoll).toHaveBeenCalledTimes(callCount); // no further polls
  });

  it("shows job_failed failure kind and stops polling when backend returns FAILED", async () => {
    mockStart.mockResolvedValue(pending);
    mockPoll.mockResolvedValue(failedJob);

    const { result } = renderHook(() => useAgentJob());
    await act(async () => { await result.current.start("topic"); });
    await act(async () => { await jest.advanceTimersByTimeAsync(POLL_MS); });

    expect(result.current.status).toBe("FAILED");
    expect(result.current.failureKind).toBe("job_failed");
    expect(result.current.errorCode).toBe("GENERATION_FAILED");

    const callCount = mockPoll.mock.calls.length;
    await act(async () => { await jest.advanceTimersByTimeAsync(POLL_MS * 3); });
    expect(mockPoll).toHaveBeenCalledTimes(callCount); // no further polls
  });
});

describe("useAgentJob — network failures", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
  });
  afterEach(() => jest.useRealTimers());

  it("transient poll failures keep the job ID and do not mark FAILED", async () => {
    mockStart.mockResolvedValue(pending);
    // Two failures then success
    mockPoll
      .mockRejectedValueOnce(new Error("network"))
      .mockRejectedValueOnce(new Error("network"))
      .mockResolvedValue(researching);

    const { result } = renderHook(() => useAgentJob());
    await act(async () => { await result.current.start("topic"); });

    await act(async () => { await jest.advanceTimersByTimeAsync(POLL_MS); });
    await act(async () => { await jest.advanceTimersByTimeAsync(POLL_MS); });
    await act(async () => { await jest.advanceTimersByTimeAsync(POLL_MS); });

    expect(result.current.failureKind).toBeNull();
    expect(result.current.jobId).toBe("job-1");
    expect(result.current.status).toBe("RESEARCHING");
  });

  it("sets poll_network (not job_failed) after MAX consecutive poll failures", async () => {
    mockStart.mockResolvedValue(pending);
    mockPoll.mockRejectedValue(new Error("network"));

    const { result } = renderHook(() => useAgentJob());
    await act(async () => { await result.current.start("topic"); });

    // Advance 5 times (MAX_NETWORK_FAILURES = 5)
    for (let i = 0; i < 5; i++) {
      await act(async () => { await jest.advanceTimersByTimeAsync(POLL_MS); });
    }

    expect(result.current.failureKind).toBe("poll_network");
    expect(result.current.jobId).toBe("job-1"); // job ID preserved
    expect(result.current.status).toBe("PENDING"); // backend status unknown — keep last known
  });

  it("start() network failure sets start_network failure kind", async () => {
    mockStart.mockRejectedValue(new Error("network"));
    const { result } = renderHook(() => useAgentJob());
    await act(async () => { await result.current.start("topic"); });
    expect(result.current.failureKind).toBe("start_network");
    expect(result.current.status).toBeNull();
  });
});

describe("useAgentJob — resumePolling and reset", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
  });
  afterEach(() => jest.useRealTimers());

  it("resumePolling resumes GET for the same job without creating a new POST", async () => {
    mockStart.mockResolvedValue(pending);
    mockPoll.mockRejectedValue(new Error("network"));

    const { result } = renderHook(() => useAgentJob());
    await act(async () => { await result.current.start("topic"); });

    // Exhaust network failures
    for (let i = 0; i < 5; i++) {
      await act(async () => { await jest.advanceTimersByTimeAsync(POLL_MS); });
    }
    expect(result.current.failureKind).toBe("poll_network");

    // Resume: succeeds this time
    mockPoll.mockResolvedValue(researching);
    act(() => { result.current.resumePolling(); });
    await act(async () => { await jest.advanceTimersByTimeAsync(POLL_MS); });

    expect(result.current.failureKind).toBeNull();
    expect(result.current.status).toBe("RESEARCHING");
    expect(mockStart).toHaveBeenCalledTimes(1); // no new POST
  });

  it("reset returns to idle and allows a new start", async () => {
    mockStart.mockResolvedValue(pending);
    const { result } = renderHook(() => useAgentJob());
    await act(async () => { await result.current.start("topic one"); });
    expect(result.current.status).toBe("PENDING");

    act(() => { result.current.reset(); });
    expect(result.current.status).toBeNull();
    expect(result.current.jobId).toBeNull();

    mockStart.mockResolvedValue({ ...pending, id: "job-2" });
    await act(async () => { await result.current.start("topic two"); });
    expect(result.current.status).toBe("PENDING");
    expect(result.current.jobId).toBe("job-2");
    expect(mockStart).toHaveBeenCalledTimes(2);
  });

  it("reset invalidates a stale POST response", async () => {
    let resolvePost!: (j: AgentJob) => void;
    mockStart.mockImplementation(() => new Promise((r) => { resolvePost = r; }));

    const { result } = renderHook(() => useAgentJob());
    // Wrap the start() call so the synchronous STARTING dispatch is within act.
    let startPromise!: Promise<void>;
    act(() => { startPromise = result.current.start("topic"); });

    // Reset before POST resolves
    act(() => { result.current.reset(); });

    // Now resolve the stale POST
    await act(async () => {
      resolvePost(pending);
      await startPromise;
    });

    // State must remain idle — stale response was discarded
    expect(result.current.status).toBeNull();
    expect(result.current.jobId).toBeNull();
    expect(mockPoll).not.toHaveBeenCalled();
  });

  it("stale POST response is discarded after unmount", async () => {
    let resolvePost!: (j: AgentJob) => void;
    mockStart.mockImplementation(() => new Promise((r) => { resolvePost = r; }));

    const { result, unmount } = renderHook(() => useAgentJob());
    // Wrap the start() call so the synchronous STARTING dispatch is within act.
    let startPromise!: Promise<void>;
    act(() => { startPromise = result.current.start("topic"); });

    unmount();

    await act(async () => {
      resolvePost(pending);
      await startPromise;
    });

    expect(mockPoll).not.toHaveBeenCalled();
  });

  it("unmount stops polling", async () => {
    mockStart.mockResolvedValue(pending);
    mockPoll.mockResolvedValue(researching);

    const { result, unmount } = renderHook(() => useAgentJob());
    await act(async () => { await result.current.start("topic"); });
    await act(async () => { await jest.advanceTimersByTimeAsync(POLL_MS); });

    const callCount = mockPoll.mock.calls.length;
    unmount();

    await act(async () => { await jest.advanceTimersByTimeAsync(POLL_MS * 3); });
    expect(mockPoll).toHaveBeenCalledTimes(callCount); // no polls after unmount
  });
});

describe("useAgentJob — model propagation", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
  });
  afterEach(() => jest.useRealTimers());

  it("JOB_CREATED exposes job.model", async () => {
    const jobWithModel: AgentJob = { ...pending, model: "pepper-dev-fixture-v1" };
    mockStart.mockResolvedValue(jobWithModel);
    const { result } = renderHook(() => useAgentJob());
    await act(async () => { await result.current.start("topic"); });
    expect(result.current.model).toBe("pepper-dev-fixture-v1");
  });

  it("JOB_UPDATED updates model when a model is supplied", async () => {
    mockStart.mockResolvedValue(pending); // model: null
    const updatedWithModel: AgentJob = { ...researching, model: "grok-4.3" };
    mockPoll.mockResolvedValue(updatedWithModel);

    const { result } = renderHook(() => useAgentJob());
    await act(async () => { await result.current.start("topic"); });
    expect(result.current.model).toBeNull(); // not yet set by JOB_CREATED

    await act(async () => { await jest.advanceTimersByTimeAsync(POLL_MS); });
    expect(result.current.model).toBe("grok-4.3");
  });

  it("JOB_UPDATED with model=null retains the previously known model", async () => {
    const jobWithModel: AgentJob = { ...pending, model: "grok-4.3" };
    mockStart.mockResolvedValue(jobWithModel);
    const pollWithoutModel: AgentJob = { ...researching, model: null };
    mockPoll.mockResolvedValue(pollWithoutModel);

    const { result } = renderHook(() => useAgentJob());
    await act(async () => { await result.current.start("topic"); });
    expect(result.current.model).toBe("grok-4.3");

    await act(async () => { await jest.advanceTimersByTimeAsync(POLL_MS); });
    expect(result.current.model).toBe("grok-4.3"); // retained from JOB_CREATED
  });
});
