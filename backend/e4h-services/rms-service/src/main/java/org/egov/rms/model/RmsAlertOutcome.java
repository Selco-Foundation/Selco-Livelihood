package org.egov.rms.model;

/** What happened to an RMS rule met by a device in a livelihood run. */
public enum RmsAlertOutcome {
    /** A ticket was raised. */
    TICKET_CREATED,
    /** The Program PoC has paused RMS auto-generation for the end user (SPL-04). */
    SKIPPED_PAUSED,
    /** The end user already has an open RMS ticket (SPL-02). */
    SKIPPED_OPEN_TICKET,
    /** Another rule raised an RMS ticket for the end user earlier in the same run (SPL-02). */
    SKIPPED_RAISED_THIS_RUN,
    /** The device is not matched to an end user site (see /mapping/_search). */
    UNMATCHED_DEVICE,
    /** The end user's solar asset has no unit of the rule's sub-asset type. */
    NO_SUB_ASSET,
    /** Raising the ticket failed (im-services, asset-registry or another call). */
    FAILED
}
