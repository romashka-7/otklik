package ru.otklik.backend.service;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ru.otklik.backend.repository.RecipientPreviewItemRepository;

@Service
public class RecipientPreviewCleanupService {

    private final RecipientPreviewItemRepository itemRepository;

    public RecipientPreviewCleanupService(RecipientPreviewItemRepository itemRepository) {
        this.itemRepository = itemRepository;
    }

    @Transactional
    public int deleteExpiredItems() {
        return itemRepository.deleteExpiredItems();
    }
}