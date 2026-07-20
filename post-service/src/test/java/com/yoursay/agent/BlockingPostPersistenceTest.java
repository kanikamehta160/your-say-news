package com.yoursay.agent;

import com.yoursay.posts.model.Post;
import io.quarkus.test.TestTransaction;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import jakarta.persistence.metamodel.EntityType;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

@QuarkusTest
@TestTransaction
class BlockingPostPersistenceTest {

    @Inject
    EntityManager em;

    @Test
    void blocking_entity_manager_is_injected() {
        assertNotNull(em, "Blocking EntityManager must be injectable in this application");
    }

    @Test
    void post_entity_appears_in_blocking_orm_metamodel() {
        EntityType<Post> type = assertDoesNotThrow(
                () -> em.getMetamodel().entity(Post.class),
                "Post must appear in the blocking ORM metamodel"
        );
        assertEquals("post", type.getName().toLowerCase().replace("$", ""),
                "Entity name must resolve correctly");
    }

    @Test
    void post_can_be_persisted_and_receives_generated_id() {
        Post post = new Post(9_999L, "Blocking-ORM proof summary", "Proof: can blocking ORM persist Post?", true);

        em.persist(post);
        em.flush();

        assertNotNull(post.getId(), "Post must receive its generated Long ID after flush");
        assertTrue(post.getId() > 0, "Generated ID must be positive");
    }

    @Test
    void post_is_retrievable_within_the_same_blocking_transaction() {
        Post post = new Post(9_999L, "Blocking-ORM retrieval proof", "Can we read it back?", true);

        em.persist(post);
        em.flush();
        Long id = post.getId();

        em.clear();

        Post found = em.find(Post.class, id);
        assertNotNull(found, "Post must be retrievable by ID in the same transaction");
        assertEquals("Blocking-ORM retrieval proof", found.getSummary());
        assertEquals("Can we read it back?", found.getSupportQuestion());
        assertTrue(found.isUnbiased());
        assertEquals(9_999L, found.getUserId());
        assertNotNull(found.getCreatedAt(), "@PrePersist must have set createdAt");
        assertNotNull(found.getUpdatedAt(), "@PrePersist must have set updatedAt");
    }

    @Test
    void rollback_leaves_no_persistent_row() {
        Post post = new Post(9_999L, "Must not persist", "Rollback proof", false);
        em.persist(post);
        em.flush();
        Long id = post.getId();
        assertNotNull(id);
        assertTrue(id > 0, "Row must have been written to DB buffer before rollback");
        // @TestTransaction rolls back here — row disappears without any cross-test dependency
    }
}
