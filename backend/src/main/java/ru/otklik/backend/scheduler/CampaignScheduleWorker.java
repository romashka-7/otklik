package ru.otklik.backend.scheduler;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import ru.otklik.backend.repository.TestEmailJobRepository;

@Component
public class CampaignScheduleWorker {
    private final TestEmailJobRepository jobs;

    public CampaignScheduleWorker(TestEmailJobRepository jobs) {
        this.jobs = jobs;
    }

    @Scheduled(fixedDelayString = "${otklik.campaign.schedule-poll-delay-ms:1000}")
    public void enqueueDueCampaigns() {
        jobs.enqueueDueCampaignJobs();
        jobs.syncCampaignStatuses();
    }
}
