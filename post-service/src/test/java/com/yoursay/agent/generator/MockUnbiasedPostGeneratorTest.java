package com.yoursay.agent.generator;

import com.yoursay.agent.AgentSourceDto;
import com.yoursay.agent.SourcedClaimDto;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.Stream;

import static org.junit.jupiter.api.Assertions.*;

class MockUnbiasedPostGeneratorTest {

    private static final String FIXTURE_URL_PREFIX = "https://example.com/pepper-fixture/";

    private final MockUnbiasedPostGenerator generator = new MockUnbiasedPostGenerator();

    @Test
    void summaryClaims_isNonEmpty() {
        GenerationResult result = generator.generate("any topic");
        assertFalse(result.draft().summaryClaims().isEmpty(), "summaryClaims must not be empty");
    }

    @Test
    void caseForClaims_isNonEmpty() {
        GenerationResult result = generator.generate("any topic");
        assertFalse(result.draft().caseForClaims().isEmpty(), "caseForClaims must not be empty");
    }

    @Test
    void caseAgainstClaims_isNonEmpty() {
        GenerationResult result = generator.generate("any topic");
        assertFalse(result.draft().caseAgainstClaims().isEmpty(), "caseAgainstClaims must not be empty");
    }

    @Test
    void supportQuestion_isNonBlank() {
        GenerationResult result = generator.generate("any topic");
        assertFalse(result.draft().supportQuestion().isBlank(), "supportQuestion must not be blank");
    }

    @Test
    void sources_isNonEmpty() {
        GenerationResult result = generator.generate("any topic");
        assertFalse(result.draft().sources().isEmpty(), "sources must not be empty");
    }

    @Test
    void imageBrief_isNonBlank() {
        GenerationResult result = generator.generate("any topic");
        assertFalse(result.draft().imageBrief().isBlank(), "imageBrief must not be blank");
    }

    @Test
    void imageSearchQuery_isNonBlank() {
        GenerationResult result = generator.generate("any topic");
        assertFalse(result.draft().imageSearchQuery().isBlank(), "imageSearchQuery must not be blank");
    }

    @Test
    void model_equalsFixtureIdentifier() {
        GenerationResult result = generator.generate("any topic");
        assertEquals("pepper-dev-fixture-v1", result.model());
    }

    @Test
    void providerResponseId_isNonBlank() {
        GenerationResult result = generator.generate("any topic");
        assertFalse(result.providerResponseId().isBlank(), "providerResponseId must not be blank");
    }

    @Test
    void provider_equalsFixtureIdentifier() {
        GenerationResult result = generator.generate("any topic");
        assertEquals("pepper-fixture", result.provider());
    }

    @Test
    void promptVersion_equalsFixtureVersion() {
        GenerationResult result = generator.generate("any topic");
        assertEquals("pepper-dev-fixture-v1", result.promptVersion());
    }

    @Test
    void allSourceUrls_beginWithFixturePrefix() {
        GenerationResult result = generator.generate("any topic");
        for (AgentSourceDto source : result.draft().sources()) {
            assertTrue(source.url().startsWith(FIXTURE_URL_PREFIX),
                    "source URL must begin with " + FIXTURE_URL_PREFIX + " but was: " + source.url());
        }
    }

    @Test
    void allClaimSourceUrls_existInSourcesList() {
        GenerationResult result = generator.generate("any topic");
        Set<String> sourceUrls = result.draft().sources().stream()
                .map(AgentSourceDto::url)
                .collect(Collectors.toSet());

        List<SourcedClaimDto> allClaims = Stream.of(
                        result.draft().summaryClaims(),
                        result.draft().caseForClaims(),
                        result.draft().caseAgainstClaims())
                .flatMap(List::stream)
                .toList();

        for (SourcedClaimDto claim : allClaims) {
            for (String url : claim.sourceUrls()) {
                assertTrue(sourceUrls.contains(url),
                        "claim URL not present in sources list: " + url);
            }
        }
    }

    @Test
    void sourceUrls_areDeduplicated() {
        GenerationResult result = generator.generate("any topic");
        List<String> urls = result.draft().sources().stream()
                .map(AgentSourceDto::url)
                .toList();
        Set<String> unique = Set.copyOf(urls);
        assertEquals(unique.size(), urls.size(), "source URLs must be deduplicated");
    }
}
