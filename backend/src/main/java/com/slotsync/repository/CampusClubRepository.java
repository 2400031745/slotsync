package com.slotsync.repository;

import com.slotsync.entity.CampusClub;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface CampusClubRepository extends JpaRepository<CampusClub, Long> {
    List<CampusClub> findByActiveTrueOrderByMemberCountDesc();
}
