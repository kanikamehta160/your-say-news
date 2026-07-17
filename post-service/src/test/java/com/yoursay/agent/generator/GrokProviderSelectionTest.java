package com.yoursay.agent.generator;

import io.quarkus.arc.properties.IfBuildProperty;
import io.quarkus.test.junit.QuarkusTest;
import io.quarkus.test.junit.QuarkusTestProfile;
import io.quarkus.test.junit.TestProfile;
import jakarta.inject.Inject;
import org.junit.jupiter.api.Test;

import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

@QuarkusTest
@TestProfile(GrokProviderSelectionTest.GrokProviderProfile.class)
class GrokProviderSelectionTest {

    public static class GrokProviderProfile implements QuarkusTestProfile {
        @Override
        public Map<String, String> getConfigOverrides() {
            return Map.of("agent.provider", "grok");
        }
    }

    @Inject
    UnbiasedPostGenerator generator;

    @Test
    void grokProvider_isInjectedWhenAgentProviderIsGrok() {
        assertInstanceOf(GrokUnbiasedPostGenerator.class, generator,
                "Expected GrokUnbiasedPostGenerator when agent.provider=grok");
    }

    /**
     * Proves via reflection that GrokUnbiasedPostGenerator carries enableIfMissing=true.
     * This guarantees that Grok is active even when agent.provider is absent from config,
     * regardless of any exported AGENT_PROVIDER environment variable in the test runner.
     */
    @Test
    void grokGenerator_hasEnableIfMissingTrue() {
        IfBuildProperty annotation = GrokUnbiasedPostGenerator.class.getAnnotation(IfBuildProperty.class);
        assertNotNull(annotation, "GrokUnbiasedPostGenerator must carry @IfBuildProperty");
        assertEquals("agent.provider", annotation.name());
        assertEquals("grok", annotation.stringValue());
        assertTrue(annotation.enableIfMissing(),
                "enableIfMissing must be true so Grok is the default when agent.provider is absent");
    }
}
