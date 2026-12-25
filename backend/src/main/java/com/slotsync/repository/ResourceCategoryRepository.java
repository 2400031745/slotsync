package com.slotsync.repository;

import com.slotsync.entity.ResourceCategory;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface ResourceCategoryRepository extends JpaRepository<ResourceCategory, Long> {
    Optional<ResourceCategory> findBySlugIgnoreCase(String slug);
}
