package facility.service;

import org.junit.jupiter.api.Test;

import static facility.service.HRMSService.SMS_NAME_MAX_LENGTH;
import static facility.service.HRMSService.smsDisplayName;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class HRMSServiceSmsNameTest {

    @Test
    void sendsOnlyTheFirstName() {
        assertEquals("Bharathi", smsDisplayName("Bharathi Caretaker Of Buvaneshwari Bandivadder"));
        assertEquals("Kerlang", smsDisplayName("Kerlang Khonglam"));
        assertEquals("Self", smsDisplayName("Self - Selco Foundation Nagaland"));
        assertEquals("Shreya", smsDisplayName("  Shreya  "));
    }

    @Test
    void addsWordsUntilTheNameHasFourLetters() {
        assertEquals("B Lakshman", smsDisplayName("B Lakshman Nayak"));
        assertEquals("C H Satyanarayana", smsDisplayName("C H Satyanarayana"));
        assertEquals("Mr. Vijay", smsDisplayName("Mr. Vijay Raju"));
        assertEquals("Rsk Annigari", smsDisplayName("Rsk Annigari"));
        assertEquals("B. Rozami", smsDisplayName("B. Rozami"));
        assertEquals("Ram", smsDisplayName("Ram"));
    }

    @Test
    void cutsTheNameAtTheDltLimit() {
        String longFirstName = "Abcdefghijklmnopqrstuvwxyzabcdefghij";
        assertEquals(longFirstName.substring(0, SMS_NAME_MAX_LENGTH), smsDisplayName(longFirstName + " Kumar"));
        String shown = smsDisplayName("B Abcdefghijklmnopqrstuvwxyzabcdefghij");
        assertEquals(SMS_NAME_MAX_LENGTH, shown.length());
        assertTrue(shown.startsWith("B Abcdef"));
    }

    @Test
    void removesInvisibleCharacters() {
        assertEquals("Rsk Garag", smsDisplayName("Rsk Garag​"));
        assertEquals("Anita", smsDisplayName("﻿Anita Devi"));
    }

    @Test
    void blankNameStaysBlank() {
        assertEquals("", smsDisplayName(null));
        assertEquals("", smsDisplayName("   "));
        assertEquals("", smsDisplayName("​"));
    }
}
