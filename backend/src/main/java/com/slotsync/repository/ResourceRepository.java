package com.slotsync.repository;

import com.slotsync.entity.Resource;
import com.slotsync.entity.ResourceStatus;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface ResourceRepository extends JpaRepository<Resource, Long> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT r FROM Resource r WHERE r.id = :id")
    Optional<Resource> findByIdForUpdate(@Param("id") Long id);

    @EntityGraph(attributePaths = {"category", "department"})
    Optional<Resource> findWithDetailsById(Long id);

    Optional<Resource> findByCodeIgnoreCase(String code);

    boolean existsByCodeIgnoreCase(String code);

    @EntityGraph(attributePaths = {"category", "department"})
    @Query("""
        SELECT r FROM Resource r
        WHERE (:categoryId IS NULL OR r.category.id = :categoryId)
          AND (:categorySlug IS NULL OR LOWER(r.category.slug) = LOWER(:categorySlug))
          AND (:building IS NULL OR LOWER(r.building) = LOWER(:building))
          AND (:minCapacity IS NULL OR r.capacity >= :minCapacity)
          AND (:status IS NULL OR r.status = :status)
          AND (:search IS NULL OR LOWER(r.name) LIKE LOWER(CONCAT('%', :search, '%'))
               OR LOWER(r.code) LIKE LOWER(CONCAT('%', :search, '%'))
               OR LOWER(r.building) LIKE LOWER(CONCAT('%', :search, '%'))
               OR LOWER(COALESCE(r.description, '')) LIKE LOWER(CONCAT('%', :search, '%')))
    """)
    Page<Resource> searchResources(
            @Param("categoryId") Long categoryId,
            @Param("categorySlug") String categorySlug,
            @Param("building") String building,
            @Param("minCapacity") Integer minCapacity,
            @Param("status") ResourceStatus status,
            @Param("search") String search,
            Pageable pageable
    );

    @Query("SELECT DISTINCT r.building FROM Resource r ORDER BY r.building ASC")
    List<String> findDistinctBuildings();

    @EntityGraph(attributePaths = {"category", "department"})
    List<Resource> findByStatusOrderByNameAsc(ResourceStatus status);

    @EntityGraph(attributePaths = {"category", "department"})
    List<Resource> findAllByOrderByNameAsc();

    long countByStatus(ResourceStatus status);
}
