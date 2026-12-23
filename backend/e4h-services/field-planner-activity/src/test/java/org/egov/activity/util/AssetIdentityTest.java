package org.egov.activity.util;

import org.egov.activity.web.models.BillOfMaterial;
import org.junit.jupiter.api.Test;

import java.util.HashMap;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

class AssetIdentityTest {

    @Test
    void solarCapacityIsPanelWattsTimesCount() {
        AssetIdentity id = AssetIdentity.of("SOLAR", bom("Solar", Map.of(
                "system_type", "AC", "bom_solar_panel_capacity", "N-Type TOPCon | 525 | 24", "bom_solar_panel_quantity", "8")));
        assertEquals(new AssetIdentity("Solar", "AC", 4.2), id);
    }

    @Test
    void capacityIsRoundedAndQuantityMayBeANumber() {
        AssetIdentity id = AssetIdentity.of("SOLAR", bom("Solar", Map.of(
                "bom_solar_panel_capacity", "Poly-Crystalline | 125 | 12", "bom_solar_panel_quantity", 3)));
        assertEquals(0.38, id.systemCapacityKwp());
    }

    @Test
    void noCapacityWhenAPartIsMissingOrNotANumber() {
        assertNull(kwp(Map.of("bom_solar_panel_capacity", "N-Type TOPCon | 525 | 24", "bom_solar_panel_quantity", "")));
        assertNull(kwp(Map.of("bom_solar_panel_capacity", "N-Type TOPCon | 525 | 24")));
        assertNull(kwp(Map.of("bom_solar_panel_capacity", "", "bom_solar_panel_quantity", "8")));
        assertNull(kwp(Map.of("bom_solar_panel_capacity", "525", "bom_solar_panel_quantity", "8")));
        assertNull(kwp(Map.of("bom_solar_panel_capacity", "Mono | 5x5 | 24", "bom_solar_panel_quantity", "8")));
    }

    @Test
    void machineHasNameAndTypeButNoCapacity() {
        AssetIdentity id = AssetIdentity.of("MACHINE", bom("Pounding Machine-2-HP-AC-15-kgs/hr-SINGLE PHASE", Map.of(
                "system_type", "AC", "bom_solar_panel_capacity", "N-Type TOPCon | 525 | 24", "bom_solar_panel_quantity", "8")));
        assertEquals(new AssetIdentity("Pounding Machine-2-HP-AC-15-kgs/hr-SINGLE PHASE", "AC", null), id);
    }

    @Test
    void noBomOrNoDataGivesBlanks() {
        assertEquals(new AssetIdentity(null, null, null), AssetIdentity.of("SOLAR", null));
        assertEquals(new AssetIdentity("Solar", null, null), AssetIdentity.of("SOLAR", bom("Solar", null)));
    }

    private static Double kwp(Map<String, Object> data) {
        return AssetIdentity.of("SOLAR", bom("Solar", data)).systemCapacityKwp();
    }

    private static BillOfMaterial bom(String name, Map<String, Object> data) {
        return BillOfMaterial.builder().name(name).data(data == null ? null : new HashMap<>(data)).build();
    }
}
