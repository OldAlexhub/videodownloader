package com.oldalexhub.videodownloader

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class AnalyticsPrivacyDeviceTest {
  @Test fun deletionNeedsAnExplicitBooleanConfirmation() {
    assertTrue(Telemetry.deletionConfirmed("{\"deleted\":true}"))
    assertTrue(Telemetry.deletionConfirmed("{\"deleted\":true,\"events\":0}"))
    assertFalse(Telemetry.deletionConfirmed("{\"deleted\":false}"))
    assertFalse(Telemetry.deletionConfirmed("{\"deleted\":\"true\"}"))
    assertFalse(Telemetry.deletionConfirmed("{\"deleted\":1}"))
    assertFalse(Telemetry.deletionConfirmed("{}"))
  }

  @Test fun emptyOrProxyResponsesDoNotConfirmDeletion() {
    assertFalse(Telemetry.deletionConfirmed(""))
    assertFalse(Telemetry.deletionConfirmed("<html>Service unavailable</html>"))
    assertFalse(Telemetry.deletionConfirmed("{\"error\":\"invalid_possession_proof\"}"))
    assertFalse(Telemetry.deletionConfirmed("[{\"deleted\":true}]"))
  }
}
