#pragma once
#include "esphome/components/wifi/wifi_component.h"
#include <esp_wifi.h>

inline void open_wifi_setup() {
  auto *radio = esphome::wifi::global_wifi_component;
  if (!radio->has_sta() || radio->is_ap_active())
    return;

  // Suspend the current network in RAM. Only the captive portal writes flash.
  esphome::wifi::WiFiAP pending;
  const std::string token = "setup-" + std::to_string(esphome::random_uint32());
  pending.set_ssid(token);
  pending.set_password(std::to_string(esphome::random_uint32()) + "-pending");
  radio->set_sta(pending);
  radio->set_ap_timeout(1000);
  esp_wifi_disconnect();
  esphome::App.scheduler.set_timeout(radio, "setup_delay", 5000, [radio]() {
    radio->set_ap_timeout(90000);
  });
  // A scan can temporarily leave no selected STA. Reload the saved network
  // rather than relying on the scan index to identify an abandoned setup.
  esphome::App.scheduler.set_timeout(radio, "setup_cancel", 300000, [radio]() {
    if (!radio->is_connected()) {
      radio->disable();
      radio->clear_sta();
      radio->enable();
    }
  });
}
