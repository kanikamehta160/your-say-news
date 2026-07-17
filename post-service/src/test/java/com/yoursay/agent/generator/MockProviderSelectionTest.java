package com.yoursay.agent.generator;

import io.quarkus.test.junit.QuarkusTest;
import io.quarkus.test.junit.QuarkusTestProfile;
import io.quarkus.test.junit.TestProfile;
import jakarta.inject.Inject;
import org.junit.jupiter.api.Test;

import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertInstanceOf;

@QuarkusTest
@TestProfile(MockProviderSelectionTest.MockProviderProfile.class)
class MockProviderSelectionTest {

    public static class MockProviderProfile implements QuarkusTestProfile {
        @Override
        public Map<String, String> getConfigOverrides() {
            return Map.of("agent.provider", "mock");
        }
    }

    @Inject
    UnbiasedPostGenerator generator;

    @Test
    void mockProvider_isInjectedWhenAgentProviderIsMock() {
        assertInstanceOf(MockUnbiasedPostGenerator.class, generator,
                "Expected MockUnbiasedPostGenerator when agent.provider=mock");
    }
}
