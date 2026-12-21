package org.egov.util;

import jakarta.annotation.PreDestroy;
import lombok.extern.slf4j.Slf4j;
import org.egov.common.contract.request.RequestInfo;
import org.egov.config.Configuration;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.util.UriComponentsBuilder;

import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;

/**
 * Asks asset-registry to rebuild the asset index documents of assets mapped to these
 * organisations (or their users), since each document carries the vendor organisation's details.
 *
 * <p>Organisation updates are persisted asynchronously by egov-persister, and asset-registry reads
 * the organisation back, so the call is fired after {@code egov.asset.reindex.delay.ms}. It is best
 * effort: a failure is logged and never fails the organisation update.
 */
@Component
@Slf4j
public class AssetIndexClient {

    private final Configuration configuration;
    private final RestTemplate restTemplate;
    private final ScheduledExecutorService scheduler = Executors.newSingleThreadScheduledExecutor(runnable -> {
        Thread thread = new Thread(runnable, "asset-reindex");
        thread.setDaemon(true);
        return thread;
    });

    public AssetIndexClient(Configuration configuration, RestTemplate restTemplate) {
        this.configuration = configuration;
        this.restTemplate = restTemplate;
    }

    public void reindexOrganisationAssets(String tenantId, Collection<String> organisationIds, RequestInfo requestInfo) {
        String host = configuration.getAssetHost();
        String path = configuration.getAssetReindexPath();
        if (host == null || host.isBlank() || path == null || path.isBlank()) {
            log.debug("egov.asset.host or reindex path is not configured; skipping asset reindex for organisations {}", organisationIds);
            return;
        }
        if (tenantId == null || organisationIds == null || organisationIds.isEmpty()) {
            return;
        }

        String url = UriComponentsBuilder.fromUriString(host.trim()).path(path).toUriString();
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("RequestInfo", requestInfo);
        payload.put("tenantId", tenantId);
        payload.put("organisationIds", new ArrayList<>(organisationIds));

        scheduler.schedule(() -> {
            try {
                restTemplate.postForObject(url, payload, Map.class);
                log.info("Asset reindex requested for organisationIds={}, tenantId={}", organisationIds, tenantId);
            } catch (Exception e) {
                log.error("Asset reindex failed for organisationIds={}, tenantId={}: {}", organisationIds, tenantId, e.getMessage(), e);
            }
        }, Math.max(0L, configuration.getAssetReindexDelayMs()), TimeUnit.MILLISECONDS);
    }

    @PreDestroy
    void shutdown() {
        scheduler.shutdown();
    }
}
