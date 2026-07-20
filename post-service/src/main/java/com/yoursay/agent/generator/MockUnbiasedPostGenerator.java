package com.yoursay.agent.generator;

import com.yoursay.agent.AgentDraftDto;
import com.yoursay.agent.AgentSourceDto;
import com.yoursay.agent.SourcedClaimDto;
import io.quarkus.arc.properties.IfBuildProperty;
import jakarta.enterprise.context.ApplicationScoped;

import java.util.List;

/**
 * Development-only Pepper provider. Returns deterministic fixture content so Story Studio can
 * be smoke-tested without an xAI API key. Activate with: AGENT_PROVIDER=mock bun run dev
 *
 * IMPORTANT: All claims and sources in this fixture are fabricated. They are not real research
 * and must never appear in a published post.
 */
@ApplicationScoped
@IfBuildProperty(name = "agent.provider", stringValue = "mock")
public class MockUnbiasedPostGenerator implements UnbiasedPostGenerator {

    private static final String MODEL = "pepper-dev-fixture-v1";
    private static final String PROVIDER_RESPONSE_ID = "pepper-fixture-response-v1";
    private static final String PROMPT_VERSION = "pepper-dev-fixture-v1";

    private static final String SOURCE_PILOT = "https://example.com/pepper-fixture/pilot-study";
    private static final String SOURCE_WELLBEING = "https://example.com/pepper-fixture/wellbeing-survey";
    private static final String SOURCE_SCHEDULING = "https://example.com/pepper-fixture/scheduling-analysis";
    private static final String PUBLISHER = "Pepper Fixture Research";

    @Override
    public GenerationResult generate(String request) {
        AgentDraftDto draft = new AgentDraftDto(
                List.of(new SourcedClaimDto(
                        "Three fictional pilot studies in Millbrook Region reported stable output during a four-day trial.",
                        List.of(SOURCE_PILOT))),
                List.of(new SourcedClaimDto(
                        "Employees in the fictional Millbrook pilot reported a 30% rise in self-reported wellbeing.",
                        List.of(SOURCE_WELLBEING))),
                List.of(new SourcedClaimDto(
                        "Client-facing departments in the Millbrook fictional scenario encountered scheduling conflicts.",
                        List.of(SOURCE_SCHEDULING))),
                "Should fictional Millbrook Town Council adopt a four-day working week for all staff?",
                List.of(
                        new AgentSourceDto(SOURCE_PILOT, "Fictional Four-Day Pilot Study", PUBLISHER),
                        new AgentSourceDto(SOURCE_WELLBEING, "Fictional Wellbeing Survey", PUBLISHER),
                        new AgentSourceDto(SOURCE_SCHEDULING, "Fictional Scheduling Analysis", PUBLISHER)),
                "A clearly fictional illustration of Millbrook Town Hall, a made-up location in a made-up region.",
                "fictional millbrook town hall illustration"
        );
        return new GenerationResult(draft, MODEL, PROVIDER_RESPONSE_ID, "pepper-fixture", PROMPT_VERSION);
    }
}
