package com.slotsync.repository;

import com.slotsync.entity.SiteSetting;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface SiteSettingRepository extends JpaRepository<SiteSetting, String> {
    List<SiteSetting> findByIsPublicTrueOrderByCategoryAscKeyAsc();
    List<SiteSetting> findAllByOrderByCategoryAscKeyAsc();
}
