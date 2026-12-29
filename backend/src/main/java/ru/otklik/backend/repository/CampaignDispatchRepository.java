package ru.otklik.backend.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import ru.otklik.backend.model.CampaignDispatch;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface CampaignDispatchRepository extends JpaRepository<CampaignDispatch, UUID> {
    Optional<CampaignDispatch> findByCampaignId(Long campaignId);
    List<CampaignDispatch> findAllByCampaignIdIn(Collection<Long> campaignIds);
}
