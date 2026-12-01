package org.egov.im.web.controllers;

import jakarta.validation.Valid;
import org.egov.common.contract.response.ResponseInfo;
import org.egov.im.service.UnregisteredRequestService;
import org.egov.im.util.ResponseInfoFactory;
import org.egov.im.web.models.RequestInfoWrapper;
import org.egov.im.web.models.ivr.UnregisteredRequest;
import org.egov.im.web.models.ivr.UnregisteredRequestRequest;
import org.egov.im.web.models.ivr.UnregisteredRequestResponse;
import org.egov.im.web.models.ivr.UnregisteredRequestSearchCriteria;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Collections;
import java.util.List;

/** Calls to the IVR from numbers that are not registered end users. */
@RestController
@RequestMapping("/v2/ivr/unregistered")
public class UnregisteredRequestController {

    private final UnregisteredRequestService service;
    private final ResponseInfoFactory responseInfoFactory;

    public UnregisteredRequestController(UnregisteredRequestService service, ResponseInfoFactory responseInfoFactory) {
        this.service = service;
        this.responseInfoFactory = responseInfoFactory;
    }

    @PostMapping("/_create")
    public ResponseEntity<UnregisteredRequestResponse> create(@Valid @RequestBody UnregisteredRequestRequest request) {
        UnregisteredRequest saved = service.create(request);
        return ResponseEntity.ok(UnregisteredRequestResponse.builder()
                .responseInfo(responseInfo(request.getRequestInfo()))
                .unregisteredRequests(Collections.singletonList(saved))
                .build());
    }

    @PostMapping("/_update")
    public ResponseEntity<UnregisteredRequestResponse> update(@Valid @RequestBody UnregisteredRequestRequest request) {
        UnregisteredRequest updated = service.update(request);
        return ResponseEntity.ok(UnregisteredRequestResponse.builder()
                .responseInfo(responseInfo(request.getRequestInfo()))
                .unregisteredRequests(Collections.singletonList(updated))
                .build());
    }

    @PostMapping("/_search")
    public ResponseEntity<UnregisteredRequestResponse> search(@Valid @RequestBody RequestInfoWrapper requestInfoWrapper,
                                                              @Valid @ModelAttribute UnregisteredRequestSearchCriteria criteria) {
        List<UnregisteredRequest> rows = service.search(requestInfoWrapper.getRequestInfo(), criteria);
        return ResponseEntity.ok(UnregisteredRequestResponse.builder()
                .responseInfo(responseInfo(requestInfoWrapper.getRequestInfo()))
                .unregisteredRequests(rows)
                .totalCount(service.count(criteria))
                .build());
    }

    private ResponseInfo responseInfo(org.egov.common.contract.request.RequestInfo requestInfo) {
        return responseInfoFactory.createResponseInfoFromRequestInfo(requestInfo, true);
    }
}
