package facility.util;

import facility.config.Configuration;
import jakarta.annotation.PreDestroy;
import lombok.extern.slf4j.Slf4j;
import org.egov.common.contract.request.RequestInfo;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.util.UriComponentsBuilder;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;

/**
 * Asks asset-registry to rebuild the asset index documents of a facility's assets, since each
 * document carries the end user's (facility's) details.
 *
 * <p>Facility updates are persisted asynchronously by egov-persister, and asset-registry reads the
 * facility back, so the call is fired after {@code egov.asset.reindex.delay.ms}. It is best effort:
 * a failure is logged and never fails the facility update; re-run the reindex endpoint to repair.
 */
@Component
@Slf4j
public class AssetIndexClient {

    private final Configuration configs;
    private final RestTemplate restTemplate;
    private final ScheduledExecutorService scheduler = Executors.newSingleThreadScheduledExecutor(runnable -> {
        Thread thread = new Thread(runnable, "asset-reindex");
        thread.setDaemon(true);
        return thread;
    });

    public AssetIndexClient(Configuration configs, RestTemplate restTemplate) {
        this.configs = configs;
        this.restTemplate = restTemplate;
    }

    public void reindexFacilityAssets(String tenantId, String facilityId, RequestInfo requestInfo) {
        String host = configs.getAssetRegistryHost();
        String path = configs.getAssetReindexPath();
        if (host == null || host.isBlank() || path == null || path.isBlank()) {
            log.debug("egov.asset.host or reindex path is not configured; skipping asset reindex for facility {}", facilityId);
            return;
        }
        if (tenantId == null || facilityId == null) {
            return;
        }

        String url = UriComponentsBuilder.fromUriString(host.trim()).path(path).toUriString();
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("RequestInfo", requestInfo);
        payload.put("tenantId", tenantId);
        payload.put("facilityIds", List.of(facilityId));

        scheduler.schedule(() -> {
            try {
                restTemplate.postForObject(url, payload, Map.class);
                log.info("Asset reindex requested for facilityId={}, tenantId={}", facilityId, tenantId);
            } catch (Exception e) {
                log.error("Asset reindex failed for facilityId={}, tenantId={}: {}", facilityId, tenantId, e.getMessage(), e);
            }
        }, Math.max(0L, configs.getAssetReindexDelayMs()), TimeUnit.MILLISECONDS);
    }

    @PreDestroy
    void shutdown() {
        scheduler.shutdown();
    }
}
