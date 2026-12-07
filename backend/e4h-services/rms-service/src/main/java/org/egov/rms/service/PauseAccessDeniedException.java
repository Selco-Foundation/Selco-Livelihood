package org.egov.rms.service;

import lombok.Getter;

/** The caller may not manage or read this RMS pause; the controller answers 403 with {@link #getCode()}. */
@Getter
public class PauseAccessDeniedException extends RuntimeException {

    public static final String ACCESS_DENIED = "ACCESS_DENIED";
    public static final String POC_ACCESS_DENIED = "POC_ACCESS_DENIED";
    public static final String POC_JURISDICTION_MISSING = "POC_JURISDICTION_MISSING";

    private final String code;

    public PauseAccessDeniedException(String code, String message) {
        super(message);
        this.code = code;
    }
}
