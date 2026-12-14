package org.selco.e4h.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.egov.common.contract.request.RequestInfo;
import org.egov.tracer.model.CustomException;
import org.selco.e4h.config.ConsumerConfiguration;
import org.selco.e4h.config.LivelihoodSummaryProperties;
import org.selco.e4h.repository.ServiceRequestRepository;
import org.selco.e4h.util.LivelihoodBoundaryScopeUtil;
import org.selco.e4h.web.models.Employee;
import org.selco.e4h.web.models.EmployeeResponse;
import org.selco.e4h.web.models.SLARequest;
import org.selco.e4h.web.models.User;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;
import java.util.Objects;

/**
 * Service to interact with egov-user service for user queries
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class UserService {
    
    private final ServiceRequestRepository serviceRequestRepository;
    private final ObjectMapper objectMapper;
    private final ConsumerConfiguration consumerConfiguration;
    private final LivelihoodSummaryProperties livelihoodProperties;

    public List<User> searchUsersByRoleAndBoundaryCode(RequestInfo requestInfo, String boundaryCode, List<String> roleCodes) {
        try {
            SLARequest request = SLARequest.builder()
                    .requestInfo(requestInfo)
                    .build();
            String roles = String.join(",", roleCodes);
            String hrmsTenantId = livelihoodProperties.isLivelihoodDeployment()
                    ? livelihoodProperties.getLivelihoodTenantId()
                    : "in";
            String resolvedBoundary = resolveBoundaryForSearch(boundaryCode, roleCodes);

            // For country-level searches (boundary "India"), add searchOnlyInBoundary=true for exact boundary matching
            StringBuilder urlBuilder = new StringBuilder(consumerConfiguration.getHrmsHost() + consumerConfiguration.getHrmsSearchUrl());
            urlBuilder.append("?tenantId=").append(hrmsTenantId).append("&limit=1000&roles=").append(roles);
            urlBuilder.append("&offset=0&boundaryCodes=").append(resolvedBoundary);
            
            // Add searchOnlyInBoundary=true for country-level boundary to ensure exact match
            if ("India".equals(boundaryCode)) {
                urlBuilder.append("&searchOnlyInBoundary=true");
            }
            
            String url = urlBuilder.toString();
            log.info("Request URL for user search {}", url);
            Object response = serviceRequestRepository.fetchResult(new StringBuilder(url), request);
            log.info("Response received from user search {}", response);
            EmployeeResponse employeeResponse = objectMapper.convertValue(response, EmployeeResponse.class);
            log.info("Response after mapping user search {}", employeeResponse);
            log.info("Response after mapping user search Details {}", employeeResponse.getEmployees());
            
            if (employeeResponse == null || employeeResponse.getEmployees() == null || employeeResponse.getEmployees().isEmpty()) {
                log.warn("No employees found for boundary code: {} with roles: {}", boundaryCode, roleCodes);
                return new ArrayList<>();
            }

            List<User> users = employeeResponse.getEmployees()
                    .stream()
                    .map(Employee::getUser)
                    .toList();
            
            log.info("Found {} employees for boundary code: {} with roles: {}", users.size(), boundaryCode, roleCodes);
            return users;
        } catch (Exception e) {
            log.error("Error searching employees for boundary code: {} with roles: {}", boundaryCode, roleCodes, e);
            return new ArrayList<>();
        }
    }

    /**
     * Every active HRMS employee on the Livelihood tenant holding any of {@code roleCodes}, paged until HRMS
     * returns a short page. No boundary filter.
     */
    public List<User> searchActiveEmployeesByRoles(RequestInfo requestInfo, List<String> roleCodes, int pageSize) {
        List<User> users = new ArrayList<>();
        SLARequest request = SLARequest.builder().requestInfo(requestInfo).build();
        String baseUrl = consumerConfiguration.getHrmsHost() + consumerConfiguration.getHrmsSearchUrl()
                + "?tenantId=" + livelihoodProperties.getLivelihoodTenantId()
                + "&isActive=true&roles=" + String.join(",", roleCodes)
                + "&limit=" + pageSize;
        int offset = 0;
        while (true) {
            Object response = serviceRequestRepository.fetchResult(new StringBuilder(baseUrl + "&offset=" + offset), request);
            if (response == null) {
                // fetchResult swallows non-4xx failures; a partial list would silently undercount registered users.
                throw new CustomException("USER_ANALYTICS_HRMS_ERROR", "HRMS employee search failed for roles " + roleCodes);
            }
            EmployeeResponse employeeResponse = objectMapper.convertValue(response, EmployeeResponse.class);
            List<Employee> page = employeeResponse == null || employeeResponse.getEmployees() == null
                    ? List.of() : employeeResponse.getEmployees();
            page.stream().map(Employee::getUser).filter(Objects::nonNull).forEach(users::add);
            if (page.size() < pageSize) {
                break;
            }
            offset += pageSize;
        }
        log.info("Found {} active employees with roles {}", users.size(), roleCodes);
        return users;
    }

    private String resolveBoundaryForSearch(String boundaryCode, List<String> roleCodes) {
        if (!livelihoodProperties.isLivelihoodDeployment() || boundaryCode == null || "India".equals(boundaryCode)) {
            return boundaryCode;
        }
        if (roleCodes != null && roleCodes.size() == 1) {
            return LivelihoodBoundaryScopeUtil.resolveBoundaryForHrmsRole(roleCodes.get(0), boundaryCode);
        }
        return LivelihoodBoundaryScopeUtil.toStateBoundaryCode(boundaryCode);
    }

}
