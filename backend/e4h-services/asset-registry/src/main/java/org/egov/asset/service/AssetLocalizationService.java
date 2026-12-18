package org.egov.asset.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.apache.commons.lang.StringUtils;
import org.egov.asset.config.Configuration;
import org.egov.asset.util.MdmsUtil;
import org.egov.asset.web.models.Asset;
import org.egov.common.contract.request.RequestInfo;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Service;
import org.springframework.web.client.HttpStatusCodeException;
import org.springframework.web.client.RestTemplate;

import org.springframework.web.util.UriComponentsBuilder;

import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Service
@Slf4j
@RequiredArgsConstructor
public class AssetLocalizationService {

    private static final String LOCALIZATION_MODULE = "rainmaker-livelihood";
    private static final String LOCALIZATION_LOCALE = "en_IN";
    private static final String DEFAULT_UPSERT_PATH = "/_upsert";
    private static final String DEFAULT_SEARCH_PATH = "/_search";
    private static final String BOUNDARY_PREFIX = "BOUNDARY_";

    private final RestTemplate restTemplate;
    private final Configuration configuration;
    private final MdmsUtil mdmsUtil;

    public void upsertAssetBoundaryLocalizations(Asset asset, RequestInfo requestInfo) {
        if (asset == null) {
            return;
        }

        String assetBoundaryCode = asset.getBoundaryCode();
        if (StringUtils.isBlank(assetBoundaryCode)) {
            log.warn("Skipping asset boundary localization upsert because boundaryCode is blank for assetId={}",
                    asset.getAssetId());
            return;
        }

        String localizationCode = "BOUNDARY_" + assetBoundaryCode;
        String displayName = resolveDisplayName(asset, requestInfo, localizationCode);

        List<Map<String, String>> messages = List.of(Map.of(
                "code", localizationCode,
                "message", displayName,
                "module", LOCALIZATION_MODULE,
                "locale", LOCALIZATION_LOCALE
        ));

        upsertMessages(requestInfo, messages, localizationCode);
    }

    public void upsertAssetBoundaryLocalizations(List<Asset> assets, RequestInfo requestInfo) {
        if (assets == null || assets.isEmpty()) {
            return;
        }

        List<Map<String, String>> messages = new ArrayList<>();
        for (Asset asset : assets) {
            if (asset == null || StringUtils.isBlank(asset.getBoundaryCode())) {
                continue;
            }
            String localizationCode = "BOUNDARY_" + asset.getBoundaryCode();
            messages.add(Map.of(
                    "code", localizationCode,
                    "message", resolveDisplayName(asset, requestInfo, localizationCode),
                    "module", LOCALIZATION_MODULE,
                    "locale", LOCALIZATION_LOCALE
            ));
        }

        upsertMessages(requestInfo, messages, null);
    }

    private String resolveDisplayName(Asset asset, RequestInfo requestInfo, String localizationCode) {
        if (StringUtils.isNotBlank(asset.getName())) {
            return asset.getName();
        }
        // On create, asset.getName() may still be blank even when the client sent the display
        // name under assetDetails.name (itemCode is no longer a required field to fall back on).
        if (asset.getAssetDetails() != null && asset.getAssetDetails().get("name") != null) {
            String assetDetailsName = String.valueOf(asset.getAssetDetails().get("name"));
            if (StringUtils.isNotBlank(assetDetailsName)) {
                return assetDetailsName;
            }
        }
        if (requestInfo != null && StringUtils.isNotBlank(asset.getItemCode())) {
            String itemName = mdmsUtil.resolveItemCodeDisplayName(
                    requestInfo, asset.getTenantId(), asset.getItemCode());
            if (StringUtils.isNotBlank(itemName)) {
                return itemName;
            }
        }
        if (StringUtils.isNotBlank(asset.getItemCode())) {
            return asset.getItemCode();
        }
        if (StringUtils.isNotBlank(asset.getAssetId())) {
            return asset.getAssetId();
        }
        return localizationCode;
    }

    private void upsertMessages(RequestInfo requestInfo, List<Map<String, String>> messages, String localizationCode) {
        if (messages.isEmpty()) {
            return;
        }

        String localizationHost = configuration.getLocalizationHost();
        String localizationContextPath = configuration.getLocalizationContextPath();
        if (StringUtils.isBlank(localizationHost) || StringUtils.isBlank(localizationContextPath)) {
            log.warn("Localization host/context not configured; skipping asset boundary localization upsert");
            return;
        }

        String upsertUrl = resolveUpsertUrl(localizationHost, localizationContextPath);

        log.info("Upserting asset boundary localization code={} url={} tenantId={} module={} locale={}",
                localizationCode != null ? localizationCode : messages.get(0).get("code"),
                upsertUrl,
                configuration.getLocalizationTenantId(),
                LOCALIZATION_MODULE,
                LOCALIZATION_LOCALE);

        Map<String, Object> payload = new HashMap<>();
        payload.put("RequestInfo", requestInfo);
        payload.put("tenantId", configuration.getLocalizationTenantId());
        payload.put("messages", messages);

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        HttpEntity<Map<String, Object>> requestEntity = new HttpEntity<>(payload, headers);

        try {
            ResponseEntity<Map> response = restTemplate.postForEntity(upsertUrl, requestEntity, Map.class);
            log.info("Completed asset boundary localization upsert successfully: code={} status={}",
                    localizationCode != null ? localizationCode : messages.get(0).get("code"),
                    response.getStatusCode());
        } catch (HttpStatusCodeException e) {
            log.error("Localization upsert failed for asset boundary code={} status={} body={}",
                    localizationCode != null ? localizationCode : messages.get(0).get("code"),
                    e.getStatusCode(),
                    e.getResponseBodyAsString(),
                    e);
        } catch (Exception e) {
            log.error("Localization upsert failed for asset boundary code={}",
                    localizationCode != null ? localizationCode : messages.get(0).get("code"),
                    e);
        }
    }

    /**
     * Display labels for boundary codes, keyed by boundary code, resolved the same way as the
     * facility Kibana index (FacilityKibanaMapper) so state / district / block filters match across
     * both indexes: localization {@code BOUNDARY_<code>} in rainmaker-livelihood / en_IN, falling
     * back to the code's last segment. Never throws; a failed lookup uses the fallback.
     */
    @SuppressWarnings("unchecked")
    public Map<String, String> resolveBoundaryLabels(RequestInfo requestInfo, Collection<String> boundaryCodes) {
        Set<String> codes = new LinkedHashSet<>();
        if (boundaryCodes != null) {
            boundaryCodes.stream().filter(StringUtils::isNotBlank).forEach(codes::add);
        }
        Map<String, String> labels = new HashMap<>();
        if (codes.isEmpty()) {
            return labels;
        }

        Map<String, String> localized = new HashMap<>();
        String localizationHost = configuration.getLocalizationHost();
        String localizationContextPath = configuration.getLocalizationContextPath();
        if (StringUtils.isNotBlank(localizationHost) && StringUtils.isNotBlank(localizationContextPath)) {
            List<String> localizationCodes = codes.stream().map(AssetLocalizationService::toBoundaryLocalizationCode).toList();
            String url = UriComponentsBuilder.fromHttpUrl(resolveUrl(localizationHost, localizationContextPath,
                            StringUtils.defaultIfBlank(configuration.getLocalizationSearchPath(), DEFAULT_SEARCH_PATH)))
                    .queryParam("tenantId", configuration.getLocalizationTenantId())
                    .queryParam("module", LOCALIZATION_MODULE)
                    .queryParam("locale", LOCALIZATION_LOCALE)
                    .queryParam("codes", String.join(",", localizationCodes))
                    .toUriString();
            Map<String, Object> body = new HashMap<>();
            if (requestInfo != null) {
                body.put("RequestInfo", requestInfo);
            }
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_JSON);
            try {
                Map<String, Object> response = restTemplate.postForObject(url, new HttpEntity<>(body, headers), Map.class);
                Object messages = response == null ? null : response.get("messages");
                if (messages instanceof List<?> list) {
                    for (Object item : list) {
                        if (item instanceof Map<?, ?> message && message.get("code") != null
                                && StringUtils.isNotBlank(String.valueOf(message.get("message")))) {
                            localized.put(String.valueOf(message.get("code")), String.valueOf(message.get("message")));
                        }
                    }
                }
            } catch (Exception e) {
                log.warn("Boundary label localization search failed for codes {}: {}", codes, e.getMessage());
            }
        }

        for (String code : codes) {
            String label = localized.get(toBoundaryLocalizationCode(code));
            labels.put(code, StringUtils.isNotBlank(label) ? label : lastSegment(code));
        }
        return labels;
    }

    private static String toBoundaryLocalizationCode(String boundaryCode) {
        return boundaryCode.startsWith(BOUNDARY_PREFIX) ? boundaryCode : BOUNDARY_PREFIX + boundaryCode;
    }

    private static String lastSegment(String boundaryCode) {
        int i = boundaryCode.lastIndexOf('_');
        return i < 0 ? boundaryCode : boundaryCode.substring(i + 1);
    }

    private String resolveUpsertUrl(String localizationHost, String localizationContextPath) {
        return resolveUrl(localizationHost, localizationContextPath,
                StringUtils.defaultIfBlank(configuration.getLocalizationUpsertPath(), DEFAULT_UPSERT_PATH));
    }

    /**
     * Mirrors facility-registry URL construction and supports hosts that already include the localization base path.
     */
    private static String resolveUrl(String localizationHost, String localizationContextPath, String path) {
        String host = localizationHost.replaceAll("/+$", "");
        if (host.contains("/localization/messages")) {
            return host + path;
        }
        String contextPath = localizationContextPath.startsWith("/")
                ? localizationContextPath
                : "/" + localizationContextPath;
        return host + contextPath + path;
    }
}
