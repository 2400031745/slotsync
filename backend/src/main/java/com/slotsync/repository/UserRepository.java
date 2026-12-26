package com.slotsync.repository;

import com.slotsync.entity.Role;
import com.slotsync.entity.User;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long> {

    @EntityGraph(attributePaths = {"department"})
    Optional<User> findByEmailIgnoreCase(String email);

    boolean existsByEmailIgnoreCase(String email);

    boolean existsByUniversityIdIgnoreCase(String universityId);

    @EntityGraph(attributePaths = {"department"})
    Optional<User> findWithDepartmentById(Long id);

    @EntityGraph(attributePaths = {"department"})
    @Query("""
        SELECT u FROM User u
        WHERE (:role IS NULL OR u.role = :role)
          AND (:active IS NULL OR u.active = :active)
          AND (:search IS NULL OR LOWER(u.fullName) LIKE LOWER(CONCAT('%', :search, '%'))
               OR LOWER(u.email) LIKE LOWER(CONCAT('%', :search, '%'))
               OR LOWER(u.universityId) LIKE LOWER(CONCAT('%', :search, '%')))
    """)
    Page<User> searchUsers(
            @Param("role") Role role,
            @Param("active") Boolean active,
            @Param("search") String search,
            Pageable pageable
    );

    long countByRole(Role role);

    long countByActiveTrue();

    List<User> findByRoleInAndActiveTrue(Collection<Role> roles);
}
